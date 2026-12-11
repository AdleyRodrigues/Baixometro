use sqlx::{PgPool, Postgres, Transaction};

use crate::{error::AppResult, models::PublicCity};

/// Confere se a cidade/UF já existe no registro de municípios atendidos.
/// Se ainda não existir, cadastra a cidade automaticamente para o Radar.
/// A comparação ignora acentos e caixa (ex: "Fortaleza" x "FORTALEZA").
pub async fn ensure_city(
    tx: &mut Transaction<'_, Postgres>,
    city: &str,
    state: &str,
) -> AppResult<()> {
    let trimmed_city = city.trim();
    let trimmed_state = state.trim().to_uppercase();

    if trimmed_city.is_empty() || trimmed_state.len() != 2 {
        return Ok(());
    }

    sqlx::query(
        r#"
        INSERT INTO cities (name, state)
        VALUES (upper($1), $2)
        ON CONFLICT DO NOTHING
        "#,
    )
    .bind(trimmed_city)
    .bind(&trimmed_state)
    .execute(&mut **tx)
    .await?;

    Ok(())
}

/// Lista todos os municípios registrados no Radar público.
/// Mantém Fortaleza/CE no topo (foco inicial do MVP) seguido pelas demais cidades.
pub async fn list_cities(pool: &PgPool) -> AppResult<Vec<PublicCity>> {
    let cities = sqlx::query_as::<_, PublicCity>(
        r#"
        SELECT id, name, state
        FROM cities
        ORDER BY
            CASE
                WHEN immutable_unaccent(lower(name)) = 'fortaleza' AND lower(state) = 'ce' THEN 0
                WHEN lower(state) = 'ce' THEN 1
                ELSE 2
            END,
            state ASC,
            name ASC
        "#,
    )
    .fetch_all(pool)
    .await?;

    Ok(cities)
}
