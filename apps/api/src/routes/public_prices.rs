//! Rota pública de Crowdsourcing (Fase 12 / 16): busca de produtos e insights comunitários por localização.

use std::collections::{HashMap, HashSet};

use axum::{
    extract::{Query, State},
    Json,
};
use chrono::{DateTime, Duration, Utc};
use rust_decimal::Decimal;
use serde::Deserialize;
use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    error::AppResult,
    models::{
        CheapestStore, CityCategoryCount, CityRadarSummary, MonitoredCityProduct, PriceDropProduct,
        PriceSpikeProduct, ProductPricePoint, PublicCity, PublicCityInsights,
        PublicPriceSearchItem,
    },
    repository::cities::list_cities,
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct PublicPriceSearchQuery {
    #[serde(default)]
    pub q: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PublicCityInsightsQuery {
    pub city: String,
    pub state: String,
}

#[derive(Debug, Clone, FromRow)]
struct CityObservationRow {
    product_id: Uuid,
    product_name: String,
    unit: String,
    store_id: Uuid,
    store_name: String,
    receipt_id: Uuid,
    category_name: String,
    category_icon: String,
    unit_price: Decimal,
    observed_at: DateTime<Utc>,
}

/// `GET /public/prices/search?q={query}` — Rota pública (sem autenticação) que retorna
/// os últimos preços compartilhados anonimamente (`is_public = true`) pela comunidade,
/// ordenados do menor preço unitário para o maior.
pub async fn search_public_prices(
    State(state): State<AppState>,
    Query(query): Query<PublicPriceSearchQuery>,
) -> AppResult<Json<Vec<PublicPriceSearchItem>>> {
    let raw_term = query.q.unwrap_or_default();
    let trimmed = raw_term.trim();

    let items = if trimmed.is_empty() {
        sqlx::query_as::<_, PublicPriceSearchItem>(
            r#"
            WITH latest_per_store AS (
                SELECT DISTINCT ON (po.product_id, po.store_id)
                    po.product_id,
                    p.name AS product_name,
                    p.brand AS product_brand,
                    p.gtin,
                    s.name AS store_name,
                    po.unit_price,
                    po.unit_price_per_kg_l,
                    po.observed_at
                FROM price_observations po
                JOIN products p ON p.id = po.product_id
                JOIN stores s ON s.id = po.store_id
                WHERE po.is_public = true
                ORDER BY po.product_id, po.store_id, po.observed_at DESC
            )
            SELECT
                product_id,
                product_name,
                product_brand,
                gtin,
                store_name,
                unit_price,
                unit_price_per_kg_l,
                observed_at
            FROM latest_per_store
            ORDER BY unit_price ASC, observed_at DESC
            LIMIT 50
            "#,
        )
        .fetch_all(&state.pool)
        .await?
    } else {
        let pattern = format!("%{trimmed}%");
        sqlx::query_as::<_, PublicPriceSearchItem>(
            r#"
            WITH latest_per_store AS (
                SELECT DISTINCT ON (po.product_id, po.store_id)
                    po.product_id,
                    p.name AS product_name,
                    p.brand AS product_brand,
                    p.gtin,
                    s.name AS store_name,
                    po.unit_price,
                    po.unit_price_per_kg_l,
                    po.observed_at
                FROM price_observations po
                JOIN products p ON p.id = po.product_id
                JOIN stores s ON s.id = po.store_id
                WHERE po.is_public = true
                  AND (
                    p.name ILIKE $1
                    OR COALESCE(p.brand, '') ILIKE $1
                    OR COALESCE(p.gtin, '') ILIKE $1
                    OR s.name ILIKE $1
                  )
                ORDER BY po.product_id, po.store_id, po.observed_at DESC
            )
            SELECT
                product_id,
                product_name,
                product_brand,
                gtin,
                store_name,
                unit_price,
                unit_price_per_kg_l,
                observed_at
            FROM latest_per_store
            ORDER BY unit_price ASC, observed_at DESC
            LIMIT 50
            "#,
        )
        .bind(pattern)
        .fetch_all(&state.pool)
        .await?
    };

    Ok(Json(items))
}

/// Agrega observações públicas de uma cidade em métricas coerentes por produto
/// e ranking justo de mercados (vitórias de menor preço + economia % em itens compartilhados).
fn build_city_insights(
    city: &str,
    state_uf: &str,
    rows: Vec<CityObservationRow>,
    now: DateTime<Utc>,
) -> PublicCityInsights {
    let cutoff_30d = now - Duration::days(30);

    let total_observations = rows.len() as i64;
    let mut all_stores: HashSet<Uuid> = HashSet::new();
    let mut store_names: HashMap<Uuid, String> = HashMap::new();
    let mut store_obs_counts: HashMap<Uuid, i64> = HashMap::new();
    let mut store_products: HashMap<Uuid, HashSet<Uuid>> = HashMap::new();

    let mut observation_count_30d: i64 = 0;
    let mut receipts_30d: HashSet<Uuid> = HashSet::new();
    let mut stores_30d: HashSet<Uuid> = HashSet::new();

    let mut by_product: HashMap<Uuid, Vec<CityObservationRow>> = HashMap::new();
    let mut category_products: HashMap<(String, String), HashSet<Uuid>> = HashMap::new();
    let mut category_obs_counts: HashMap<(String, String), i64> = HashMap::new();

    for row in rows {
        all_stores.insert(row.store_id);
        store_names
            .entry(row.store_id)
            .or_insert_with(|| row.store_name.clone());
        *store_obs_counts.entry(row.store_id).or_insert(0) += 1;
        store_products
            .entry(row.store_id)
            .or_default()
            .insert(row.product_id);

        if row.observed_at >= cutoff_30d {
            observation_count_30d += 1;
            receipts_30d.insert(row.receipt_id);
            stores_30d.insert(row.store_id);
        }

        let cat_key = (row.category_name.clone(), row.category_icon.clone());
        category_products
            .entry(cat_key.clone())
            .or_default()
            .insert(row.product_id);
        *category_obs_counts.entry(cat_key).or_insert(0) += 1;

        by_product.entry(row.product_id).or_default().push(row);
    }

    let mut store_wins: HashMap<Uuid, i64> = HashMap::new();
    let mut store_savings_samples: HashMap<Uuid, Vec<Decimal>> = HashMap::new();
    let mut product_variations: Vec<Decimal> = Vec::new();

    let mut monitored_products: Vec<MonitoredCityProduct> = Vec::with_capacity(by_product.len());
    let mut top_price_spikes: Vec<PriceSpikeProduct> = Vec::new();
    let mut top_price_drops: Vec<PriceDropProduct> = Vec::new();

    for (product_id, mut obs) in by_product {
        obs.sort_by_key(|r| r.observed_at);

        let latest = match obs.last() {
            Some(row) => row,
            None => continue,
        };

        // Último preço conhecido de cada mercado para este produto
        let mut latest_by_store: HashMap<Uuid, &CityObservationRow> = HashMap::new();
        for row in &obs {
            latest_by_store.insert(row.store_id, row);
        }

        // Mercado com menor preço atual (desempata pela coleta mais recente)
        let cheapest_row = latest_by_store
            .values()
            .copied()
            .min_by(|a, b| {
                a.unit_price
                    .cmp(&b.unit_price)
                    .then_with(|| b.observed_at.cmp(&a.observed_at))
            })
            .unwrap_or(latest);

        *store_wins.entry(cheapest_row.store_id).or_insert(0) += 1;

        // Economia % justa apenas em produtos presentes em 2+ mercados distintos
        if latest_by_store.len() >= 2 {
            let store_entries: Vec<(Uuid, Decimal)> = latest_by_store
                .iter()
                .map(|(sid, r)| (*sid, r.unit_price))
                .collect();
            let total_sum: Decimal = store_entries.iter().map(|(_, p)| *p).sum();
            let other_count = Decimal::from((store_entries.len() - 1) as i64);

            for (sid, price) in &store_entries {
                let others_avg = (total_sum - *price) / other_count;
                if others_avg > Decimal::ZERO {
                    let savings_pct =
                        (((others_avg - *price) / others_avg) * Decimal::from(100)).round_dp(1);
                    store_savings_samples
                        .entry(*sid)
                        .or_default()
                        .push(savings_pct);
                }
            }
        }

        // Variação real do mesmo produto (último preço vs. penúltimo preço)
        let (previous_price, variation_pct) = if obs.len() >= 2 {
            let prev = obs[obs.len() - 2].unit_price;
            if prev > Decimal::ZERO {
                let pct = (((latest.unit_price - prev) / prev) * Decimal::from(100)).round_dp(1);
                product_variations.push(pct);

                if latest.unit_price > prev {
                    top_price_spikes.push(PriceSpikeProduct {
                        product_id,
                        product_name: latest.product_name.clone(),
                        current_price: latest.unit_price,
                        average_30d_price: prev,
                        percentage_increase: pct,
                        store_name: latest.store_name.clone(),
                        observed_at: latest.observed_at,
                    });
                } else if latest.unit_price < prev {
                    let drop_pct =
                        (((prev - latest.unit_price) / prev) * Decimal::from(100)).round_dp(1);
                    top_price_drops.push(PriceDropProduct {
                        product_id,
                        product_name: latest.product_name.clone(),
                        current_price: latest.unit_price,
                        average_30d_price: prev,
                        percentage_drop: drop_pct,
                        store_name: latest.store_name.clone(),
                        observed_at: latest.observed_at,
                    });
                }

                (Some(prev), Some(pct))
            } else {
                (None, None)
            }
        } else {
            (None, None)
        };

        // Últimos 20 pontos de histórico cronológico deste produto para o gráfico
        let start_idx = obs.len().saturating_sub(20);
        let recent_history: Vec<ProductPricePoint> = obs[start_idx..]
            .iter()
            .map(|row| ProductPricePoint {
                observed_at: row.observed_at,
                unit_price: row.unit_price,
                store_name: row.store_name.clone(),
            })
            .collect();

        monitored_products.push(MonitoredCityProduct {
            product_id,
            product_name: latest.product_name.clone(),
            unit: latest.unit.clone(),
            lowest_price: cheapest_row.unit_price,
            latest_price: latest.unit_price,
            previous_price,
            variation_pct,
            cheapest_store_name: cheapest_row.store_name.clone(),
            last_observed_at: latest.observed_at,
            observation_count: obs.len() as i64,
            store_count: latest_by_store.len() as i64,
            recent_history,
        });
    }

    // Ordenação: produtos mais monitorados primeiro, depois mais recentes, depois alfabético
    monitored_products.sort_by(|a, b| {
        b.observation_count
            .cmp(&a.observation_count)
            .then_with(|| b.last_observed_at.cmp(&a.last_observed_at))
            .then_with(|| a.product_name.cmp(&b.product_name))
    });

    top_price_spikes.sort_by(|a, b| {
        b.percentage_increase
            .cmp(&a.percentage_increase)
            .then_with(|| b.observed_at.cmp(&a.observed_at))
    });
    top_price_spikes.truncate(10);

    top_price_drops.sort_by(|a, b| {
        b.percentage_drop
            .cmp(&a.percentage_drop)
            .then_with(|| b.observed_at.cmp(&a.observed_at))
    });
    top_price_drops.truncate(10);

    // Ranking justo de mercados: vitórias de menor preço > economia % média > volume de coletas
    let mut cheapest_stores: Vec<CheapestStore> = all_stores
        .iter()
        .map(|store_id| {
            let avg_savings_pct = store_savings_samples.get(store_id).and_then(|samples| {
                if samples.is_empty() {
                    None
                } else {
                    let sum: Decimal = samples.iter().copied().sum();
                    Some((sum / Decimal::from(samples.len() as i64)).round_dp(1))
                }
            });

            CheapestStore {
                store_id: *store_id,
                store_name: store_names.get(store_id).cloned().unwrap_or_default(),
                cheapest_product_wins: *store_wins.get(store_id).unwrap_or(&0),
                monitored_products: store_products.get(store_id).map_or(0, |s| s.len() as i64),
                observation_count: *store_obs_counts.get(store_id).unwrap_or(&0),
                avg_savings_pct,
            }
        })
        .collect();

    cheapest_stores.sort_by(|a, b| {
        b.cheapest_product_wins
            .cmp(&a.cheapest_product_wins)
            .then_with(|| {
                b.avg_savings_pct
                    .unwrap_or(Decimal::MIN)
                    .cmp(&a.avg_savings_pct.unwrap_or(Decimal::MIN))
            })
            .then_with(|| b.observation_count.cmp(&a.observation_count))
            .then_with(|| a.store_name.cmp(&b.store_name))
    });
    cheapest_stores.truncate(5);

    // Categorias por quantidade de produtos monitorados (sem misturar médias em R$)
    let mut category_counts: Vec<CityCategoryCount> = category_products
        .into_iter()
        .map(|((category_name, category_icon), prods)| {
            let observation_count = *category_obs_counts
                .get(&(category_name.clone(), category_icon.clone()))
                .unwrap_or(&0);
            CityCategoryCount {
                category_name,
                category_icon,
                product_count: prods.len() as i64,
                observation_count,
            }
        })
        .collect();

    category_counts.sort_by(|a, b| {
        b.product_count
            .cmp(&a.product_count)
            .then_with(|| b.observation_count.cmp(&a.observation_count))
            .then_with(|| a.category_name.cmp(&b.category_name))
    });
    category_counts.truncate(6);

    let avg_variation_pct = if product_variations.is_empty() {
        None
    } else {
        let sum: Decimal = product_variations.iter().copied().sum();
        Some((sum / Decimal::from(product_variations.len() as i64)).round_dp(1))
    };

    let (cheapest_store_name, cheapest_store_wins, cheapest_store_savings_pct) =
        match cheapest_stores.first() {
            Some(leader) => (
                Some(leader.store_name.clone()),
                leader.cheapest_product_wins,
                leader.avg_savings_pct,
            ),
            None => (None, 0, None),
        };

    let biggest_drop = top_price_drops.first().cloned();

    PublicCityInsights {
        city: city.to_uppercase(),
        state: state_uf.to_uppercase(),
        summary: CityRadarSummary {
            total_products: monitored_products.len() as i64,
            total_observations,
            total_stores: all_stores.len() as i64,
            observation_count_30d,
            receipt_count_30d: receipts_30d.len() as i64,
            store_count: stores_30d.len() as i64,
            avg_variation_pct,
            cheapest_store_name,
            cheapest_store_wins,
            cheapest_store_savings_pct,
            biggest_drop,
        },
        monitored_products,
        top_price_spikes,
        top_price_drops,
        cheapest_stores,
        category_counts,
    }
}

/// `GET /public/insights?city={city}&state={state}` — Rota pública (sem autenticação) que retorna:
/// vitrine de produtos monitorados com menor preço e histórico recente, ranking justo de mercados
/// por vitórias de menor preço, maiores quedas/altas e KPIs coerentes por produto.
pub async fn get_public_insights(
    State(state): State<AppState>,
    Query(query): Query<PublicCityInsightsQuery>,
) -> AppResult<Json<PublicCityInsights>> {
    let city = query.city.trim();
    let state_uf = query.state.trim();

    if city.is_empty() || state_uf.is_empty() {
        return Err(crate::error::AppError::Validation(
            "Os parâmetros city e state são obrigatórios".to_string(),
        ));
    }

    let rows = sqlx::query_as::<_, CityObservationRow>(
        r#"
        SELECT
            po.product_id,
            p.name AS product_name,
            ri.unit AS unit,
            po.store_id,
            s.name AS store_name,
            ri.receipt_id,
            COALESCE(c.name, 'Outros') AS category_name,
            COALESCE(c.icon, '🛒') AS category_icon,
            po.unit_price,
            po.observed_at
        FROM price_observations po
        INNER JOIN stores s ON s.id = po.store_id
        INNER JOIN products p ON p.id = po.product_id
        INNER JOIN receipt_items ri ON ri.id = po.receipt_item_id
        LEFT JOIN categories c ON c.id = ri.category_id
        WHERE unaccent(lower(s.city)) = unaccent(lower($1))
          AND lower(s.state) = lower($2)
          AND po.is_public = true
        ORDER BY po.observed_at ASC, po.id ASC
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(build_city_insights(city, state_uf, rows, Utc::now())))
}

/// `GET /public/cities` — Lista as cidades já cadastradas no Radar público.
/// O MVP inicia com Fortaleza/CE e novas cidades são registradas automaticamente ao salvar notas.
pub async fn list_public_cities(State(state): State<AppState>) -> AppResult<Json<Vec<PublicCity>>> {
    let cities = list_cities(&state.pool).await?;
    Ok(Json(cities))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::str::FromStr;

    fn dec(v: &str) -> Decimal {
        Decimal::from_str(v).unwrap()
    }

    #[test]
    fn test_build_city_insights_single_store_old_receipt_is_coherent() {
        let now = Utc::now();
        let old_date = now - Duration::days(45);
        let store_id = Uuid::new_v4();
        let receipt_id = Uuid::new_v4();

        let rows = vec![
            CityObservationRow {
                product_id: Uuid::new_v4(),
                product_name: "BANANA PRATA kg".to_string(),
                unit: "KG1".to_string(),
                store_id,
                store_name: "SUPERMERCADO GUARA LTDA".to_string(),
                receipt_id,
                category_name: "Hortifruti".to_string(),
                category_icon: "🥬".to_string(),
                unit_price: dec("7.49"),
                observed_at: old_date,
            },
            CityObservationRow {
                product_id: Uuid::new_v4(),
                product_name: "BAR NUTS MORANGO".to_string(),
                unit: "UN1".to_string(),
                store_id,
                store_name: "SUPERMERCADO GUARA LTDA".to_string(),
                receipt_id,
                category_name: "Outros".to_string(),
                category_icon: "🛒".to_string(),
                unit_price: dec("5.99"),
                observed_at: old_date,
            },
        ];

        let insights = build_city_insights("Fortaleza", "CE", rows, now);
        assert_eq!(insights.summary.total_products, 2);
        assert_eq!(insights.summary.total_observations, 2);
        assert_eq!(insights.summary.observation_count_30d, 0);
        assert_eq!(insights.summary.cheapest_store_wins, 2);
        assert_eq!(insights.summary.cheapest_store_savings_pct, None);
        assert_eq!(insights.summary.avg_variation_pct, None);
        assert_eq!(insights.monitored_products.len(), 2);
        assert_eq!(insights.cheapest_stores.len(), 1);
        assert_eq!(insights.cheapest_stores[0].cheapest_product_wins, 2);
        assert_eq!(insights.cheapest_stores[0].avg_savings_pct, None);
    }

    #[test]
    fn test_build_city_insights_multi_store_wins_drops_and_spikes() {
        let now = Utc::now();
        let d1 = now - Duration::days(10);
        let d2 = now - Duration::days(2);
        let store_a = Uuid::new_v4();
        let store_b = Uuid::new_v4();
        let prod_arroz = Uuid::new_v4();
        let prod_cafe = Uuid::new_v4();

        let rows = vec![
            CityObservationRow {
                product_id: prod_arroz,
                product_name: "Arroz 5kg".to_string(),
                unit: "UN".to_string(),
                store_id: store_b,
                store_name: "Mercado Caro".to_string(),
                receipt_id: Uuid::new_v4(),
                category_name: "Mercearia".to_string(),
                category_icon: "🌾".to_string(),
                unit_price: dec("30.00"),
                observed_at: d1,
            },
            CityObservationRow {
                product_id: prod_arroz,
                product_name: "Arroz 5kg".to_string(),
                unit: "UN".to_string(),
                store_id: store_a,
                store_name: "Mercado Barato".to_string(),
                receipt_id: Uuid::new_v4(),
                category_name: "Mercearia".to_string(),
                category_icon: "🌾".to_string(),
                unit_price: dec("24.00"),
                observed_at: d2,
            },
            CityObservationRow {
                product_id: prod_cafe,
                product_name: "Café 500g".to_string(),
                unit: "UN".to_string(),
                store_id: store_a,
                store_name: "Mercado Barato".to_string(),
                receipt_id: Uuid::new_v4(),
                category_name: "Mercearia".to_string(),
                category_icon: "🌾".to_string(),
                unit_price: dec("15.00"),
                observed_at: d1,
            },
            CityObservationRow {
                product_id: prod_cafe,
                product_name: "Café 500g".to_string(),
                unit: "UN".to_string(),
                store_id: store_b,
                store_name: "Mercado Caro".to_string(),
                receipt_id: Uuid::new_v4(),
                category_name: "Mercearia".to_string(),
                category_icon: "🌾".to_string(),
                unit_price: dec("18.00"),
                observed_at: d2,
            },
        ];

        let insights = build_city_insights("Fortaleza", "CE", rows, now);
        assert_eq!(insights.summary.total_products, 2);
        assert_eq!(insights.summary.observation_count_30d, 4);
        assert_eq!(insights.top_price_drops.len(), 1);
        assert_eq!(insights.top_price_drops[0].product_name, "Arroz 5kg");
        assert_eq!(insights.top_price_drops[0].percentage_drop, dec("20.0"));
        assert_eq!(insights.top_price_spikes.len(), 1);
        assert_eq!(insights.top_price_spikes[0].product_name, "Café 500g");
        assert_eq!(
            insights.top_price_spikes[0].percentage_increase,
            dec("20.0")
        );
        // Mercado Barato lidera em ambos (Arroz 24 < 30 e Café 15 < 18)
        assert_eq!(insights.cheapest_stores[0].store_name, "Mercado Barato");
        assert_eq!(insights.cheapest_stores[0].cheapest_product_wins, 2);
        assert!(insights.cheapest_stores[0].avg_savings_pct.unwrap() > Decimal::ZERO);
    }
}
