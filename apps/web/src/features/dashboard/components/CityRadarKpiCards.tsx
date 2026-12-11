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
      ? 'text-muted-foreground'
      : variation > 0
        ? 'text-destructive'
        : variation < 0
          ? 'text-primary'
          : 'text-foreground';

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
      <Card className="border-border bg-card">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-muted-foreground">
              Produtos monitorados
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Package className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-mono text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {summary.total_products.toLocaleString('pt-BR')}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">{productsSubtitle}</p>
          </div>
        </CardContent>
      </Card>

      {/* KPI 2: Variação média real entre coletas do mesmo produto */}
      <Card className="border-border bg-card">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-muted-foreground">
              Variação nos itens
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
              <Activity className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className={`font-mono text-xl font-bold tracking-tight sm:text-2xl ${variationColor}`}>
              {variation !== null ? formatSignedPercent(variation) : '—'}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {variation !== null
                ? 'Variação média dos mesmos itens'
                : 'Desbloqueia com 2+ coletas'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* KPI 3: Mercado líder em vitórias de menor preço */}
      <Card className="border-border bg-card">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-muted-foreground">
              Líder em menor preço
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-700 dark:text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p
              className="line-clamp-2 break-words text-sm font-bold leading-snug tracking-tight text-foreground sm:text-base"
              title={summary.cheapest_store_name ?? undefined}
            >
              {summary.cheapest_store_name ?? '—'}
            </p>
            <p className="mt-0.5 text-sm text-primary">{leaderSubtitle}</p>
          </div>
        </CardContent>
      </Card>

      {/* KPI 4: Maior queda (Baixômetro) */}
      <Card className="border-primary/25 bg-card">
        <CardContent className="flex h-full flex-col justify-between gap-2 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-muted-foreground">
              Maior queda
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <TrendingDown className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-mono text-xl font-bold tracking-tight text-primary sm:text-2xl">
              {biggestDrop
                ? `-${biggestDrop.percentage_drop.toFixed(1).replace('.', ',')}%`
                : '—'}
            </p>
            <p
              className={`mt-0.5 text-sm text-muted-foreground ${biggestDrop ? 'line-clamp-1' : ''}`}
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
