import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { ArrowUpRight, BarChart2, TrendingDown } from 'lucide-react';
import type {
  CheapestStore,
  CityCategoryCount,
  MonitoredCityProduct,
} from '@baixometro/shared-types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';
import { Select } from '../../../components/ui/select';
import { formatCurrency, formatDate } from '../../../format';
import { formatDisplayUnit } from './CityRadarProductsSection';

function truncateAxisLabel(label: string, max = 16): string {
  const trimmed = label.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

type ProductChartTooltipProps = {
  active?: boolean,
  payload?: Array<{
    payload?: {
      fullDate: string,
      storeName: string,
      unitPrice: number,
      unitLabel: string,
    },
  }>,
};

function ProductChartTooltip({ active, payload }: ProductChartTooltipProps) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="max-w-[260px] rounded-lg border border-border bg-card p-2.5 text-xs shadow-xl">
      <div className="font-semibold text-foreground">{item.storeName}</div>
      <div className="mt-0.5 text-muted-foreground">{item.fullDate}</div>
      <div className="mt-1 font-mono font-semibold text-primary">
        {formatCurrency(item.unitPrice)} / {item.unitLabel}
      </div>
    </div>
  );
}

type StoreComparisonTooltipProps = {
  active?: boolean,
  mode: 'stores' | 'categories',
  payload?: Array<{
    payload?: {
      fullName: string,
      value: number,
      subtitle: string,
    },
  }>,
};

function StoreComparisonTooltip({ active, mode, payload }: StoreComparisonTooltipProps) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="max-w-[280px] rounded-lg border border-border bg-card p-2.5 text-xs shadow-xl">
      <div className="break-words font-semibold text-foreground">{item.fullName}</div>
      <div className="mt-1 font-medium text-primary">
        {mode === 'stores'
          ? `Mais barato em ${item.value} ${item.value === 1 ? 'produto monitorado' : 'produtos monitorados'}`
          : `${item.value} ${item.value === 1 ? 'produto monitorado' : 'produtos monitorados'}`}
      </div>
      {item.subtitle && <div className="mt-0.5 text-muted-foreground">{item.subtitle}</div>}
    </div>
  );
}

type CityRadarChartsSectionProps = {
  city: string,
  monitoredProducts: MonitoredCityProduct[],
  cheapestStores: CheapestStore[],
  categoryCounts: CityCategoryCount[],
};

export function CityRadarChartsSection({
  city,
  monitoredProducts,
  cheapestStores,
  categoryCounts,
}: CityRadarChartsSectionProps) {
  const [selectedProductId, setSelectedProductId] = useState<string>(
    monitoredProducts[0]?.product_id ?? '',
  );

  useEffect(() => {
    if (monitoredProducts.length === 0) {
      setSelectedProductId('');
      return;
    }
    const stillPresent = monitoredProducts.some((p) => p.product_id === selectedProductId);
    if (!stillPresent) {
      setSelectedProductId(monitoredProducts[0].product_id);
    }
  }, [monitoredProducts, selectedProductId]);

  const selectedProduct = useMemo(
    () =>
      monitoredProducts.find((p) => p.product_id === selectedProductId) ??
      monitoredProducts[0] ??
      null,
    [monitoredProducts, selectedProductId],
  );

  const hasStores = cheapestStores.length > 0;
  const hasCategories = categoryCounts.length > 0;
  const [comparisonMode, setComparisonMode] = useState<'stores' | 'categories'>(
    hasStores ? 'stores' : 'categories',
  );

  const activeMode =
    comparisonMode === 'stores' && !hasStores && hasCategories
      ? 'categories'
      : comparisonMode === 'categories' && !hasCategories && hasStores
        ? 'stores'
        : comparisonMode;

  const productChartData = useMemo(() => {
    if (!selectedProduct) return [];
    const unitLabel = formatDisplayUnit(selectedProduct.unit);
    return selectedProduct.recent_history.map((point) => ({
      dateLabel: formatShortDate(point.observed_at),
      fullDate: formatDate(point.observed_at),
      storeName: point.store_name,
      unitPrice: Number(point.unit_price),
      unitLabel,
    }));
  }, [selectedProduct]);

  const comparisonData = useMemo(() => {
    if (activeMode === 'stores') {
      return cheapestStores.map((store) => {
        const savingsText =
          store.avg_savings_pct !== null && store.avg_savings_pct > 0
            ? `-${store.avg_savings_pct.toFixed(1).replace('.', ',')}% em itens comparados`
            : `${store.monitored_products} ${store.monitored_products === 1 ? 'item monitorado' : 'itens monitorados'}`;
        return {
          name: truncateAxisLabel(store.store_name, 16),
          fullName: store.store_name,
          value: store.cheapest_product_wins,
          subtitle: savingsText,
        };
      });
    }
    return categoryCounts.map((cat) => ({
      name: truncateAxisLabel(`${cat.category_icon} ${cat.category_name}`, 16),
      fullName: `${cat.category_icon} ${cat.category_name}`,
      value: cat.product_count,
      subtitle: `${cat.observation_count} ${cat.observation_count === 1 ? 'coleta registrada' : 'coletas registradas'}`,
    }));
  }, [activeMode, cheapestStores, categoryCounts]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Gráfico 1: Histórico Real em R$ de um Produto Selecionado */}
      <Card className="border-border bg-card">
        <CardHeader className="space-y-3 pb-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <TrendingDown className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base font-semibold text-foreground">
                  Histórico de Preço por Produto
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  Preço real em R$ de um único item em {city}
                </CardDescription>
              </div>
            </div>

            {selectedProduct && (
              <Link
                to={`/products/${selectedProduct.product_id}`}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary transition-colors hover:bg-primary/90/10 hover:text-primary"
              >
                <span>Ver histórico completo</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {monitoredProducts.length > 0 && (
            <div className="w-full">
              <label htmlFor="radar-product-select" className="sr-only">
                Selecionar produto para o gráfico
              </label>
              <Select
                id="radar-product-select"
                name="radar-product-select"
                wrapperClassName="w-full"
                className="bg-background text-left"
                value={selectedProduct?.product_id ?? ''}
                onChange={(e) => setSelectedProductId(e.target.value)}
              >
                {monitoredProducts.map((product) => (
                  <option key={product.product_id} value={product.product_id}>
                    {product.product_name} ({formatCurrency(product.lowest_price)} /{' '}
                    {formatDisplayUnit(product.unit)})
                  </option>
                ))}
              </Select>
            </div>
          )}
        </CardHeader>

        <CardContent className="pt-2">
          {!selectedProduct || productChartData.length === 0 ? (
            <div className="flex h-[200px] items-center justify-center text-center text-xs text-muted-foreground">
              Selecione ou cadastre um produto para visualizar seu histórico de preço.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="h-[190px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={productChartData}
                    margin={{ top: 10, right: 14, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="radarProductGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="rgb(var(--chart-1))" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="rgb(var(--chart-1))" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--chart-grid))" vertical={false} />
                    <XAxis
                      dataKey="dateLabel"
                      stroke="rgb(var(--chart-axis))"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="rgb(var(--chart-axis))"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value: number) => `R$${value}`}
                    />
                    <Tooltip content={<ProductChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="unitPrice"
                      stroke="rgb(var(--chart-1))"
                      strokeWidth={2.25}
                      dot={{ r: 5, fill: 'rgb(var(--chart-1))', stroke: 'rgb(var(--chart-dot-stroke))', strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: 'rgb(var(--chart-1))', stroke: 'rgb(var(--chart-dot-stroke))', strokeWidth: 2 }}
                      fillOpacity={1}
                      fill="url(#radarProductGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {productChartData.length === 1 && (
                <p className="text-sm text-muted-foreground">
                  1 coleta registrada ({formatCurrency(productChartData[0].unitPrice)} em{' '}
                  <span className="font-medium text-foreground">{productChartData[0].storeName}</span> em{' '}
                  {productChartData[0].fullDate}). Novos cupons deste item mostram a curva de variação.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Gráfico 2: Vitórias de Menor Preço (Mercados) ou Produtos por Categoria */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <BarChart2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base font-semibold text-foreground">
                  {activeMode === 'stores'
                    ? 'Vitórias de Menor Preço'
                    : 'Produtos por Categoria'}
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  {activeMode === 'stores'
                    ? `Em quantos produtos cada mercado lidera em ${city}`
                    : `Distribuição de itens monitorados em ${city}`}
                </CardDescription>
              </div>
            </div>

            {hasStores && hasCategories && (
              <div
                className="inline-flex rounded-lg border border-border bg-background p-0.5"
                role="tablist"
                aria-label="Modo do gráfico comparativo"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'stores'}
                  onClick={() => setComparisonMode('stores')}
                  className={`min-h-[44px] rounded-md px-3 text-xs font-medium transition-colors ${
                    activeMode === 'stores'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Mercados
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'categories'}
                  onClick={() => setComparisonMode('categories')}
                  className={`min-h-[44px] rounded-md px-3 text-xs font-medium transition-colors ${
                    activeMode === 'categories'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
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
            <div className="flex h-[200px] items-center justify-center text-center text-xs text-muted-foreground">
              Ainda não há mercados ou categorias suficientes para comparar.
            </div>
          ) : (
            <div className="h-[210px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonData}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--chart-grid))" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    stroke="rgb(var(--chart-axis))"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={116}
                    stroke="rgb(var(--chart-axis))"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--chart-cursor)' }}
                    content={<StoreComparisonTooltip mode={activeMode} />}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={26}>
                    {comparisonData.map((entry, idx) => (
                      <Cell
                        key={entry.fullName}
                        fill={idx === 0 ? 'rgb(var(--chart-1))' : 'rgb(var(--chart-muted))'}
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
