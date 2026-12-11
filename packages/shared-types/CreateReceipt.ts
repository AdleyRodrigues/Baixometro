import type { CreateReceiptItem } from './CreateReceiptItem';

export type CreateReceipt = {
  store_name: string,
  store_cnpj?: string,
  store_city?: string,
  store_state?: string,
  issued_at: string,
  access_key?: string,
  replace_existing?: boolean,
  items: Array<CreateReceiptItem>,
};
