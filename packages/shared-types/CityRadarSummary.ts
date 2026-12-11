import type { PriceDropProduct } from './PriceDropProduct';

/**
 * Indicadores resumidos (KPIs) do Radar da cidade focados em produtos monitorados.
 */
export type CityRadarSummary = {
  total_products: number,
  total_observations: number,
  total_stores: number,
  observation_count_30d: number,
  receipt_count_30d: number,
  store_count: number,
  avg_variation_pct: number | null,
  cheapest_store_name: string | null,
  cheapest_store_wins: number,
  cheapest_store_savings_pct: number | null,
  biggest_drop: PriceDropProduct | null,
};
