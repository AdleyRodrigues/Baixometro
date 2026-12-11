const FALLBACK_EMOJI = '🛒';
const FALLBACK_LABEL = 'Produto de supermercado';

type VisualRule = {
  /** Trecho que identifica o produto ou a marca no nome. */
  terms: string[],
  emoji: string,
  label: string,
};

/**
 * Ordem importa: marca e tipo específico vêm antes dos termos genéricos.
 * Ex.: "BAR NUTS BANANA ..." cai em amendoim (🥜), não em banana (🍌).
 */
const PRODUCT_RULES: VisualRule[] = [
  { terms: ['bar nuts', 'amendoim', 'castanha', 'pasta de amendoim', 'pacoca'], emoji: '🥜', label: 'Amendoim e castanhas' },
  { terms: ['banana'], emoji: '🍌', label: 'Banana' },
  { terms: ['arroz'], emoji: '🍚', label: 'Arroz' },
  { terms: ['feijao'], emoji: '🫘', label: 'Feijão' },
  { terms: ['cafe'], emoji: '☕', label: 'Café' },
  { terms: ['leite', 'iogurte', 'requeijao', 'queijo', 'manteiga', 'margarina'], emoji: '🥛', label: 'Leite e derivados' },
  { terms: ['pao', 'bisnaguinha', 'bolo'], emoji: '🥖', label: 'Pães e bolos' },
  { terms: ['carne', 'bife', 'picanha', 'linguica', 'salsicha', 'bacon'], emoji: '🥩', label: 'Carnes' },
  { terms: ['frango', 'ave'], emoji: '🍗', label: 'Aves' },
  { terms: ['ovo'], emoji: '🥚', label: 'Ovos' },
  { terms: ['refrigerante', 'suco', 'agua', 'energetico', 'cha'], emoji: '🥤', label: 'Bebidas' },
  { terms: ['cerveja', 'vinho', 'vodka', 'cachaca'], emoji: '🍺', label: 'Bebidas alcoólicas' },
  { terms: ['biscoito', 'bolacha', 'chocolate', 'salgadinho', 'snack', 'bala', 'doce', 'sorvete'], emoji: '🍫', label: 'Doces e snacks' },
  { terms: ['macarrao', 'massa', 'lasanha', 'nhoque'], emoji: '🍝', label: 'Massas' },
  { terms: ['oleo', 'azeite', 'vinagre'], emoji: '🫒', label: 'Óleos e temperos' },
  { terms: ['acucar', 'mel', 'adoçante', 'adocante'], emoji: '🍬', label: 'Açúcares' },
  { terms: ['sal', 'tempero', 'oregano', 'pimenta'], emoji: '🧂', label: 'Temperos' },
  { terms: ['maca', 'laranja', 'uva', 'manga', 'melancia', 'morango', 'abacaxi', 'fruta'], emoji: '🍎', label: 'Frutas' },
  { terms: ['alface', 'tomate', 'cebola', 'batata', 'cenoura', 'verdura', 'legume'], emoji: '🥬', label: 'Verduras e legumes' },
  { terms: ['detergente', 'sabao', 'amaciante', 'desinfetante', 'agua sanitaria', 'limpeza', 'multiuso'], emoji: '🧼', label: 'Limpeza' },
  { terms: ['shampoo', 'condicionador', 'sabonete', 'creme dental', 'papel higienico', 'higiene', 'desodorante', 'fralda'], emoji: '🧴', label: 'Higiene' },
  { terms: ['racao', 'petisco', 'areia para gato', 'pet'], emoji: '🐾', label: 'Produtos para pets' },
  { terms: ['congelado', 'pizza', 'nuggets'], emoji: '❄️', label: 'Congelados' },
];

const STORE_WORDS_TO_SKIP = new Set([
  'ltda',
  'me',
  'epp',
  'eireli',
  'sa',
  's',
  'a',
  'cia',
  'comercio',
  'distribuidora',
  'atacadao',
  'atacarejo',
  'rede',
  'grupo',
  'filial',
  'loja',
]);

const STORE_BADGE_CLASSES = [
  'border-emerald-500/25 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'border-sky-500/25 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'border-amber-500/25 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'border-violet-500/25 bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'border-rose-500/25 bg-rose-500/15 text-rose-700 dark:text-rose-300',
  'border-teal-500/25 bg-teal-500/15 text-teal-700 dark:text-teal-300',
];

export function normalizeForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Emoji da vitrine: marca/tipo no nome > ícone da categoria vindo da API > 🛒.
 */
export function getProductVisual(
  productName: string,
  categoryIcon?: string | null,
): { emoji: string, label: string } {
  const normalized = normalizeForMatch(productName);
  for (const rule of PRODUCT_RULES) {
    if (rule.terms.some((term) => normalized.includes(term))) {
      return { emoji: rule.emoji, label: rule.label };
    }
  }
  const category = (categoryIcon ?? '').trim();
  if (category && category !== '?') {
    return { emoji: category, label: 'Categoria do produto' };
  }
  return { emoji: FALLBACK_EMOJI, label: FALLBACK_LABEL };
}

/**
 * Iniciais para o ranking de mercados: "SUPERMERCADO GUARA LTDA" vira "SG".
 */
export function getStoreInitials(storeName: string): string {
  const words = normalizeForMatch(storeName)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 0 && !STORE_WORDS_TO_SKIP.has(word));

  if (words.length === 0) {
    return storeName.trim().slice(0, 2).toUpperCase() || '🛒';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
}

/**
 * Cor estável por mercado: o mesmo nome sempre recebe a mesma cor nos dois temas.
 */
export function getStoreBadgeClass(storeName: string): string {
  let hash = 0;
  for (let index = 0; index < storeName.length; index += 1) {
    hash = (hash * 31 + storeName.charCodeAt(index)) % 100000;
  }
  return STORE_BADGE_CLASSES[hash % STORE_BADGE_CLASSES.length];
}
