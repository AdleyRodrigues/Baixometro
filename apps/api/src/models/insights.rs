use chrono::{DateTime, Utc};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use ts_rs::TS;
use uuid::Uuid;

/// Item retornado pela busca pública de preços (`GET /public/prices/search?q=...`).
#[derive(Debug, Clone, Serialize, Deserialize, FromRow, TS)]
#[ts(export)]
pub struct PublicPriceSearchItem {
    pub product_id: Uuid,
    pub product_name: String,
    pub product_brand: Option<String>,
    pub gtin: Option<String>,
    pub store_name: String,
    #[ts(type = "number")]
    pub unit_price: Decimal,
    #[ts(type = "number | null")]
    pub unit_price_per_kg_l: Option<Decimal>,
    pub observed_at: DateTime<Utc>,
}

/// Produto que sofreu alta expressiva de preço em relação à média dos últimos 30 dias na cidade.
#[derive(Debug, Clone, Serialize, FromRow, TS)]
#[ts(export)]
pub struct PriceSpikeProduct {
    pub product_id: Uuid,
    pub product_name: String,
    #[ts(type = "number")]
    pub current_price: Decimal,
    #[ts(type = "number")]
    pub average_30d_price: Decimal,
    #[ts(type = "number")]
    pub percentage_increase: Decimal,
    pub store_name: String,
    pub observed_at: DateTime<Utc>,
}

/// Estabelecimento com menor média de preços observados na cidade.
#[derive(Debug, Clone, Serialize, FromRow, TS)]
#[ts(export)]
pub struct CheapestStore {
    pub store_id: Uuid,
    pub store_name: String,
    #[ts(type = "number")]
    pub average_price: Decimal,
    #[ts(type = "number")]
    pub observation_count: i64,
}

/// Município atendido no Radar público (`GET /public/cities`).
#[derive(Debug, Clone, Serialize, FromRow, TS)]
#[ts(export)]
pub struct PublicCity {
    pub id: Uuid,
    pub name: String,
    pub state: String,
}

/// Produto que sofreu maior queda de preço em relação à média dos últimos 30 dias na cidade.
#[derive(Debug, Clone, Serialize, FromRow, TS)]
#[ts(export)]
pub struct PriceDropProduct {
    pub product_id: Uuid,
    pub product_name: String,
    #[ts(type = "number")]
    pub current_price: Decimal,
    #[ts(type = "number")]
    pub average_30d_price: Decimal,
    #[ts(type = "number")]
    pub percentage_drop: Decimal,
    pub store_name: String,
    pub observed_at: DateTime<Utc>,
}

/// Ponto da série temporal de preço médio registrado na cidade.
#[derive(Debug, Clone, Serialize, FromRow, TS)]
#[ts(export)]
pub struct CityPriceTrendPoint {
    pub period: String,
    #[ts(type = "number")]
    pub average_price: Decimal,
    #[ts(type = "number")]
    pub observation_count: i64,
}

/// Resumo de preço médio por categoria na cidade.
#[derive(Debug, Clone, Serialize, FromRow, TS)]
#[ts(export)]
pub struct CityCategoryInsight {
    pub category_name: String,
    pub category_icon: String,
    #[ts(type = "number")]
    pub average_price: Decimal,
    #[ts(type = "number")]
    pub observation_count: i64,
}

/// Indicadores resumidos (KPIs) do Radar da cidade nos últimos 30 dias.
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct CityRadarSummary {
    #[ts(type = "number")]
    pub observation_count_30d: i64,
    #[ts(type = "number")]
    pub receipt_count_30d: i64,
    #[ts(type = "number")]
    pub store_count: i64,
    #[ts(type = "number | null")]
    pub avg_variation_pct: Option<Decimal>,
    pub cheapest_store_name: Option<String>,
    #[ts(type = "number | null")]
    pub cheapest_store_savings_pct: Option<Decimal>,
    pub biggest_drop: Option<PriceDropProduct>,
}

/// Painel público geolocalizado de preços e estabelecimentos (`GET /public/insights?city=...&state=...`).
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct PublicCityInsights {
    pub city: String,
    pub state: String,
    pub summary: CityRadarSummary,
    pub top_price_spikes: Vec<PriceSpikeProduct>,
    pub cheapest_stores: Vec<CheapestStore>,
    pub price_trend: Vec<CityPriceTrendPoint>,
    pub category_averages: Vec<CityCategoryInsight>,
}
