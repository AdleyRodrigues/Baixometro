import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Flame,
  MapPin,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import type { PublicCity, PublicCityInsights } from '@baixometro/shared-types';
import { Badge } from '../../../components/ui/badge';
import { Button, buttonVariants } from '../../../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Skeleton } from '../../../components/ui/skeleton';
import { formatCurrency, formatDate } from '../../../format';
import { cn } from '../../../lib/utils';
import { StoreInitialsTile } from '../../../components/ProductVisual';
import { CityRadarChartsSection } from './CityRadarChartsSection';
import { CityRadarKpiCards } from './CityRadarKpiCards';
import { CityRadarProductsSection } from './CityRadarProductsSection';

const LOWERCASE_PARTICLES = new Set(['da', 'das', 'de', 'do', 'dos', 'e']);

function formatCityName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word, index) => {
      if (index > 0 && LOWERCASE_PARTICLES.has(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

type CityRadarSectionProps = {
  city: string,
  state: string,
  cities: PublicCity[],
  onCityChange: (city: string) => void,
  onStateChange: (state: string) => void,
  insights: PublicCityInsights | null,
  loading: boolean,
  error: string | null,
  onReload: () => void,
};

export function CityRadarSection({
  city,
  state,
  cities,
  onCityChange,
  onStateChange,
  insights,
  loading,
  error,
  onReload,
}: CityRadarSectionProps) {
  const [radarFilter, setRadarFilter] = useState('');
  const [variationTab, setVariationTab] = useState<'drops' | 'spikes'>('drops');

  const handleSelectQuickCity = (quickCity: string, quickState: string) => {
    setRadarFilter('');
    onCityChange(quickCity);
    onStateChange(quickState);
  };

  const normalizedFilter = normalizeText(radarFilter);

  const filteredProducts = useMemo(() => {
    if (!insights) return [];
    if (!normalizedFilter) return insights.monitored_products;
    return insights.monitored_products.filter(
      (item) =>
        normalizeText(item.product_name).includes(normalizedFilter) ||
        normalizeText(item.cheapest_store_name).includes(normalizedFilter),
    );
  }, [insights, normalizedFilter]);

  const filteredDrops = useMemo(() => {
    if (!insights) return [];
    if (!normalizedFilter) return insights.top_price_drops;
    return insights.top_price_drops.filter(
      (item) =>
        normalizeText(item.product_name).includes(normalizedFilter) ||
        normalizeText(item.store_name).includes(normalizedFilter),
    );
  }, [insights, normalizedFilter]);

  const filteredSpikes = useMemo(() => {
    if (!insights) return [];
    if (!normalizedFilter) return insights.top_price_spikes;
    return insights.top_price_spikes.filter(
      (item) =>
        normalizeText(item.product_name).includes(normalizedFilter) ||
        normalizeText(item.store_name).includes(normalizedFilter),
    );
  }, [insights, normalizedFilter]);

  const filteredStores = useMemo(() => {
    if (!insights) return [];
    if (!normalizedFilter) return insights.cheapest_stores;
    return insights.cheapest_stores.filter((store) =>
      normalizeText(store.store_name).includes(normalizedFilter),
    );
  }, [insights, normalizedFilter]);

  const activeVariationTab =
    variationTab === 'drops' && filteredDrops.length === 0 && filteredSpikes.length > 0
      ? 'spikes'
      : variationTab;

  const hasMultipleCities = cities.length > 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Faixa limpa de Busca e Cidade (foco no produto) */}
      <Card className="border-primary/25 bg-card p-4">
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-primary/35 bg-primary/15 px-3.5 py-1.5 text-sm font-semibold text-primary">
                <MapPin className="h-4 w-4 shrink-0 text-primary" />
                <span className="whitespace-nowrap">
                  {city}, {state}
                </span>
              </div>
              <span className="text-sm text-muted-foreground">
                {hasMultipleCities
                  ? `${cities.length} cidades ativas com preços compartilhados`
                  : 'Mais cidades entram automaticamente a cada novo cupom fiscal'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="radar-product-search"
              className="block text-sm font-semibold text-foreground"
            >
              Qual produto você procura?
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="radar-product-search"
                  name="radar-product-search"
                  type="text"
                  value={radarFilter}
                  onChange={(e) => setRadarFilter(e.target.value)}
                  placeholder="Ex.: arroz, café, banana ou mercado"
                  aria-label="Qual produto você procura? Ex.: arroz, café, banana"
                  className="h-12 min-h-[48px] rounded-lg border-border bg-background pl-10 pr-11 text-base text-foreground placeholder:text-muted-foreground"
                />
                {radarFilter && (
                  <button
                    type="button"
                    onClick={() => setRadarFilter('')}
                    aria-label="Limpar busca"
                    className="absolute top-1/2 right-0 inline-flex h-12 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={onReload}
                className="h-12 min-h-[48px] shrink-0 gap-2 rounded-lg px-4 text-sm font-semibold"
                disabled={loading}
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </Button>
            </div>
          </div>

          {hasMultipleCities && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
              <span className="text-muted-foreground">Cidades no Radar:</span>
              {cities.map((item) => {
                const displayName = formatCityName(item.name);
                const isSelected =
                  normalizeText(city) === normalizeText(item.name) &&
                  state.toUpperCase() === item.state.toUpperCase();
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectQuickCity(displayName, item.state)}
                    className={`inline-flex min-h-[44px] items-center rounded-full px-3.5 py-2.5 text-xs transition-colors ${
                      isSelected
                        ? 'border border-primary/40 bg-primary/20 font-medium text-primary'
                        : 'bg-secondary/70 text-muted-foreground hover:bg-accent hover:text-foreground'
                    }`}
                  >
                    {displayName}, {item.state}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Loading state */}
      {loading && !insights && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Skeleton className="h-[104px] w-full" />
            <Skeleton className="h-[104px] w-full" />
            <Skeleton className="h-[104px] w-full" />
            <Skeleton className="h-[104px] w-full" />
          </div>
          <Skeleton className="h-[200px] w-full" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Skeleton className="h-[260px] w-full" />
            <Skeleton className="h-[260px] w-full" />
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <Card className="border-red-500/30 bg-red-500/10 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-destructive">
              <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
              <span>{error}</span>
            </div>
            <Button variant="secondary" onClick={onReload} className="gap-1.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Tentar novamente</span>
            </Button>
          </div>
        </Card>
      )}

      {/* KPIs + Vitrine de Produtos + Gráficos por Produto/Vitórias + Quedas/Altas & Ranking */}
      {insights && (() => {
        const hasCityData =
          insights.summary.total_products > 0 || insights.cheapest_stores.length > 0;

        return (
          <>
            <CityRadarKpiCards city={city} summary={insights.summary} />

            {!hasCityData ? (
              <Card className="border-primary/25 bg-gradient-to-br from-card via-card to-primary/10">
                <CardContent className="flex flex-col items-center gap-4 px-5 py-8 text-center sm:py-10">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-3xl">
                    <span aria-hidden="true">🛒</span>
                  </div>
                  <div className="max-w-md space-y-1.5">
                    <h2 className="text-base font-bold text-foreground sm:text-lg">
                      Os gráficos de {city} desbloqueiam com o 1º cupom fiscal
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Ainda não há preços públicos registrados em {city}, {state}. Leia o QR Code do seu cupom fiscal para inaugurar a vitrine de produtos, o histórico de preços e o ranking de mercados da cidade.
                    </p>
                  </div>
                  <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
                    <Link
                      to="/receipts/new"
                      className={cn(
                        buttonVariants({ variant: 'default' }),
                        'min-h-[44px] gap-2 px-5 font-semibold',
                      )}
                    >
                      <Plus className="h-4 w-4 stroke-[2.5]" />
                      <span>Cadastrar 1ª Nota</span>
                    </Link>
                    <Link
                      to="/receipts/new?scan=1"
                      className={cn(
                        buttonVariants({ variant: 'secondary' }),
                        'min-h-[44px] gap-2 px-5 font-semibold',
                      )}
                    >
                      <QrCode className="h-4 w-4 text-primary" />
                      <span>Escanear QR Code</span>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* 1. Vitrine clicável principal: Preços Atuais em Fortaleza */}
                <CityRadarProductsSection
                  city={city}
                  state={state}
                  products={filteredProducts}
                  filterQuery={radarFilter}
                />

                {/* 2. Gráficos focados em produto (R$ real) e vitórias de menor preço */}
                <CityRadarChartsSection
                  city={city}
                  monitoredProducts={filteredProducts}
                  cheapestStores={filteredStores}
                  categoryCounts={insights.category_counts}
                />

                {/* 3. Bloco equilibrado: Maiores Quedas | Maiores Altas + Ranking Justo de Mercados */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Card 1: Quedas e Altas equilibradas */}
                  <Card className="flex h-full flex-col border-border bg-card">
                    <CardHeader className="space-y-3 border-b border-border/60 pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              activeVariationTab === 'drops'
                                ? 'bg-primary/15 text-primary'
                                : 'bg-red-500/15 text-destructive'
                            }`}
                          >
                            {activeVariationTab === 'drops' ? (
                              <TrendingDown className="h-4 w-4" />
                            ) : (
                              <Flame className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="text-base font-semibold leading-snug text-foreground">
                              Variações de Preço
                            </CardTitle>
                            <CardDescription className="text-sm text-muted-foreground">
                              Quedas e altas comparando coletas do mesmo produto
                            </CardDescription>
                          </div>
                        </div>

                        <div
                          className="inline-flex rounded-lg border border-border bg-background p-0.5"
                          role="tablist"
                          aria-label="Alternar entre quedas e altas"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={activeVariationTab === 'drops'}
                            onClick={() => setVariationTab('drops')}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                              activeVariationTab === 'drops'
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            <span>Quedas</span>
                            <span className="font-mono text-xs opacity-80">
                              ({filteredDrops.length})
                            </span>
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={activeVariationTab === 'spikes'}
                            onClick={() => setVariationTab('spikes')}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                              activeVariationTab === 'spikes'
                                ? 'bg-red-600 text-white'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            <span>Altas</span>
                            <span className="font-mono text-xs opacity-80">
                              ({filteredSpikes.length})
                            </span>
                          </button>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="flex flex-1 flex-col justify-start pt-4">
                      {activeVariationTab === 'drops' ? (
                        filteredDrops.length === 0 ? (
                          <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-muted-foreground">
                            <span className="mb-2 text-4xl" aria-hidden="true">
                              📉
                            </span>
                            <p className="text-sm font-medium text-muted-foreground">
                              {radarFilter
                                ? `Nenhuma queda encontrada para "${radarFilter}"`
                                : 'Nenhuma queda registrada ainda'}
                            </p>
                            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                              Assim que um produto ficar mais barato em uma nova coleta em {city}, ele aparece aqui.
                            </p>
                          </div>
                        ) : (
                          <div className="divide-y divide-border/70">
                            {filteredDrops.map((product, idx) => (
                              <Link
                                key={`${product.product_id}-${idx}`}
                                to={`/products/${product.product_id}`}
                                className="flex items-start justify-between gap-3 py-3 transition-colors first:pt-0 last:pb-0 hover:text-primary sm:items-center"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground sm:truncate">
                                    {product.product_name}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                    <span className="flex items-center gap-1 text-muted-foreground">
                                      <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
                                      <span>{product.store_name}</span>
                                    </span>
                                    <span className="hidden sm:inline text-muted-foreground" aria-hidden="true">
                                      •
                                    </span>
                                    <span className="flex items-center gap-1 text-muted-foreground">
                                      <Calendar className="h-3 w-3 shrink-0" />
                                      <span>{formatDate(product.observed_at)}</span>
                                    </span>
                                  </div>
                                </div>

                                <div className="shrink-0 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <span className="text-sm font-bold text-foreground">
                                      {formatCurrency(product.current_price)}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-md bg-primary/15 px-1.5 py-0.5 text-xs font-bold text-primary">
                                      <TrendingDown className="h-3 w-3" />
                                      -{product.percentage_drop.toFixed(1).replace('.', ',')}%
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-sm text-muted-foreground">
                                    era {formatCurrency(product.average_30d_price)}
                                  </p>
                                </div>
                              </Link>
                            ))}
                          </div>
                        )
                      ) : filteredSpikes.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-muted-foreground">
                          <span className="mb-2 text-4xl" aria-hidden="true">
                            📈
                          </span>
                          <p className="text-sm font-medium text-muted-foreground">
                            {radarFilter
                              ? `Nenhuma alta encontrada para "${radarFilter}"`
                              : 'Nenhuma alta registrada ainda'}
                          </p>
                          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                            Quando um produto subir de preço entre coletas em {city}, o alerta aparece aqui.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-border/70">
                          {filteredSpikes.map((product, idx) => (
                            <Link
                              key={`${product.product_id}-${idx}`}
                              to={`/products/${product.product_id}`}
                              className="flex items-start justify-between gap-3 py-3 transition-colors first:pt-0 last:pb-0 hover:text-destructive sm:items-center"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground sm:truncate">
                                  {product.product_name}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                  <span className="flex items-center gap-1 text-muted-foreground">
                                    <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <span>{product.store_name}</span>
                                  </span>
                                  <span className="hidden sm:inline text-muted-foreground" aria-hidden="true">
                                    •
                                  </span>
                                  <span className="flex items-center gap-1 text-muted-foreground">
                                    <Calendar className="h-3 w-3 shrink-0" />
                                    <span>{formatDate(product.observed_at)}</span>
                                  </span>
                                </div>
                              </div>

                              <div className="shrink-0 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <span className="text-sm font-bold text-foreground">
                                    {formatCurrency(product.current_price)}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-md bg-red-500/15 px-1.5 py-0.5 text-xs font-bold text-destructive">
                                    <TrendingUp className="h-3 w-3" />
                                    +{product.percentage_increase.toFixed(1).replace('.', ',')}%
                                  </span>
                                </div>
                                <p className="mt-0.5 text-sm text-muted-foreground">
                                  era {formatCurrency(product.average_30d_price)}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Card 2: Top 5 Mercados Mais Econômicos (Vitórias de Menor Preço) */}
                  <Card className="flex h-full flex-col border-primary/20 bg-card">
                    <CardHeader className="flex min-h-[76px] flex-col justify-center border-b border-border/60 pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                            <Trophy className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="text-base font-semibold leading-snug text-foreground">
                              Top 5 Mercados Mais Econômicos
                            </CardTitle>
                            <CardDescription className="text-sm text-muted-foreground">
                              Ranking por vitórias de menor preço em {city}, {state}
                            </CardDescription>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="shrink-0 whitespace-nowrap border-primary/30 px-2.5 py-1 text-xs font-semibold text-primary"
                        >
                          {filteredStores.length}{' '}
                          {filteredStores.length === 1 ? 'loja' : 'lojas'}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="flex flex-1 flex-col justify-start pt-4">
                      {filteredStores.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-muted-foreground">
                          <Building2 className="mb-2 h-8 w-8 text-muted-foreground" />
                          <p className="text-sm font-medium text-muted-foreground">
                            {radarFilter
                              ? `Nenhum mercado encontrado para "${radarFilter}"`
                              : 'Ainda sem dados suficientes'}
                          </p>
                          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                            {radarFilter
                              ? 'Tente outro termo ou limpe a busca para ver o ranking completo.'
                              : `Seja o primeiro a enviar um cupom fiscal de ${city} para desbloquear o ranking!`}
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-border/70">
                          {filteredStores.map((store, index) => {
                            const isFirst = index === 0;
                            return (
                              <div
                                key={store.store_id}
                                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="flex items-start gap-2.5 min-w-0 sm:items-center sm:gap-3">
                                  <StoreInitialsTile storeName={store.store_name} />
                                  <div className="min-w-0">
                                    <p className="line-clamp-2 break-words text-sm font-semibold leading-snug text-foreground sm:truncate">
                                      {store.store_name}
                                    </p>
                                    <p className="mt-0.5 text-sm text-muted-foreground">
                                      <span
                                        className={
                                          isFirst
                                            ? 'font-semibold text-amber-700 dark:text-amber-300'
                                            : 'font-medium'
                                        }
                                      >
                                        #{index + 1}
                                      </span>{' '}
                                      · {store.monitored_products}{' '}
                                      {store.monitored_products === 1
                                        ? 'produto monitorado'
                                        : 'produtos monitorados'}{' '}
                                      · {store.observation_count}{' '}
                                      {store.observation_count === 1 ? 'coleta' : 'coletas'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 pl-10 sm:block sm:pl-0 sm:text-right shrink-0">
                                  <span className="inline-flex items-center whitespace-nowrap rounded-md bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
                                    Líder em {store.cheapest_product_wins}{' '}
                                    {store.cheapest_product_wins === 1 ? 'produto' : 'produtos'}
                                  </span>
                                  <p className="text-sm text-muted-foreground sm:mt-0.5">
                                    {store.avg_savings_pct !== null && store.avg_savings_pct > 0
                                      ? `-${store.avg_savings_pct.toFixed(1).replace('.', ',')}% vs. concorrentes`
                                      : 'menor preço atual'}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
          </>
        );
      })()}

      {/* Banner Informativo LGPD / Preços compartilhados */}
      <div className="flex items-start sm:items-center gap-3 rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
        <Sparkles className="mt-0.5 sm:mt-0 h-5 w-5 shrink-0 text-primary" />
        <p>
          <strong className="text-foreground">Preços enviados por moradores:</strong> Os dados
          acima vêm diretamente dos cupons fiscais enviados de forma anônima por quem compra na
          cidade. Nenhum dado pessoal é salvo ou exibido.
        </p>
      </div>
    </div>
  );
}
