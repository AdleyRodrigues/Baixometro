import type { ProductPricePoint } from './ProductPricePoint';

/**
 * Produto monitorado na cidade com menor preço atual, mercado líder, tendência e histórico resumido.
 */
export type MonitoredCityProduct = {
  product_id: string,
  product_name: string,
  unit: string,
  lowest_price: number,
  latest_price: number,
  previous_price: number | null,
  variation_pct: number | null,
  cheapest_store_name: string,
  last_observed_at: string,
  observation_count: number,
  store_count: number,
  recent_history: Array<ProductPricePoint>,
};
