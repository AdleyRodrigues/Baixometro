import { cn } from '../lib/utils';
import {
  getProductVisual,
  getStoreBadgeClass,
  getStoreInitials,
} from '../lib/product-visuals';

type TileSize = 'sm' | 'md';

const TILE_SIZE_CLASSES: Record<TileSize, string> = {
  sm: 'h-8 w-8 text-lg',
  md: 'h-10 w-10 text-xl',
};

export type ProductEmojiTileProps = {
  productName: string,
  categoryIcon?: string | null,
  size?: TileSize,
  className?: string,
};

/**
 * Tile decorativo com emoji do produto (32px no celular, 40px a partir de sm).
 * O nome do produto continua sendo a informação principal.
 */
export function ProductEmojiTile({
  productName,
  categoryIcon,
  size = 'sm',
  className,
}: ProductEmojiTileProps) {
  const visual = getProductVisual(productName, categoryIcon);

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl border border-border bg-secondary leading-none',
        TILE_SIZE_CLASSES[size],
        className,
      )}
    >
      <span aria-hidden="true">{visual.emoji}</span>
      <span className="sr-only">{visual.label}</span>
    </span>
  );
}

export type StoreInitialsTileProps = {
  storeName: string,
  size?: TileSize,
  className?: string,
};

/**
 * Iniciais do mercado com cor determinística, no lugar de logo de marca.
 */
export function StoreInitialsTile({
  storeName,
  size = 'sm',
  className,
}: StoreInitialsTileProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl border font-bold uppercase',
        TILE_SIZE_CLASSES[size],
        size === 'sm' ? 'text-xs' : 'text-sm',
        getStoreBadgeClass(storeName),
        className,
      )}
    >
      {getStoreInitials(storeName)}
    </span>
  );
}
