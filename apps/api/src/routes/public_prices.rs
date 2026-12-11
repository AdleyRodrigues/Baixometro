//! Rota pública de Crowdsourcing (Fase 12 / 16): busca de produtos e insights comunitários por localização.

use axum::{
    extract::{Query, State},
    Json,
};
use rust_decimal::Decimal;
use serde::Deserialize;

use crate::{
    error::AppResult,
    models::{
        CheapestStore, CityCategoryInsight, CityPriceTrendPoint, CityRadarSummary,
        PriceDropProduct, PriceSpikeProduct, PublicCity, PublicCityInsights, PublicPriceSearchItem,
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

/// `GET /public/insights?city={city}&state={state}` — Rota pública (sem autenticação) que retorna:
/// 1. Top 10 Produtos que mais subiram de preço na cidade (comparando último preço com a média de 30 dias).
/// 2. Top 5 mercados com menores médias de preços observados na cidade.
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

    // 1. Top 10 produtos com maior alta de preço na cidade (último preço vs média dos últimos 30 dias)
    let top_price_spikes = sqlx::query_as::<_, PriceSpikeProduct>(
        r#"
        WITH city_obs AS (
            SELECT
                po.product_id,
                p.name AS product_name,
                s.name AS store_name,
                po.unit_price,
                po.observed_at,
                ROW_NUMBER() OVER (
                    PARTITION BY po.product_id
                    ORDER BY po.observed_at DESC, po.id DESC
                ) AS rn
            FROM price_observations po
            INNER JOIN stores s ON s.id = po.store_id
            INNER JOIN products p ON p.id = po.product_id
            WHERE unaccent(lower(s.city)) = unaccent(lower($1))
              AND lower(s.state) = lower($2)
              AND po.is_public = true
              AND po.observed_at >= now() - INTERVAL '30 days'
        ),
        city_averages AS (
            SELECT
                po.product_id,
                AVG(po.unit_price) AS avg_price
            FROM price_observations po
            INNER JOIN stores s ON s.id = po.store_id
            WHERE unaccent(lower(s.city)) = unaccent(lower($1))
              AND lower(s.state) = lower($2)
              AND po.is_public = true
              AND po.observed_at >= now() - INTERVAL '30 days'
            GROUP BY po.product_id
        )
        SELECT
            co.product_id,
            co.product_name,
            co.unit_price AS current_price,
            ROUND(ca.avg_price, 2) AS average_30d_price,
            ROUND(((co.unit_price - ca.avg_price) / ca.avg_price) * 100, 2) AS percentage_increase,
            co.store_name,
            co.observed_at
        FROM city_obs co
        INNER JOIN city_averages ca ON ca.product_id = co.product_id
        WHERE co.rn = 1
          AND ca.avg_price > 0
          AND co.unit_price > ca.avg_price
        ORDER BY percentage_increase DESC
        LIMIT 10
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_all(&state.pool)
    .await?;

    // 2. Top 5 mercados com os preços mais baixos na cidade (menor média de preços observados)
    let cheapest_stores = sqlx::query_as::<_, CheapestStore>(
        r#"
        SELECT
            s.id AS store_id,
            s.name AS store_name,
            ROUND(AVG(po.unit_price), 2) AS average_price,
            COUNT(po.id) AS observation_count
        FROM stores s
        INNER JOIN price_observations po ON po.store_id = s.id
        WHERE unaccent(lower(s.city)) = unaccent(lower($1))
          AND lower(s.state) = lower($2)
          AND po.is_public = true
        GROUP BY s.id, s.name
        ORDER BY average_price ASC, observation_count DESC
        LIMIT 5
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_all(&state.pool)
    .await?;

    // 3. Contadores gerais da cidade nos últimos 30 dias (preços monitorados, notas e mercados)
    let (observation_count_30d, receipt_count_30d, store_count): (i64, i64, i64) = sqlx::query_as(
        r#"
        SELECT
            COUNT(po.id) AS observation_count_30d,
            COUNT(DISTINCT ri.receipt_id) AS receipt_count_30d,
            COUNT(DISTINCT s.id) AS store_count
        FROM price_observations po
        INNER JOIN stores s ON s.id = po.store_id
        INNER JOIN receipt_items ri ON ri.id = po.receipt_item_id
        WHERE unaccent(lower(s.city)) = unaccent(lower($1))
          AND lower(s.state) = lower($2)
          AND po.is_public = true
          AND po.observed_at >= now() - INTERVAL '30 days'
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_one(&state.pool)
    .await?;

    // 4. Variação média da cesta (último preço vs média de 30 dias dos produtos com 2+ observações)
    let avg_variation_pct: Option<Decimal> = sqlx::query_scalar(
        r#"
        WITH city_obs AS (
            SELECT
                po.product_id,
                po.unit_price,
                ROW_NUMBER() OVER (
                    PARTITION BY po.product_id
                    ORDER BY po.observed_at DESC, po.id DESC
                ) AS rn
            FROM price_observations po
            INNER JOIN stores s ON s.id = po.store_id
            WHERE unaccent(lower(s.city)) = unaccent(lower($1))
              AND lower(s.state) = lower($2)
              AND po.is_public = true
              AND po.observed_at >= now() - INTERVAL '30 days'
        ),
        city_averages AS (
            SELECT
                po.product_id,
                AVG(po.unit_price) AS avg_price
            FROM price_observations po
            INNER JOIN stores s ON s.id = po.store_id
            WHERE unaccent(lower(s.city)) = unaccent(lower($1))
              AND lower(s.state) = lower($2)
              AND po.is_public = true
              AND po.observed_at >= now() - INTERVAL '30 days'
            GROUP BY po.product_id
            HAVING COUNT(po.id) >= 2 AND AVG(po.unit_price) > 0
        )
        SELECT ROUND(AVG(((co.unit_price - ca.avg_price) / ca.avg_price) * 100), 1)
        FROM city_obs co
        INNER JOIN city_averages ca ON ca.product_id = co.product_id
        WHERE co.rn = 1
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_one(&state.pool)
    .await?;

    // 5. Maior queda de preço nos últimos 30 dias (destaque do Baixômetro)
    let biggest_drop = sqlx::query_as::<_, PriceDropProduct>(
        r#"
        WITH city_obs AS (
            SELECT
                po.product_id,
                p.name AS product_name,
                s.name AS store_name,
                po.unit_price,
                po.observed_at,
                ROW_NUMBER() OVER (
                    PARTITION BY po.product_id
                    ORDER BY po.observed_at DESC, po.id DESC
                ) AS rn
            FROM price_observations po
            INNER JOIN stores s ON s.id = po.store_id
            INNER JOIN products p ON p.id = po.product_id
            WHERE unaccent(lower(s.city)) = unaccent(lower($1))
              AND lower(s.state) = lower($2)
              AND po.is_public = true
              AND po.observed_at >= now() - INTERVAL '30 days'
        ),
        city_averages AS (
            SELECT
                po.product_id,
                AVG(po.unit_price) AS avg_price
            FROM price_observations po
            INNER JOIN stores s ON s.id = po.store_id
            WHERE unaccent(lower(s.city)) = unaccent(lower($1))
              AND lower(s.state) = lower($2)
              AND po.is_public = true
              AND po.observed_at >= now() - INTERVAL '30 days'
            GROUP BY po.product_id
            HAVING AVG(po.unit_price) > 0
        )
        SELECT
            co.product_id,
            co.product_name,
            co.unit_price AS current_price,
            ROUND(ca.avg_price, 2) AS average_30d_price,
            ROUND(((ca.avg_price - co.unit_price) / ca.avg_price) * 100, 1) AS percentage_drop,
            co.store_name,
            co.observed_at
        FROM city_obs co
        INNER JOIN city_averages ca ON ca.product_id = co.product_id
        WHERE co.rn = 1
          AND co.unit_price < ca.avg_price
        ORDER BY percentage_drop DESC
        LIMIT 1
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_optional(&state.pool)
    .await?;

    // 6. Série temporal de evolução de preços (últimos 6 meses; fallback diário nos últimos 30 dias se houver <= 1 mês)
    let monthly_trend = sqlx::query_as::<_, CityPriceTrendPoint>(
        r#"
        SELECT
            to_char(date_trunc('month', po.observed_at), 'YYYY-MM') AS period,
            ROUND(AVG(po.unit_price), 2) AS average_price,
            COUNT(po.id) AS observation_count
        FROM price_observations po
        INNER JOIN stores s ON s.id = po.store_id
        WHERE unaccent(lower(s.city)) = unaccent(lower($1))
          AND lower(s.state) = lower($2)
          AND po.is_public = true
          AND po.observed_at >= now() - INTERVAL '6 months'
        GROUP BY date_trunc('month', po.observed_at)
        ORDER BY date_trunc('month', po.observed_at) ASC
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_all(&state.pool)
    .await?;

    let price_trend = if monthly_trend.len() <= 1 {
        let daily_trend = sqlx::query_as::<_, CityPriceTrendPoint>(
            r#"
            SELECT
                to_char(date_trunc('day', po.observed_at), 'YYYY-MM-DD') AS period,
                ROUND(AVG(po.unit_price), 2) AS average_price,
                COUNT(po.id) AS observation_count
            FROM price_observations po
            INNER JOIN stores s ON s.id = po.store_id
            WHERE unaccent(lower(s.city)) = unaccent(lower($1))
              AND lower(s.state) = lower($2)
              AND po.is_public = true
              AND po.observed_at >= now() - INTERVAL '30 days'
            GROUP BY date_trunc('day', po.observed_at)
            ORDER BY date_trunc('day', po.observed_at) ASC
            "#,
        )
        .bind(city)
        .bind(state_uf)
        .fetch_all(&state.pool)
        .await?;

        if daily_trend.len() > monthly_trend.len() {
            daily_trend
        } else {
            monthly_trend
        }
    } else {
        monthly_trend
    };

    // 7. Média por categoria na cidade (últimos 90 dias)
    let category_averages = sqlx::query_as::<_, CityCategoryInsight>(
        r#"
        SELECT
            COALESCE(c.name, 'Outros') AS category_name,
            COALESCE(c.icon, '🛒') AS category_icon,
            ROUND(AVG(po.unit_price), 2) AS average_price,
            COUNT(po.id) AS observation_count
        FROM price_observations po
        INNER JOIN stores s ON s.id = po.store_id
        INNER JOIN receipt_items ri ON ri.id = po.receipt_item_id
        LEFT JOIN categories c ON c.id = ri.category_id
        WHERE unaccent(lower(s.city)) = unaccent(lower($1))
          AND lower(s.state) = lower($2)
          AND po.is_public = true
          AND po.observed_at >= now() - INTERVAL '90 days'
        GROUP BY COALESCE(c.name, 'Outros'), COALESCE(c.icon, '🛒')
        ORDER BY observation_count DESC, average_price ASC
        LIMIT 6
        "#,
    )
    .bind(city)
    .bind(state_uf)
    .fetch_all(&state.pool)
    .await?;

    // Economia estimada do mercado mais barato em relação à média dos demais
    let cheapest_store_name = cheapest_stores.first().map(|s| s.store_name.clone());
    let cheapest_store_savings_pct = if cheapest_stores.len() >= 2 {
        let min_price = cheapest_stores[0].average_price;
        let others_sum: Decimal = cheapest_stores[1..].iter().map(|s| s.average_price).sum();
        let others_avg = others_sum / Decimal::from((cheapest_stores.len() - 1) as i64);
        if others_avg > Decimal::ZERO && others_avg > min_price {
            Some((((others_avg - min_price) / others_avg) * Decimal::from(100)).round_dp(1))
        } else {
            None
        }
    } else {
        None
    };

    Ok(Json(PublicCityInsights {
        city: city.to_uppercase(),
        state: state_uf.to_uppercase(),
        summary: CityRadarSummary {
            observation_count_30d,
            receipt_count_30d,
            store_count,
            avg_variation_pct,
            cheapest_store_name,
            cheapest_store_savings_pct,
            biggest_drop,
        },
        top_price_spikes,
        cheapest_stores,
        price_trend,
        category_averages,
    }))
}

/// `GET /public/cities` — Lista as cidades já cadastradas no Radar público.
/// O MVP inicia com Fortaleza/CE e novas cidades são registradas automaticamente ao salvar notas.
pub async fn list_public_cities(State(state): State<AppState>) -> AppResult<Json<Vec<PublicCity>>> {
    let cities = list_cities(&state.pool).await?;
    Ok(Json(cities))
}
