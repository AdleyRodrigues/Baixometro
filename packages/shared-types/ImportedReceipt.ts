import type { ImportedItem } from './ImportedItem';

export type ImportedReceipt = {
  store_name: string,
  store_cnpj: string | null,
  store_city: string | null,
  store_state: string | null,
  issued_at: string,
  access_key: string,
  items: Array<ImportedItem>,
};
