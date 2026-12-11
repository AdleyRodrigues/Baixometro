import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart2, TrendingDown } from 'lucide-react';
import type {
  CheapestStore,
  CityCategoryInsight,
  CityPriceTrendPoint,
} from '@baixometro/shared-types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';
import { CustomChartTooltip } from './CustomChartTooltip';

const PT_MONTHS_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatPeriodLabel(period: string): string {
  const parts = period.split('-');
  if (parts.length === 2) {
    const yearShort = parts[0].slice(-2);
    const monthIndex = Number(parts[1]) - 1;
    const monthLabel = PT_MONTHS_SHORT[monthIndex] ?? parts[1];
    return `${monthLabel}/${yearShort}`;
  }
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return period;
}

function truncateAxisLabel(label: string, max = 16): string {
  const trimmed = label.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

type CityRadarChartsSectionProps = {
  city: string,
  priceTrend: CityPriceTrendPoint[],
  cheapestStores: CheapestStore[],
  categoryAverages: CityCategoryInsight[],
};

export function CityRadarChartsSection({
  city,
  priceTrend,
  cheapestStores,
  categoryAverages,
}: CityRadarChartsSectionProps) {
  const hasStores = cheapestStores.length > 0;
  const hasCategories = categoryAverages.length > 0;
  const [comparisonMode, setComparisonMode] = useState<'stores' | 'categories'>(
    hasStores ? 'stores' : 'categories',
  );

  const activeMode =
    comparisonMode === 'stores' && !hasStores && hasCategories
      ? 'categories'
      : comparisonMode === 'categories' && !hasCategories && hasStores
        ? 'stores'
        : comparisonMode;

  const trendChartData = useMemo(
    () =>
      priceTrend.map((point) => ({
        label: formatPeriodLabel(point.period),
        averagePrice: Number(point.average_price),
        count: point.observation_count,
      })),
    [priceTrend],
  );

  const comparisonData = useMemo(() => {
    if (activeMode === 'stores') {
      return cheapestStores.map((store) => ({
        name: truncateAxisLabel(store.store_name, 16),
        fullName: store.store_name,
        averagePrice: Number(store.average_price),
      }));
    }
    return categoryAverages.map((cat) => ({
      name: truncateAxisLabel(`${cat.category_icon} ${cat.category_name}`, 16),
      fullName: `${cat.category_icon} ${cat.category_name}`,
      averagePrice: Number(cat.average_price),
    }));
  }, [activeMode, cheapestStores, categoryAverages]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Gráfico 1: Evolução dos Preços */}
      <Card className="border-[#27272a] bg-[#121215]">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <TrendingDown className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <CardTitle className="text-sm font-semibold text-zinc-100">
                Evolução dos Preços em {city}
              </CardTitle>
              <CardDescription className="text-xs text-zinc-400">
                Preço médio dos itens monitorados pela comunidade
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-2">
          {trendChartData.length === 0 ? (
            <div className="flex h-[200px] items-center justify-center text-center text-xs text-zinc-400">
              Envie notas em datas diferentes para acompanhar a curva de preços.
            </div>
          ) : (
            <div className="h-[200px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendChartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="radarTrendGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#a1a1aa"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#a1a1aa"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: number) => `R$${value}`}
                  />
                  <Tooltip content={<CustomChartTooltip metricLabel="Preço médio" />} />
                  <Area
                    type="monotone"
                    dataKey="averagePrice"
                    stroke="#10b981"
                    strokeWidth={2.25}
                    fillOpacity={1}
                    fill="url(#radarTrendGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Gráfico 2: Comparativo de Mercados ou Categorias (Barras Horizontais) */}
      <Card className="border-[#27272a] bg-[#121215]">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <BarChart2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-sm font-semibold text-zinc-100">
                  {activeMode === 'stores'
                    ? 'Comparativo de Mercados'
                    : 'Preço Médio por Categoria'}
                </CardTitle>
                <CardDescription className="text-xs text-zinc-400">
                  {activeMode === 'stores'
                    ? `Menor preço médio registrado em ${city}`
                    : `Categorias mais registradas em ${city}`}
                </CardDescription>
              </div>
            </div>

            {hasStores && hasCategories && (
              <div
                className="inline-flex rounded-lg border border-[#27272a] bg-[#09090b] p-0.5"
                role="tablist"
                aria-label="Modo do gráfico comparativo"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'stores'}
                  onClick={() => setComparisonMode('stores')}
                  className={`min-h-[36px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                    activeMode === 'stores'
                      ? 'bg-[#10b981] text-[#052e16]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Mercados
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'categories'}
                  onClick={() => setComparisonMode('categories')}
                  className={`min-h-[36px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                    activeMode === 'categories'
                      ? 'bg-[#10b981] text-[#052e16]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Categorias
                </button>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="pt-2">
          {comparisonData.length === 0 ? (
            <div className="flex h-[200px] items-center justify-center text-center text-xs text-zinc-400">
              Ainda não há mercados ou categorias suficientes para comparar.
            </div>
          ) : (
            <div className="h-[200px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="#a1a1aa"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: number) => `R$${value}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={112}
                    stroke="#d4d4d8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                    content={<CustomChartTooltip metricLabel="Preço médio" />}
                  />
                  <Bar dataKey="averagePrice" radius={[0, 6, 6, 0]} maxBarSize={26}>
                    {comparisonData.map((entry, idx) => (
                      <Cell
                        key={entry.fullName}
                        fill={idx === 0 ? '#10b981' : '#3f3f46'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
