import type { CheapestStore } from './CheapestStore';
import type { CityCategoryInsight } from './CityCategoryInsight';
import type { CityPriceTrendPoint } from './CityPriceTrendPoint';
import type { CityRadarSummary } from './CityRadarSummary';
import type { PriceSpikeProduct } from './PriceSpikeProduct';

/**
 * Painel público geolocalizado de preços e estabelecimentos (`GET /public/insights?city=...&state=...`).
 */
export type PublicCityInsights = {
  city: string,
  state: string,
  summary: CityRadarSummary,
  top_price_spikes: Array<PriceSpikeProduct>,
  cheapest_stores: Array<CheapestStore>,
  price_trend: Array<CityPriceTrendPoint>,
  category_averages: Array<CityCategoryInsight>,
};
