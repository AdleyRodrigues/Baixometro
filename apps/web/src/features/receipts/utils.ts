import type { ImportedItem, Product } from '@baixometro/shared-types';
import type { DraftItem } from './types';

export function todayLocalISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isoToLocalDate(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return todayLocalISO();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Confere a data digitada no formato do campo (aaaa-mm-dd) antes de virar
 * data de verdade. Sem isso, uma data impossível gera "Invalid time value"
 * na tela em vez de uma frase que a pessoa entende.
 */
export function isValidDateInput(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  );
}

/** Converte a data do campo em data/hora do meio-dia local, ou null se inválida. */
export function issuedDateToIso(value: string): string | null {
  if (!isValidDateInput(value)) return null;
  return new Date(`${value.trim()}T12:00:00`).toISOString();
}

export function createEmptyDraftItem(key = 1): DraftItem {
  return {
    key,
    description: '',
    quantity: '1',
    unit: 'UN',
    unit_price: '',
    category_id: '',
    product_id: '',
  };
}

export function mapPreviewToDraftItems(
  items: ImportedItem[],
  productCatalog: Product[],
): DraftItem[] {
  return items.map((item, index) => {
    const matchedProduct = productCatalog.find(
      (p) =>
        (item.gtin && p.gtin === item.gtin) ||
        p.name.toLowerCase() === item.description.trim().toLowerCase(),
    );
    return {
      key: index + 1,
      description: item.description,
      quantity: String(item.quantity),
      unit: item.unit || 'UN',
      unit_price: String(item.unit_price),
      category_id: '',
      product_id: matchedProduct?.id ?? '',
      gtin: item.gtin ?? undefined,
    };
  });
}

export function parseReceiptFormItems(items: DraftItem[]) {
  return items.map((item, idx) => {
    const description = item.description.trim();
    if (!description) {
      throw new Error(`Informe a descrição do item #${idx + 1}.`);
    }
    const quantity = Number.parseFloat(item.quantity.replace(',', '.'));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`Quantidade inválida para "${description}".`);
    }
    const unit_price = Number.parseFloat(item.unit_price.replace(',', '.'));
    if (!Number.isFinite(unit_price) || unit_price < 0) {
      throw new Error(`Preço unitário inválido para "${description}".`);
    }

    return {
      description,
      quantity,
      unit: item.unit.trim().toUpperCase() || 'UN',
      unit_price,
      category_id: item.category_id || undefined,
      product_id: item.product_id || undefined,
      gtin: item.gtin || undefined,
    };
  });
}
