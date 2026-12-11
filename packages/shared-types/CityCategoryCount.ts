/**
 * Contagem de produtos e coletas monitoradas por categoria na cidade (sem misturar médias em R$).
 */
export type CityCategoryCount = {
  category_name: string,
  category_icon: string,
  product_count: number,
  observation_count: number,
};
