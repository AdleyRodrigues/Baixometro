/**
 * Ponto da série temporal de preço médio registrado na cidade.
 */
export type CityPriceTrendPoint = {
  period: string,
  average_price: number,
  observation_count: number,
};
