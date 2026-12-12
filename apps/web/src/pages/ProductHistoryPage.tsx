import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  LogIn,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ProductPriceHistory } from '@baixometro/shared-types';
import { api } from '../api';
import { Badge } from '../components/ui/badge';
import { Button, buttonVariants } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { ProductEmojiTile } from '../components/ProductVisual';
import { AuthRequiredCard } from '../components/AuthRequiredCard';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, isAuthRequiredError } from '../lib/errorMessages';
import { formatCurrency, formatDate } from '../format';
import { cn } from '../lib/utils';

const STORE_COLORS = [
  'rgb(var(--chart-1))',
  'rgb(var(--chart-2))',
  'rgb(var(--chart-3))',
  'rgb(var(--chart-4))',
  'rgb(var(--chart-5))',
  'rgb(var(--chart-1))',
];

interface ChartRow {
  dateLabel: string;
  observed_at: string;
  [storeName: string]: string | number | undefined;
}

export default function ProductHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated, token, openAuthModal } = useAuth();
  const [data, setData] = useState<ProductPriceHistory | null>(null);
  // Começa sempre pelo Preço Unitário por padrão (mais fácil de entender)
  const [metric, setMetric] = useState<'unit' | 'kg_l'>('unit');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAuthRequired(false);
    api
      .getProductHistory(id)
      .then((history) => {
        if (!cancelled) setData(history);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isAuthRequiredError(err)) {
          setData(null);
          setAuthRequired(true);
          return;
        }
        setError(getErrorMessage(err).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Entrar pelo card desta tela precisa buscar o histórico sem exigir F5.
  }, [id, isAuthenticated, token]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4" aria-label="Carregando histórico de preços">
        <Skeleton className="h-[64px] w-full" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Skeleton className="h-[104px] w-full" />
          <Skeleton className="h-[104px] w-full" />
          <Skeleton className="h-[104px] w-full" />
        </div>
        <Skeleton className="h-[290px] w-full" />
      </div>
    );
  }

  if (authRequired) {
    return (
      <AuthRequiredCard
        title="Entre para ver o histórico deste produto"
        description="O histórico de preços fica salvo na sua conta. Entre ou crie uma conta gratuita para acompanhar a evolução deste item."
        backLabel="Voltar ao Início"
      />
    );
  }

  if (error || !data) {
    return (
      <Card className="p-5 space-y-4">
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-destructive">
          {error ?? 'Produto não encontrado'}
        </div>
        <Link to="/" className={cn(buttonVariants({ variant: 'secondary' }))}>
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar ao Início</span>
        </Link>
      </Card>
    );
  }

  const { product, observations } = data;
  const stores = Array.from(new Set(observations.map((o) => o.store_name)));

  const getMetricPrice = (obs: (typeof observations)[number]) =>
    metric === 'unit' ? obs.unit_price : (obs.unit_price_per_kg_l ?? obs.unit_price);

  const chartData: ChartRow[] = observations.map((obs) => ({
    dateLabel: formatDate(obs.observed_at),
    observed_at: obs.observed_at,
    [obs.store_name]: getMetricPrice(obs),
  }));

  const prices = observations.map(getMetricPrice);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
  const lastPrice = prices.length > 0 ? prices[prices.length - 1] : 0;
  const prevPrice = prices.length > 1 ? prices[prices.length - 2] : lastPrice;

  const minObs =
    observations.length > 0
      ? observations.reduce((best, cur) =>
          getMetricPrice(cur) < getMetricPrice(best) ? cur : best,
        )
      : null;
  const lastObs = observations.length > 0 ? observations[observations.length - 1] : null;

  const diffPct =
    prices.length > 1 && prevPrice > 0
      ? Math.round(((lastPrice - prevPrice) / prevPrice) * 1000) / 10
      : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 py-2 text-sm font-medium text-primary transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar ao Radar de Preços</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <ProductEmojiTile productName={product.name} size="md" />
            <h1 className="min-w-0 break-words text-xl font-bold tracking-tight text-foreground">
              {product.name}
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {product.gtin ? `Código de barras: ${product.gtin}` : 'Produto sem código de barras'}
          </p>
        </div>

        {/* Seletor de métrica: Preço Unitário SEMPRE em primeiro lugar */}
        <div className="inline-flex items-center rounded-xl border border-border bg-card p-1">
          <Button
            type="button"
            variant={metric === 'unit' ? 'default' : 'ghost'}
            className="h-11 min-h-[44px] px-3.5 text-xs"
            onClick={() => setMetric('unit')}
          >
            Preço Unitário
          </Button>
          <Button
            type="button"
            variant={metric === 'kg_l' ? 'default' : 'ghost'}
            className="h-11 min-h-[44px] px-3.5 text-xs"
            onClick={() => setMetric('kg_l')}
          >
            R$/kg ou L
          </Button>
        </div>
      </div>

      {/* Aviso para visitante: história pública, sem dados pessoais */}
      {!isAuthenticated && (
        <div className="flex flex-col gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Você está vendo os preços compartilhados pela comunidade. Entre para ver o histórico
            completo da sua conta.
          </p>
          <Button
            type="button"
            className="min-h-[44px] shrink-0 gap-2"
            onClick={() => openAuthModal({ defaultTab: 'login' })}
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Entrar</span>
          </Button>
        </div>
      )}

      {/* KPIs de Preço do Produto */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4 border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span className="uppercase tracking-wider">
              Menor Preço ({metric === 'unit' ? 'Unit.' : 'kg/L'})
            </span>
            <Award className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-primary">
            {formatCurrency(minPrice)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {minObs ? `Onde: ${minObs.store_name}` : 'Sem registros ainda'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span className="uppercase tracking-wider">
              Último Preço ({metric === 'unit' ? 'Unit.' : 'kg/L'})
            </span>
            <Store className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {formatCurrency(lastPrice)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {lastObs
              ? `${lastObs.store_name} • Máx: ${formatCurrency(maxPrice)}`
              : 'Sem compras registradas'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span className="uppercase tracking-wider">Tendência de Preço</span>
            {diffPct < 0 ? (
              <TrendingDown className="h-4 w-4 text-primary" />
            ) : diffPct > 0 ? (
              <TrendingUp className="h-4 w-4 text-destructive" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-primary" />
            )}
          </div>
          <div
            className={cn(
              'mt-2 text-2xl font-bold tracking-tight',
              diffPct < 0
                ? 'text-primary'
                : diffPct > 0
                  ? 'text-destructive'
                  : 'text-foreground',
            )}
          >
            {prices.length <= 1
              ? 'Preço Base'
              : diffPct < 0
                ? `Baixou ${Math.abs(diffPct)}%`
                : diffPct > 0
                  ? `Subiu +${diffPct}%`
                  : 'Estável (0%)'}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {prices.length <= 1
              ? `${observations.length} compra registrada`
              : `Anterior: ${formatCurrency(prevPrice)} → Atual: ${formatCurrency(lastPrice)}`}
          </div>
        </Card>
      </div>

      {/* Gráfico de Evolução */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div className="space-y-1">
            <CardTitle>
              Evolução de Preço ({metric === 'unit' ? 'Preço Unitário' : 'R$/kg ou L'})
            </CardTitle>
            <CardDescription>
              Comparativo por supermercado ao longo das compras
            </CardDescription>
          </div>
          <Badge variant="default" className="whitespace-nowrap shrink-0">
            {metric === 'unit' ? 'Visão Unitária' : 'Por Quilo/Litro'}
          </Badge>
        </CardHeader>

        <CardContent>
          {observations.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              {isAuthenticated
                ? 'Nenhuma observação de preço registrada para este produto.'
                : 'Ainda não há preços públicos deste produto. Entre para ver o histórico da sua conta.'}
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--chart-grid))" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    stroke="rgb(var(--chart-axis))"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    fontFamily="Inter, sans-serif"
                  />
                  <YAxis
                    stroke="rgb(var(--chart-axis))"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    fontFamily="Inter, sans-serif"
                    tickFormatter={(value: number) => `R$${value}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgb(var(--card))',
                      border: '1px solid rgb(var(--border))',
                      borderRadius: '0.75rem',
                      color: 'rgb(var(--foreground))',
                      fontSize: '0.75rem',
                    }}
                    formatter={(value: number) => [
                      formatCurrency(value),
                      metric === 'unit' ? 'Preço Unitário' : 'Preço/kg·L',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '0.75rem', color: 'rgb(var(--muted-foreground))' }} />
                  {stores.map((storeName, idx) => (
                    <Line
                      key={storeName}
                      type="monotone"
                      dataKey={storeName}
                      name={storeName}
                      stroke={STORE_COLORS[idx % STORE_COLORS.length]}
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: STORE_COLORS[idx % STORE_COLORS.length] }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Registros de Compra */}
      <Card>
        <CardHeader>
          <CardTitle>Histórico de Preços nos Mercados ({observations.length})</CardTitle>
          <CardDescription>
            Valores unitários pagos em cada compra registrada
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="flex flex-col gap-2">
            {observations
              .slice()
              .reverse()
              .map((obs) => {
                const isLowest = obs.unit_price === Math.min(...observations.map((o) => o.unit_price));
                return (
                  <div
                    key={obs.observation_id}
                    className={cn(
                      'flex flex-col gap-2 rounded-lg border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between',
                      isLowest
                        ? 'border-primary/35 bg-primary/5'
                        : 'border-border/80 bg-background/60',
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                        <Store className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="break-words">{obs.store_name}</span>
                        {isLowest && observations.length > 1 && (
                          <Badge
                            variant="default"
                            className="whitespace-nowrap shrink-0 px-2 py-0.5 text-xs"
                          >
                            Menor Preço
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{formatDate(obs.observed_at)}</div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 border-t border-border/50 pt-2 sm:block sm:border-t-0 sm:pt-0 sm:text-right shrink-0">
                      <div className="whitespace-nowrap text-sm font-bold text-primary">
                        {formatCurrency(obs.unit_price)}{' '}
                        <span className="text-xs font-normal text-muted-foreground">un.</span>
                      </div>
                      {obs.unit_price_per_kg_l != null && (
                        <div className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatCurrency(obs.unit_price_per_kg_l)} / kg ou L
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
