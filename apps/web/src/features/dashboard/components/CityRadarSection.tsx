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
import { CityRadarChartsSection } from './CityRadarChartsSection';
import { CityRadarKpiCards } from './CityRadarKpiCards';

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

interface CityRadarSectionProps {
  city: string;
  state: string;
  cities: PublicCity[];
  onCityChange: (city: string) => void;
  onStateChange: (state: string) => void;
  insights: PublicCityInsights | null;
  loading: boolean;
  error: string | null;
  onReload: () => void;
}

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

  const handleSelectQuickCity = (quickCity: string, quickState: string) => {
    setRadarFilter('');
    onCityChange(quickCity);
    onStateChange(quickState);
  };

  const normalizedFilter = normalizeText(radarFilter);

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

  const hasMultipleCities = cities.length > 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Faixa limpa do Radar MVP (Fortaleza, CE + filtro interno + cidades dinâmicas) */}
      <Card className="border-[#27272a] bg-[#121215] p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="whitespace-nowrap">
                  {city}, {state} · MVP
                </span>
              </div>
              <span className="text-xs text-zinc-400">
                {hasMultipleCities
                  ? `${cities.length} cidades ativas no radar colaborativo`
                  : 'Mais cidades entram automaticamente a cada nova nota fiscal'}
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:min-w-[380px]">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <Input
                  type="text"
                  value={radarFilter}
                  onChange={(e) => setRadarFilter(e.target.value)}
                  placeholder={`Filtrar produto ou mercado em ${city}`}
                  aria-label={`Filtrar produto ou mercado em ${city}`}
                  className="h-11 min-h-[44px] rounded-lg border-[#27272a] bg-[#09090b] pl-10 pr-10 text-base text-zinc-100 placeholder:text-zinc-500 sm:text-sm"
                />
                {radarFilter && (
                  <button
                    type="button"
                    onClick={() => setRadarFilter('')}
                    aria-label="Limpar filtro"
                    className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:text-zinc-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={onReload}
                className="h-11 min-h-[44px] shrink-0 gap-2 rounded-lg px-4 text-xs font-semibold"
                disabled={loading}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </Button>
            </div>
          </div>

          {/* Cidades registradas dinamicamente (aparecem quando houver mais de 1 município) */}
          {hasMultipleCities && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#27272a]/70 pt-3 text-xs text-zinc-400">
              <span className="text-zinc-400">Cidades no Radar:</span>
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
                        ? 'border border-emerald-500/40 bg-emerald-500/20 font-medium text-emerald-300'
                        : 'bg-zinc-800/70 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100'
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
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Skeleton className="h-[260px] w-full" />
            <Skeleton className="h-[260px] w-full" />
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <Card className="border-red-500/30 bg-red-950/20 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-red-300">
              <AlertTriangle className="h-5 w-5 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="secondary" onClick={onReload} className="gap-1.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Tentar novamente</span>
            </Button>
          </div>
        </Card>
      )}

      {/* KPIs + Gráficos + Rankings (ou Estado Vazio útil com CTA) */}
      {insights && (() => {
        const hasCityData =
          insights.summary.observation_count_30d > 0 ||
          insights.top_price_spikes.length > 0 ||
          insights.cheapest_stores.length > 0 ||
          insights.price_trend.length > 0;

        return (
          <>
            <CityRadarKpiCards city={city} summary={insights.summary} />

            {!hasCityData ? (
              <Card className="border-emerald-500/25 bg-gradient-to-br from-[#121215] via-[#121215] to-emerald-950/20">
                <CardContent className="flex flex-col items-center gap-4 px-5 py-8 text-center sm:py-10">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
                    <QrCode className="h-6 w-6" />
                  </div>
                  <div className="max-w-md space-y-1.5">
                    <h2 className="text-base font-bold text-zinc-50 sm:text-lg">
                      Os gráficos de {city} desbloqueiam com a 1ª nota fiscal
                    </h2>
                    <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
                      Ainda não há preços públicos registrados em {city}, {state}. Escaneie o QR Code ou envie o XML da sua compra para inaugurar o Radar, o comparativo de mercados e o termômetro de preços da cidade.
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
                      <QrCode className="h-4 w-4 text-emerald-400" />
                      <span>Escanear QR Code</span>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                <CityRadarChartsSection
                  city={city}
                  priceTrend={insights.price_trend}
                  cheapestStores={insights.cheapest_stores}
                  categoryAverages={insights.category_averages}
                />

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Card 1: Top 10 Produtos em Alta */}
          <Card className="border-red-500/20 bg-[#121215] flex flex-col h-full">
            <CardHeader className="pb-3 border-b border-[#27272a]/60 min-h-[76px] flex flex-col justify-center">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/15 text-red-400">
                    <Flame className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-sm sm:text-base font-semibold leading-snug text-zinc-100">
                      Top 10 Produtos em Alta
                    </CardTitle>
                    <CardDescription className="text-xs text-zinc-400">
                      Maiores aumentos de preço em {city}, {state}
                    </CardDescription>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className="border-red-500/30 text-red-400 whitespace-nowrap shrink-0 px-2.5 py-1 text-xs font-semibold"
                >
                  {filteredSpikes.length}{' '}
                  {filteredSpikes.length === 1 ? 'alta' : 'altas'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-4 flex-1 flex flex-col justify-start">
              {filteredSpikes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 flex-1 text-center text-zinc-400">
                  <TrendingUp className="h-8 w-8 text-zinc-500 mb-2" />
                  <p className="text-sm font-medium text-zinc-300">
                    {radarFilter
                      ? `Nenhuma alta encontrada para "${radarFilter}"`
                      : 'Nenhum aumento expressivo detectado'}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1 max-w-xs">
                    {radarFilter
                      ? 'Tente outro termo ou limpe o filtro para ver todos os produtos.'
                      : 'Não há registros de aumentos repentinos de preço nesta cidade nos últimos 30 dias.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/70">
                  {filteredSpikes.map((product, idx) => (
                    <div
                      key={`${product.product_id}-${idx}`}
                      className="flex items-start sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 sm:truncate text-sm font-semibold leading-snug text-zinc-200">
                          {product.product_name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 mt-1">
                          <span className="flex items-center gap-1 text-zinc-300">
                            <Building2 className="h-3 w-3 shrink-0 text-zinc-400" />
                            <span>{product.store_name}</span>
                          </span>
                          <span className="hidden sm:inline text-zinc-500" aria-hidden="true">
                            •
                          </span>
                          <span className="flex items-center gap-1 text-zinc-400">
                            <Calendar className="h-3 w-3 shrink-0" />
                            <span>{formatDate(product.observed_at)}</span>
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-sm font-bold text-zinc-100">
                            {formatCurrency(product.current_price)}
                          </span>
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-red-500/15 px-1.5 py-0.5 text-xs font-bold text-red-400">
                            <TrendingUp className="h-3 w-3" />
                            +{product.percentage_increase.toFixed(1)}%
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          era {formatCurrency(product.average_30d_price)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Top 5 Mercados Mais Baratos */}
          <Card className="border-emerald-500/20 bg-[#121215] flex flex-col h-full">
            <CardHeader className="pb-3 border-b border-[#27272a]/60 min-h-[76px] flex flex-col justify-center">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-sm sm:text-base font-semibold leading-snug text-zinc-100">
                      Top 5 Mercados Mais Baratos
                    </CardTitle>
                    <CardDescription className="text-xs text-zinc-400">
                      Menor preço médio registrado em {city}, {state}
                    </CardDescription>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className="border-emerald-500/30 text-emerald-400 whitespace-nowrap shrink-0 px-2.5 py-1 text-xs font-semibold"
                >
                  {filteredStores.length}{' '}
                  {filteredStores.length === 1 ? 'loja' : 'lojas'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-4 flex-1 flex flex-col justify-start">
              {filteredStores.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 flex-1 text-center text-zinc-400">
                  <Building2 className="h-8 w-8 text-zinc-500 mb-2" />
                  <p className="text-sm font-medium text-zinc-300">
                    {radarFilter
                      ? `Nenhum mercado encontrado para "${radarFilter}"`
                      : 'Ainda sem dados suficientes'}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1 max-w-xs">
                    {radarFilter
                      ? 'Tente outro termo ou limpe o filtro para ver o ranking completo.'
                      : `Seja o primeiro a doar notas de supermercados em ${city} para desbloquear o ranking!`}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/70">
                  {filteredStores.map((store, index) => {
                    const isFirst = index === 0;
                    return (
                      <div
                        key={store.store_id}
                        className="flex items-start sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                              isFirst
                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            #{index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="line-clamp-2 sm:truncate text-sm font-semibold leading-snug text-zinc-200">
                              {store.store_name}
                            </p>
                            <p className="text-xs text-zinc-400 mt-0.5">
                              {store.observation_count}{' '}
                              {store.observation_count === 1 ? 'preço registrado' : 'preços registrados'}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center rounded-md bg-emerald-500/15 px-2 py-1 text-xs font-bold text-emerald-400">
                            {formatCurrency(store.average_price)}
                          </span>
                          <p className="text-xs text-zinc-400 mt-0.5">preço médio</p>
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

      {/* Banner Informativo LGPD / Crowdsourcing */}
      <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-[#09090b] p-4 text-xs text-zinc-400">
        <Sparkles className="h-5 w-5 shrink-0 text-emerald-400" />
        <p>
          <strong className="text-zinc-200">Radar 100% Crowdsourcing:</strong> Os dados acima são
          alimentados diretamente pelas notas fiscais compartilhadas de forma anônima pelos próprios
          consumidores. Nenhum dado pessoal é salvo ou exposto.
        </p>
      </div>
    </div>
  );
}

