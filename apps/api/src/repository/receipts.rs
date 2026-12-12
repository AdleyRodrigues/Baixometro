use rust_decimal::Decimal;
use sqlx::PgPool;
use uuid::Uuid;

use crate::{
    error::{AppError, AppResult},
    models::{CreateReceipt, Receipt, ReceiptDetail, ReceiptItem, Store},
    repository::{
        cities::ensure_city,
        products::{compute_price_per_kg_l, match_or_create_product},
        stores::find_or_create_store,
    },
};

/// Busca uma nota fiscal já registrada a partir da chave de acesso (`access_key`).
/// Se `user_id` for fornecido, filtra pela conta do usuário; caso contrário, busca globalmente.
pub async fn find_existing_receipt_by_access_key(
    pool: &PgPool,
    user_id: Option<Uuid>,
    access_key: &str,
) -> AppResult<Option<ReceiptDetail>> {
    let receipt = match user_id {
        Some(uid) => {
            sqlx::query_as::<_, Receipt>(
                r#"
                SELECT id, user_id, store_id, issued_at, total_amount, access_key, created_at
                FROM receipts
                WHERE user_id = $1 AND access_key = $2
                LIMIT 1
                "#,
            )
            .bind(uid)
            .bind(access_key)
            .fetch_optional(pool)
            .await?
        }
        None => {
            sqlx::query_as::<_, Receipt>(
                r#"
                SELECT id, user_id, store_id, issued_at, total_amount, access_key, created_at
                FROM receipts
                WHERE access_key = $1
                LIMIT 1
                "#,
            )
            .bind(access_key)
            .fetch_optional(pool)
            .await?
        }
    };

    let Some(receipt) = receipt else {
        return Ok(None);
    };

    let store = sqlx::query_as::<_, Store>(
        "SELECT id, name, cnpj, city, state, created_at FROM stores WHERE id = $1 LIMIT 1",
    )
    .bind(receipt.store_id)
    .fetch_one(pool)
    .await?;

    let items = sqlx::query_as::<_, ReceiptItem>(
        r#"
        SELECT id, receipt_id, category_id, description, quantity, unit, unit_price, total_price, gtin
        FROM receipt_items
        WHERE receipt_id = $1
        ORDER BY id ASC
        "#,
    )
    .bind(receipt.id)
    .fetch_all(pool)
    .await?;

    Ok(Some(ReceiptDetail {
        receipt,
        store,
        items,
    }))
}

/// Normaliza a descrição de um item para comparar notas com o mesmo conteúdo.
fn normalize_item_description(description: &str) -> String {
    description
        .trim()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// Assinatura comparável de um item (descrição normalizada, quantidade e preço unitário).
/// Inclui quantidade e preço para não confundir compras diferentes com o mesmo total.
fn item_signature(
    description: &str,
    quantity: Decimal,
    unit_price: Decimal,
) -> (String, Decimal, Decimal) {
    (
        normalize_item_description(description),
        quantity.normalize(),
        unit_price.normalize(),
    )
}

/// Assinatura ordenada de todos os itens de uma nota, independente da ordem entre QR, XML e digitado.
fn build_items_signature<'a, I>(items: I) -> Vec<(String, Decimal, Decimal)>
where
    I: IntoIterator<Item = (&'a str, Decimal, Decimal)>,
{
    let mut sig: Vec<(String, Decimal, Decimal)> = items
        .into_iter()
        .map(|(desc, qty, price)| item_signature(desc, qty, price))
        .collect();
    sig.sort();
    sig
}

/// Verdadeiro quando o banco recusou por chave única já existente (código 23505).
fn is_unique_violation(err: &sqlx::Error) -> bool {
    matches!(err, sqlx::Error::Database(db_err) if db_err.code().as_deref() == Some("23505"))
}

/// Procura uma nota da mesma conta com o mesmo mercado, dia, total e conteúdo equivalente dos itens
/// (descrição normalizada, quantidade e preço unitário).
/// Serve para avisar sobre nota repetida mesmo quando entra por outro caminho (QR, XML ou digitado).
async fn find_similar_receipt_id(
    tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
    user_id: Uuid,
    store_id: Uuid,
    issued_at: chrono::DateTime<chrono::Utc>,
    total_amount: Decimal,
    expected_signature: &[(String, Decimal, Decimal)],
) -> AppResult<Option<Uuid>> {
    if expected_signature.is_empty() {
        return Ok(None);
    }

    let candidate_ids = sqlx::query_scalar::<_, Uuid>(
        r#"
        SELECT r.id
        FROM receipts r
        WHERE r.user_id = $1
          AND r.store_id = $2
          AND r.issued_at::date = $3::date
          AND r.total_amount = $4
        ORDER BY r.created_at DESC
        LIMIT 20
        "#,
    )
    .bind(user_id)
    .bind(store_id)
    .bind(issued_at)
    .bind(total_amount)
    .fetch_all(&mut **tx)
    .await?;

    for candidate_id in candidate_ids {
        let rows = sqlx::query_as::<_, (String, Decimal, Decimal)>(
            r#"
            SELECT description, quantity, unit_price
            FROM receipt_items
            WHERE receipt_id = $1
            "#,
        )
        .bind(candidate_id)
        .fetch_all(&mut **tx)
        .await?;

        let candidate_signature = build_items_signature(
            rows.iter()
                .map(|(desc, qty, price)| (desc.as_str(), *qty, *price)),
        );

        if candidate_signature == expected_signature {
            return Ok(Some(candidate_id));
        }
    }

    Ok(None)
}

/// Carrega a nota completa (com mercado e itens) pelo seu identificador.
async fn find_receipt_detail_by_id(
    pool: &PgPool,
    receipt_id: Uuid,
) -> AppResult<Option<ReceiptDetail>> {
    let receipt = sqlx::query_as::<_, Receipt>(
        r#"
        SELECT id, user_id, store_id, issued_at, total_amount, access_key, created_at
        FROM receipts
        WHERE id = $1
        LIMIT 1
        "#,
    )
    .bind(receipt_id)
    .fetch_optional(pool)
    .await?;

    let Some(receipt) = receipt else {
        return Ok(None);
    };

    let store = sqlx::query_as::<_, Store>(
        "SELECT id, name, cnpj, city, state, created_at FROM stores WHERE id = $1 LIMIT 1",
    )
    .bind(receipt.store_id)
    .fetch_one(pool)
    .await?;

    let items = sqlx::query_as::<_, ReceiptItem>(
        r#"
        SELECT id, receipt_id, category_id, description, quantity, unit, unit_price, total_price, gtin
        FROM receipt_items
        WHERE receipt_id = $1
        ORDER BY id ASC
        "#,
    )
    .bind(receipt.id)
    .fetch_all(pool)
    .await?;

    Ok(Some(ReceiptDetail {
        receipt,
        store,
        items,
    }))
}

/// Persiste uma nota fiscal e todos os seus itens em uma única transação SQL.
/// Quando `user_id` for `None`, a nota é registrada anonimamente e as observações de preço
/// geradas têm `is_public = true` para alimentar o crowdsourcing comunitário.
pub async fn save_receipt_with_items(
    pool: &PgPool,
    user_id: Option<Uuid>,
    payload: CreateReceipt,
) -> AppResult<ReceiptDetail> {
    let store_name = payload.store_name.trim();
    if store_name.is_empty() {
        return Err(AppError::Validation(
            "O nome do mercado é obrigatório".to_string(),
        ));
    }

    if payload.items.is_empty() {
        return Err(AppError::Validation(
            "A nota fiscal deve conter ao menos um item".to_string(),
        ));
    }

    let mut calculated_total = Decimal::ZERO;
    for (idx, item) in payload.items.iter().enumerate() {
        if item.quantity <= Decimal::ZERO {
            return Err(AppError::Validation(format!(
                "Item #{}: a quantidade deve ser maior que zero",
                idx + 1
            )));
        }
        if item.unit_price < Decimal::ZERO {
            return Err(AppError::Validation(format!(
                "Item #{}: o preço unitário não pode ser negativo",
                idx + 1
            )));
        }
        calculated_total += item.quantity * item.unit_price;
    }

    let mut tx = pool.begin().await?;

    // Bloqueia duplicatas se access_key já foi cadastrada
    if let Some(ref access_key) = payload.access_key {
        let trimmed_key = access_key.trim();
        if !trimmed_key.is_empty() {
            let existing_id =
                match user_id {
                    Some(uid) => sqlx::query_scalar::<_, Uuid>(
                        "SELECT id FROM receipts WHERE user_id = $1 AND access_key = $2 LIMIT 1",
                    )
                    .bind(uid)
                    .bind(trimmed_key)
                    .fetch_optional(&mut *tx)
                    .await?,
                    None => {
                        sqlx::query_scalar::<_, Uuid>(
                            "SELECT id FROM receipts WHERE access_key = $1 LIMIT 1",
                        )
                        .bind(trimmed_key)
                        .fetch_optional(&mut *tx)
                        .await?
                    }
                };

            if let Some(eid) = existing_id {
                if payload.replace_existing.unwrap_or(false) {
                    sqlx::query("DELETE FROM receipts WHERE id = $1")
                        .bind(eid)
                        .execute(&mut *tx)
                        .await?;
                } else {
                    let full_existing =
                        find_existing_receipt_by_access_key(pool, user_id, trimmed_key)
                            .await?
                            .ok_or_else(|| {
                                AppError::Conflict("Nota fiscal duplicada detectada".to_string())
                            })?;
                    return Err(AppError::DuplicateReceipt(Box::new(full_existing)));
                }
            }
        }
    }

    let mut store =
        find_or_create_store(&mut tx, store_name, payload.store_cnpj.as_deref()).await?;

    // MVP Ceara: se a BrasilAPI nao resolveu a cidade, aceita a cidade/UF informada
    // manualmente na nota e grava no estabelecimento.
    if store.city.is_none() || store.state.is_none() {
        let manual_city = payload
            .store_city
            .as_deref()
            .map(str::trim)
            .filter(|city| !city.is_empty());
        let manual_state = payload
            .store_state
            .as_deref()
            .map(|state| state.trim().to_uppercase())
            .filter(|state| state.len() == 2);

        if let (Some(city), Some(state)) = (manual_city, manual_state) {
            let city_upper = city.to_uppercase();
            sqlx::query("UPDATE stores SET city = $1, state = $2 WHERE id = $3")
                .bind(&city_upper)
                .bind(&state)
                .bind(store.id)
                .execute(&mut *tx)
                .await?;
            store.city = Some(city_upper);
            store.state = Some(state);
        }
    }

    // Confere a cidade no registro de municipios: se ainda nao existir, cadastra.
    if let (Some(city), Some(state)) = (store.city.as_deref(), store.state.as_deref()) {
        ensure_city(&mut tx, city, state).await?;
    }

    // Nota repetida sem chave de acesso (ou via outro caminho: QR, XML, digitado):
    // compara mercado, data, total e itens (descrição, quantidade e preço) na mesma conta.
    // Fica só para conta logada de propósito: uma nota de outra pessoa da família
    // (outra conta ou anônima) nunca é barrada por parecer igual.
    if let Some(uid) = user_id {
        let expected_signature = build_items_signature(
            payload
                .items
                .iter()
                .map(|item| (item.description.as_str(), item.quantity, item.unit_price)),
        );

        if let Some(existing_id) = find_similar_receipt_id(
            &mut tx,
            uid,
            store.id,
            payload.issued_at,
            calculated_total,
            &expected_signature,
        )
        .await?
        {
            if payload.replace_existing.unwrap_or(false) {
                sqlx::query("DELETE FROM receipts WHERE id = $1")
                    .bind(existing_id)
                    .execute(&mut *tx)
                    .await?;
            } else if let Some(full_existing) = find_receipt_detail_by_id(pool, existing_id).await?
            {
                return Err(AppError::DuplicateReceipt(Box::new(full_existing)));
            }
        }
    }

    let receipt = match sqlx::query_as::<_, Receipt>(
        r#"
        INSERT INTO receipts (user_id, store_id, issued_at, total_amount, access_key)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, user_id, store_id, issued_at, total_amount, access_key, created_at
        "#,
    )
    .bind(user_id)
    .bind(store.id)
    .bind(payload.issued_at)
    .bind(calculated_total)
    .bind(payload.access_key.as_deref().map(str::trim))
    .fetch_one(&mut *tx)
    .await
    {
        Ok(receipt) => receipt,
        // Outra requisição salvou a mesma nota no meio do caminho: o índice único
        // do banco barra e devolvemos a nota que já existe.
        Err(err) if is_unique_violation(&err) => {
            drop(tx);
            let existing = match (&payload.access_key, user_id) {
                (Some(key), Some(uid)) => {
                    find_existing_receipt_by_access_key(pool, Some(uid), key.trim()).await?
                }
                (Some(key), None) => {
                    find_existing_receipt_by_access_key(pool, None, key.trim()).await?
                }
                _ => None,
            };
            return match existing {
                Some(detail) => Err(AppError::DuplicateReceipt(Box::new(detail))),
                None => Err(AppError::Conflict(
                    "Esta nota parece já registrada.".to_string(),
                )),
            };
        }
        Err(err) => return Err(err.into()),
    };

    // Determina se as observações de preço serão públicas:
    // Se a nota for anônima (user_id = None), is_public = true.
    // Se for de usuário autenticado, respeita a preferência de share_data do usuário.
    let is_public = match user_id {
        None => true,
        Some(uid) => sqlx::query_scalar::<_, bool>("SELECT share_data FROM users WHERE id = $1")
            .bind(uid)
            .fetch_optional(&mut *tx)
            .await?
            .unwrap_or(false),
    };

    let mut saved_items: Vec<ReceiptItem> = Vec::with_capacity(payload.items.len());

    for item in payload.items {
        let total_price = item.quantity * item.unit_price;
        let unit = item
            .unit
            .as_deref()
            .map(str::trim)
            .filter(|u| !u.is_empty())
            .unwrap_or("UN");

        let receipt_item = sqlx::query_as::<_, ReceiptItem>(
            r#"
            INSERT INTO receipt_items (receipt_id, category_id, description, quantity, unit, unit_price, total_price, gtin)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING id, receipt_id, category_id, description, quantity, unit, unit_price, total_price, gtin
            "#,
        )
        .bind(receipt.id)
        .bind(item.category_id)
        .bind(item.description.trim())
        .bind(item.quantity)
        .bind(unit)
        .bind(item.unit_price)
        .bind(total_price)
        .bind(item.gtin.as_deref().map(str::trim))
        .fetch_one(&mut *tx)
        .await?;

        // Vincula a um produto (ou cria um novo) e registra o alias
        let product = match_or_create_product(
            &mut tx,
            item.product_id,
            item.gtin.as_deref().map(str::trim),
            item.description.trim(),
        )
        .await?;

        // Normalização de preço por kg/L
        let price_per_kg_l = compute_price_per_kg_l(item.unit_price, unit, item.description.trim());

        // Registra a observação de preço para alimentar gráficos e insights de crowdsourcing
        sqlx::query(
            r#"
            INSERT INTO price_observations (product_id, store_id, receipt_item_id, unit_price, unit_price_per_kg_l, observed_at, is_public)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            "#,
        )
        .bind(product.id)
        .bind(store.id)
        .bind(receipt_item.id)
        .bind(item.unit_price)
        .bind(price_per_kg_l)
        .bind(receipt.issued_at)
        .bind(is_public)
        .execute(&mut *tx)
        .await?;

        saved_items.push(receipt_item);
    }

    tx.commit().await?;

    Ok(ReceiptDetail {
        receipt,
        store,
        items: saved_items,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn d(value: &str) -> Decimal {
        Decimal::from_str_exact(value).expect("decimal válido no teste")
    }

    #[test]
    fn duplicate_signature_matches_across_qr_xml_and_manual_formatting() {
        // Ex.: XML traz em maiúsculas com espaços extras e ordem A -> B;
        // entrada digitada traz em minúsculas, decimais sem zero à direita e ordem B -> A.
        let xml_sig = build_items_signature([
            ("  BANANA   PRATA KG ", d("1.000"), d("6.90")),
            ("BAR NUTS BANANA 25G", d("2.0"), d("3.50")),
        ]);
        let manual_sig = build_items_signature([
            ("bar nuts banana 25g", d("2"), d("3.5")),
            ("banana prata kg", d("1"), d("6.9")),
        ]);

        assert_eq!(xml_sig, manual_sig);
    }

    #[test]
    fn duplicate_signature_does_not_match_when_quantity_or_unit_price_differs() {
        // Mesmo produto e mesmo total (R$ 10,00), mas compra diferente (2x R$ 5,00 vs 1x R$ 10,00).
        let first_purchase = build_items_signature([("LEITE INTEGRAL", d("2"), d("5.00"))]);
        let second_purchase = build_items_signature([("LEITE INTEGRAL", d("1"), d("10.00"))]);

        assert_ne!(first_purchase, second_purchase);
    }

    #[test]
    fn duplicate_signature_does_not_match_when_items_differ() {
        let first_purchase = build_items_signature([("ARROZ 5KG", d("1"), d("25.00"))]);
        let second_purchase = build_items_signature([("FEIJAO 1KG", d("1"), d("25.00"))]);

        assert_ne!(first_purchase, second_purchase);
    }

    #[tokio::test]
    async fn duplicate_receipt_rules_cover_key_content_family_and_unique_index() {
        let Ok(db_url) = std::env::var("TEST_DATABASE_URL") else {
            // Roda quando TEST_DATABASE_URL estiver configurado (ex.: CI ou Docker local).
            return;
        };

        use crate::models::CreateReceiptItem;
        use chrono::Utc;
        use sqlx::postgres::PgPoolOptions;

        let pool = PgPoolOptions::new()
            .max_connections(4)
            .connect(&db_url)
            .await
            .expect("falha ao conectar no Postgres de teste");

        let suffix = Uuid::new_v4();
        let user_a = Uuid::new_v4();
        let user_b = Uuid::new_v4();
        let store_cnpj = format!(
            "{:014}",
            (suffix.as_u128() % 89_000_000_000_000u128) + 10_000_000_000_000u128
        );
        let store_name = format!("MERCADO TESTE DUP {suffix}");
        let access_key = format!(
            "232612{:038}",
            suffix.as_u128() % 999_999_999_999_999_999_999_999_999_999_999_999u128
        );
        let issued_at = Utc::now();

        sqlx::query(
            "INSERT INTO users (id, name, email, password_hash, share_data) VALUES ($1, $2, $3, $4, false)",
        )
        .bind(user_a)
        .bind("Teste A")
        .bind(format!("teste-dup-a-{suffix}@example.com"))
        .bind("hash_placeholder")
        .execute(&pool)
        .await
        .expect("cria user A");

        sqlx::query(
            "INSERT INTO users (id, name, email, password_hash, share_data) VALUES ($1, $2, $3, $4, false)",
        )
        .bind(user_b)
        .bind("Teste B")
        .bind(format!("teste-dup-b-{suffix}@example.com"))
        .bind("hash_placeholder")
        .execute(&pool)
        .await
        .expect("cria user B");

        let build_payload = |key: Option<String>,
                             items: Vec<CreateReceiptItem>,
                             replace: Option<bool>| CreateReceipt {
            store_name: store_name.clone(),
            store_cnpj: Some(store_cnpj.clone()),
            store_city: Some("Fortaleza".to_string()),
            store_state: Some("CE".to_string()),
            issued_at,
            access_key: key,
            replace_existing: replace,
            items,
        };

        let base_items = || {
            vec![
                CreateReceiptItem {
                    description: format!("LEITE TESTE {suffix}"),
                    quantity: d("2"),
                    unit: Some("UN".to_string()),
                    unit_price: d("5.00"),
                    category_id: None,
                    gtin: None,
                    product_id: None,
                },
                CreateReceiptItem {
                    description: format!("PAO TESTE {suffix}"),
                    quantity: d("1"),
                    unit: Some("UN".to_string()),
                    unit_price: d("8.50"),
                    category_id: None,
                    gtin: None,
                    product_id: None,
                },
            ]
        };

        let result: Result<(), String> = async {
            // 1. Primeira nota (QR/XML com chave de 44 dígitos) na Conta A -> salva
            let saved_a = save_receipt_with_items(
                &pool,
                Some(user_a),
                build_payload(Some(access_key.clone()), base_items(), None),
            )
            .await
            .map_err(|e| format!("1. deveria salvar nota inicial na Conta A: {e:?}"))?;

            // 2. Mesma chave na Conta A (QR ou XML repetido) -> DuplicateReceipt com nota existente
            let dup_key = save_receipt_with_items(
                &pool,
                Some(user_a),
                build_payload(Some(access_key.clone()), base_items(), None),
            )
            .await;
            match dup_key {
                Err(AppError::DuplicateReceipt(existing)) => {
                    if existing.receipt.id != saved_a.receipt.id {
                        return Err("2. DuplicateReceipt retornou ID diferente".into());
                    }
                }
                other => return Err(format!("2. esperado DuplicateReceipt por chave, veio: {other:?}")),
            }

            // 3. Mesmo conteúdo SEM chave e SEM CNPJ, com espaços extras no nome do mercado e itens invertidos -> barrada
            let mut reversed_items = base_items();
            reversed_items.reverse();
            reversed_items[0].description =
                format!("  {}  ", reversed_items[0].description.to_lowercase());
            let mut dup_content_payload = build_payload(None, reversed_items, None);
            dup_content_payload.store_cnpj = None;
            dup_content_payload.store_name =
                format!("  {}  ", store_name.to_lowercase().replace(' ', "   "));
            let dup_content =
                save_receipt_with_items(&pool, Some(user_a), dup_content_payload).await;
            match dup_content {
                Err(AppError::DuplicateReceipt(existing)) => {
                    if existing.receipt.id != saved_a.receipt.id {
                        return Err("3. DuplicateReceipt por conteúdo retornou ID diferente".into());
                    }
                }
                other => {
                    return Err(format!(
                        "3. esperado DuplicateReceipt por conteúdo, veio: {other:?}"
                    ))
                }
            }

            // 4. Nota legítima na Conta A (mesmo mercado, dia e total R$ 18,50, mas quantidade/preço diferentes) -> permitida
            let legit_items = vec![
                CreateReceiptItem {
                    description: format!("LEITE TESTE {suffix}"),
                    quantity: d("1"),
                    unit: Some("UN".to_string()),
                    unit_price: d("10.00"),
                    category_id: None,
                    gtin: None,
                    product_id: None,
                },
                CreateReceiptItem {
                    description: format!("PAO TESTE {suffix}"),
                    quantity: d("1"),
                    unit: Some("UN".to_string()),
                    unit_price: d("8.50"),
                    category_id: None,
                    gtin: None,
                    product_id: None,
                },
            ];
            let saved_legit = save_receipt_with_items(
                &pool,
                Some(user_a),
                build_payload(None, legit_items, None),
            )
            .await
            .map_err(|e| format!("4. nota legítima com mesma soma não deveria ser barrada: {e:?}"))?;
            if saved_legit.receipt.id == saved_a.receipt.id {
                return Err("4. deveria criar nova nota distinta".into());
            }

            // 5. Mesma chave e mesmo conteúdo na Conta B (outro familiar) -> permitida
            let saved_b = save_receipt_with_items(
                &pool,
                Some(user_b),
                build_payload(Some(access_key.clone()), base_items(), None),
            )
            .await
            .map_err(|e| format!("5. nota de outra conta (familiar) não deveria ser barrada: {e:?}"))?;
            if saved_b.receipt.user_id != Some(user_b) {
                return Err("5. nota deveria pertencer ao user_b".into());
            }

            // 6. Índice único do banco barra INSERT concorrente com mesma (user_id, access_key)
            let direct_dup = sqlx::query(
                "INSERT INTO receipts (user_id, store_id, issued_at, total_amount, access_key) VALUES ($1, $2, $3, $4, $5)",
            )
            .bind(user_a)
            .bind(saved_a.store.id)
            .bind(issued_at)
            .bind(d("18.50"))
            .bind(&access_key)
            .execute(&pool)
            .await;
            match direct_dup {
                Err(err) if is_unique_violation(&err) => {}
                other => {
                    return Err(format!(
                        "6. índice único deveria retornar 23505, veio: {other:?}"
                    ))
                }
            }

            Ok(())
        }
        .await;

        // Limpeza completa dos registros sintéticos criados pelo teste (sem tocar em dados reais)
        let _ = sqlx::query("DELETE FROM receipts WHERE user_id IN ($1, $2)")
            .bind(user_a)
            .bind(user_b)
            .execute(&pool)
            .await;
        let _ = sqlx::query("DELETE FROM products WHERE name ILIKE $1")
            .bind(format!("%{suffix}%"))
            .execute(&pool)
            .await;
        let _ = sqlx::query("DELETE FROM stores WHERE cnpj = $1")
            .bind(&store_cnpj)
            .execute(&pool)
            .await;
        let _ = sqlx::query("DELETE FROM users WHERE id IN ($1, $2)")
            .bind(user_a)
            .bind(user_b)
            .execute(&pool)
            .await;

        if let Err(msg) = result {
            panic!("{msg}");
        }
    }
}
