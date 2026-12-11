import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  ShoppingBasket,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { MonitoredCityProduct } from '@baixometro/shared-types';
import { Badge } from '../../../components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';
import { formatCurrency, formatDate } from '../../../format';

export function formatDisplayUnit(rawUnit: string): string {
  const cleaned = rawUnit.trim().toUpperCase().replace(/\d+$/, '');
  if (cleaned === 'KG') return 'kg';
  if (cleaned === 'G' || cleaned === 'GR') return 'g';
  if (cleaned === 'L' || cleaned === 'LT') return 'L';
  if (cleaned === 'ML') return 'ml';
  if (cleaned === 'CX') return 'cx';
  if (cleaned === 'PCT') return 'pct';
  return 'un';
}

type CityRadarProductsSectionProps = {
  city: string,
  state: string,
  products: MonitoredCityProduct[],
  filterQuery: string,
};

export function CityRadarProductsSection({
  city,
  state,
  products,
  filterQuery,
}: CityRadarProductsSectionProps) {
  return (
    <Card className="border-emerald-500/20 bg-[#121215]">
      <CardHeader className="border-b border-[#27272a]/60 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <ShoppingBasket className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-sm font-semibold leading-snug text-zinc-100 sm:text-base">
                Preços Atuais em {city}
              </CardTitle>
              <CardDescription className="text-xs text-zinc-400">
                Menor preço encontrado por produto em {city}, {state} · toque para abrir o histórico
              </CardDescription>
            </div>
          </div>

          <Badge
            variant="outline"
            className="shrink-0 whitespace-nowrap border-emerald-500/30 px-2.5 py-1 text-xs font-semibold text-emerald-400"
          >
            {products.length} {products.length === 1 ? 'produto' : 'produtos'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {products.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-400">
            {filterQuery
              ? `Nenhum produto encontrado para "${filterQuery}".`
              : `Nenhum produto monitorado em ${city} ainda.`}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {products.map((item) => {
              const unitLabel = formatDisplayUnit(item.unit);
              const variation = item.variation_pct;

              return (
                <Link
                  key={item.product_id}
                  to={`/products/${item.product_id}`}
                  className="group flex min-h-[44px] flex-col justify-between gap-2.5 rounded-xl border border-[#27272a] bg-[#09090b]/80 p-3.5 transition-colors hover:border-emerald-500/45 hover:bg-[#09090b]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="line-clamp-2 break-words text-sm font-semibold leading-snug text-zinc-100 group-hover:text-emerald-300">
                        {item.product_name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                        <span className="inline-flex items-center gap-1 text-zinc-300">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                          <span className="break-words">{item.cheapest_store_name}</span>
                        </span>
                        <span className="hidden sm:inline text-zinc-600" aria-hidden="true">
                          •
                        </span>
                        <span className="inline-flex items-center gap-1 text-zinc-400">
                          <Calendar className="h-3.5 w-3.5 shrink-0" />
                          <span className="whitespace-nowrap">
                            {formatDate(item.last_observed_at)}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="whitespace-nowrap text-base font-bold text-emerald-400">
                        {formatCurrency(item.lowest_price)}
                        <span className="ml-1 text-xs font-normal text-zinc-400">
                          / {unitLabel}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-end gap-1">
                        {variation === null ? (
                          <span className="inline-flex whitespace-nowrap rounded-md border border-zinc-700/80 bg-zinc-800/80 px-1.5 py-0.5 text-xs font-medium text-zinc-300">
                            Preço base
                          </span>
                        ) : variation < 0 ? (
                          <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-xs font-semibold text-emerald-400">
                            <TrendingDown className="h-3 w-3" />
                            {variation.toFixed(1).replace('.', ',')}% caiu
                          </span>
                        ) : variation > 0 ? (
                          <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-md bg-red-500/15 px-1.5 py-0.5 text-xs font-semibold text-red-400">
                            <TrendingUp className="h-3 w-3" />
                            +{variation.toFixed(1).replace('.', ',')}% subiu
                          </span>
                        ) : (
                          <span className="inline-flex whitespace-nowrap rounded-md bg-zinc-800 px-1.5 py-0.5 text-xs font-medium text-zinc-300">
                            Estável
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#27272a]/60 pt-2 text-xs text-zinc-400">
                    <span>
                      {item.observation_count}{' '}
                      {item.observation_count === 1 ? 'coleta' : 'coletas'}
                      {item.store_count > 1 ? ` em ${item.store_count} mercados` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                      <span>Ver histórico</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
