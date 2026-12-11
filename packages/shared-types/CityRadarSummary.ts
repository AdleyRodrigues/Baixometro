import type { PriceDropProduct } from './PriceDropProduct';

/**
 * Indicadores resumidos (KPIs) do Radar da cidade nos últimos 30 dias.
 */
export type CityRadarSummary = {
  observation_count_30d: number,
  receipt_count_30d: number,
  store_count: number,
  avg_variation_pct: number | null,
  cheapest_store_name: string | null,
  cheapest_store_savings_pct: number | null,
  biggest_drop: PriceDropProduct | null,
};
