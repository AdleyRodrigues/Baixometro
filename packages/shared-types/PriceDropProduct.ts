/**
 * Produto que sofreu maior queda de preço em relação à média dos últimos 30 dias na cidade.
 */
export type PriceDropProduct = {
  product_id: string,
  product_name: string,
  current_price: number,
  average_30d_price: number,
  percentage_drop: number,
  store_name: string,
  observed_at: string,
};
