import { Activity, Package, TrendingDown, Trophy } from 'lucide-react';
import type { CityRadarSummary } from '@baixometro/shared-types';
import { Card, CardContent } from '../../../components/ui/card';
import { formatCurrency } from '../../../format';

type CityRadarKpiCardsProps = {
  city: string,
  summary: CityRadarSummary,
};

function formatSignedPercent(value: number): string {
  const formatted = Math.abs(value).toFixed(1).replace('.', ',');
  if (value > 0) return `+${formatted}%`;
  if (value < 0) return `-${formatted}%`;
  return '0,0%';
}

export function CityRadarKpiCards({ city, summary }: CityRadarKpiCardsProps) {
  const variation = summary.avg_variation_pct;
  const variationColor =
    variation === null
      ? 'text-zinc-300'
      : variation > 0
        ? 'text-red-400'
        : variation < 0
          ? 'text-emerald-400'
          : 'text-zinc-200';

  const biggestDrop = summary.biggest_drop;

  const productsSubtitle =
    summary.observation_count_30d > 0
      ? `${summary.observation_count_30d} ${summary.observation_count_30d === 1 ? 'preço' : 'preços'} nos últimos 30 dias`
      : summary.total_observations > 0
        ? 'Sem novas coletas nos últimos 30 dias'
        : `Sem notas em ${city} ainda`;

  const leaderSubtitle =
    summary.cheapest_store_savings_pct !== null && summary.cheapest_store_savings_pct > 0
      ? `Líder em ${summary.cheapest_store_wins} ${summary.cheapest_store_wins === 1 ? 'item' : 'itens'} · -${summary.cheapest_store_savings_pct.toFixed(1).replace('.', ',')}%`
      : summary.cheapest_store_wins > 0
        ? `Mais barato em ${summary.cheapest_store_wins} ${summary.cheapest_store_wins === 1 ? 'produto' : 'produtos'}`
        : 'Aguardando 1ª nota';

  return (
    <div
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      aria-label={`Indicadores de preços em ${city}`}
    >
      {/* KPI 1: Produtos monitorados em Fortaleza + recorte 30d coerente */}
      <Card className="border-[#27272a] bg-[#121215]">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">
              Produtos monitorados
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Package className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-mono text-xl font-bold tracking-tight text-zinc-50 sm:text-2xl">
              {summary.total_products.toLocaleString('pt-BR')}
            </p>
            <p className="mt-0.5 text-xs text-zinc-400">{productsSubtitle}</p>
          </div>
        </CardContent>
      </Card>

      {/* KPI 2: Variação média real entre coletas do mesmo produto */}
      <Card className="border-[#27272a] bg-[#121215]">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">
              Variação nos itens
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-300">
              <Activity className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className={`font-mono text-xl font-bold tracking-tight sm:text-2xl ${variationColor}`}>
              {variation !== null ? formatSignedPercent(variation) : '—'}
            </p>
            <p className="mt-0.5 text-xs text-zinc-400">
              {variation !== null
                ? 'Variação média dos mesmos itens'
                : 'Desbloqueia com 2+ coletas'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* KPI 3: Mercado líder em vitórias de menor preço */}
      <Card className="border-[#27272a] bg-[#121215]">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">
              Líder em menor preço
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p
              className="line-clamp-1 text-base font-bold tracking-tight text-zinc-50 sm:text-lg"
              title={summary.cheapest_store_name ?? undefined}
            >
              {summary.cheapest_store_name ?? '—'}
            </p>
            <p className="mt-0.5 text-xs text-emerald-400">{leaderSubtitle}</p>
          </div>
        </CardContent>
      </Card>

      {/* KPI 4: Maior queda (Baixômetro) */}
      <Card className="border-emerald-500/25 bg-[#121215]">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">
              Maior queda
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <TrendingDown className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-mono text-xl font-bold tracking-tight text-emerald-400 sm:text-2xl">
              {biggestDrop
                ? `-${biggestDrop.percentage_drop.toFixed(1).replace('.', ',')}%`
                : '—'}
            </p>
            <p
              className="mt-0.5 line-clamp-1 text-xs text-zinc-400"
              title={biggestDrop?.product_name}
            >
              {biggestDrop
                ? `${biggestDrop.product_name} · ${formatCurrency(biggestDrop.current_price)}`
                : 'Aguardando quedas de preço'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
