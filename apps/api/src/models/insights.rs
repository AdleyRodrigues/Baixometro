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

/// Ponto recente do histórico de preço de um produto específico na cidade.
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct ProductPricePoint {
    pub observed_at: DateTime<Utc>,
    #[ts(type = "number")]
    pub unit_price: Decimal,
    pub store_name: String,
}

/// Produto monitorado na cidade com menor preço atual, mercado líder, tendência e histórico resumido.
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct MonitoredCityProduct {
    pub product_id: Uuid,
    pub product_name: String,
    pub unit: String,
    #[ts(type = "number")]
    pub lowest_price: Decimal,
    #[ts(type = "number")]
    pub latest_price: Decimal,
    #[ts(type = "number | null")]
    pub previous_price: Option<Decimal>,
    #[ts(type = "number | null")]
    pub variation_pct: Option<Decimal>,
    pub cheapest_store_name: String,
    pub last_observed_at: DateTime<Utc>,
    #[ts(type = "number")]
    pub observation_count: i64,
    #[ts(type = "number")]
    pub store_count: i64,
    pub recent_history: Vec<ProductPricePoint>,
}

/// Produto que sofreu alta de preço em relação ao registro anterior na cidade.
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

/// Produto que sofreu queda de preço em relação ao registro anterior na cidade.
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

/// Estabelecimento ranqueado por vitórias de menor preço nos produtos monitorados da cidade.
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct CheapestStore {
    pub store_id: Uuid,
    pub store_name: String,
    #[ts(type = "number")]
    pub cheapest_product_wins: i64,
    #[ts(type = "number")]
    pub monitored_products: i64,
    #[ts(type = "number")]
    pub observation_count: i64,
    #[ts(type = "number | null")]
    pub avg_savings_pct: Option<Decimal>,
}

/// Município atendido no Radar público (`GET /public/cities`).
#[derive(Debug, Clone, Serialize, FromRow, TS)]
#[ts(export)]
pub struct PublicCity {
    pub id: Uuid,
    pub name: String,
    pub state: String,
}

/// Contagem de produtos e coletas monitoradas por categoria na cidade (sem misturar médias em R$).
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct CityCategoryCount {
    pub category_name: String,
    pub category_icon: String,
    #[ts(type = "number")]
    pub product_count: i64,
    #[ts(type = "number")]
    pub observation_count: i64,
}

/// Indicadores resumidos (KPIs) do Radar da cidade focados em produtos monitorados.
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct CityRadarSummary {
    #[ts(type = "number")]
    pub total_products: i64,
    #[ts(type = "number")]
    pub total_observations: i64,
    #[ts(type = "number")]
    pub total_stores: i64,
    #[ts(type = "number")]
    pub observation_count_30d: i64,
    #[ts(type = "number")]
    pub receipt_count_30d: i64,
    #[ts(type = "number")]
    pub store_count: i64,
    #[ts(type = "number | null")]
    pub avg_variation_pct: Option<Decimal>,
    pub cheapest_store_name: Option<String>,
    #[ts(type = "number")]
    pub cheapest_store_wins: i64,
    #[ts(type = "number | null")]
    pub cheapest_store_savings_pct: Option<Decimal>,
    pub biggest_drop: Option<PriceDropProduct>,
}

/// Painel público geolocalizado de preços por produto e ranking justo de estabelecimentos (`GET /public/insights?city=...&state=...`).
#[derive(Debug, Clone, Serialize, TS)]
#[ts(export)]
pub struct PublicCityInsights {
    pub city: String,
    pub state: String,
    pub summary: CityRadarSummary,
    pub monitored_products: Vec<MonitoredCityProduct>,
    pub top_price_spikes: Vec<PriceSpikeProduct>,
    pub top_price_drops: Vec<PriceDropProduct>,
    pub cheapest_stores: Vec<CheapestStore>,
    pub category_counts: Vec<CityCategoryCount>,
}
