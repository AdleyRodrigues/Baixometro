/**
 * Ponto recente do histórico de preço de um produto específico na cidade.
 */
export type ProductPricePoint = {
  observed_at: string,
  unit_price: number,
  store_name: string,
};
