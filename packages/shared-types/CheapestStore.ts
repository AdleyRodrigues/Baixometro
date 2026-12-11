/**
 * Estabelecimento ranqueado por vitórias de menor preço nos produtos monitorados da cidade.
 */
export type CheapestStore = {
  store_id: string,
  store_name: string,
  cheapest_product_wins: number,
  monitored_products: number,
  observation_count: number,
  avg_savings_pct: number | null,
};
