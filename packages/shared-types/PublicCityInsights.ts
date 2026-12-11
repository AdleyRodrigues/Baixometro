import type { CheapestStore } from './CheapestStore';
import type { CityCategoryCount } from './CityCategoryCount';
import type { CityRadarSummary } from './CityRadarSummary';
import type { MonitoredCityProduct } from './MonitoredCityProduct';
import type { PriceDropProduct } from './PriceDropProduct';
import type { PriceSpikeProduct } from './PriceSpikeProduct';

/**
 * Painel público geolocalizado de preços por produto e ranking justo de estabelecimentos (`GET /public/insights?city=...&state=...`).
 */
export type PublicCityInsights = {
  city: string,
  state: string,
  summary: CityRadarSummary,
  monitored_products: Array<MonitoredCityProduct>,
  top_price_spikes: Array<PriceSpikeProduct>,
  top_price_drops: Array<PriceDropProduct>,
  cheapest_stores: Array<CheapestStore>,
  category_counts: Array<CityCategoryCount>,
};
