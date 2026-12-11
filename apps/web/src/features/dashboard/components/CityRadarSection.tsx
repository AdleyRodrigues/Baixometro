import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Flame,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { PublicCity, PublicCityInsights } from '@baixometro/shared-types';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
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

const BRAZIL_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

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
  const [localCityInput, setLocalCityInput] = useState(city);

  useEffect(() => {
    setLocalCityInput(city);
  }, [city]);

  const handleCitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localCityInput.trim()) {
      onCityChange(localCityInput.trim());
    }
  };

  const handleSelectQuickCity = (quickCity: string, quickState: string) => {
    setLocalCityInput(quickCity);
    onCityChange(quickCity);
    onStateChange(quickState);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Seletor de Cidade / Estado */}
      <Card className="border-[#27272a] bg-[#121215] p-4">
        <form onSubmit={handleCitySubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
              <Input
                type="text"
                value={localCityInput}
                onChange={(e) => setLocalCityInput(e.target.value)}
                onBlur={() => {
                  if (localCityInput.trim() && localCityInput !== city) {
                    onCityChange(localCityInput.trim());
                  }
                }}
                placeholder="Digite sua cidade (ex: Fortaleza)"
                className="h-11 min-h-[44px] pl-10 rounded-lg bg-[#09090b] text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 border-[#27272a]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="Estado (UF)"
                value={state}
                onChange={(e) => onStateChange(e.target.value)}
                className="h-11 min-h-[44px] rounded-lg border border-[#27272a] bg-[#09090b] px-3 text-base sm:text-sm font-medium text-zinc-200 outline-none focus:border-emerald-500 cursor-pointer text-center"
              >
                {BRAZIL_STATES.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>

              <Button
                type="submit"
                variant="default"
                className="h-11 min-h-[44px] px-5 text-xs font-bold gap-2 shrink-0 rounded-lg bg-[#10b981] text-zinc-950 hover:bg-[#10b981]/90"
                disabled={loading}
              >
                <Search className="h-4 w-4 stroke-[2.5]" />
                <span>Atualizar Radar</span>
              </Button>
            </div>
          </div>

          {/* Cidades registradas dinamicamente no Radar */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-zinc-400">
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
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-medium'
                      : 'bg-zinc-800/70 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100'
                  }`}
                >
                  {displayName}, {item.state}
                </button>
              );
            })}
          </div>
        </form>
      </Card>

      {/* Loading state */}
      {loading && !insights && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-[360px] w-full" />
          <Skeleton className="h-[360px] w-full" />
        </div>
      )}

      {/* Error state */}
      {error && (
        <Card className="border-red-500/30 bg-red-950/20 p-5">
          <div className="flex items-center justify-between">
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

      {/* Main Grid: Top 10 Produtos em Alta & Top 5 Mercados Mais Baratos */}
      {insights && (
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
                  {insights.top_price_spikes.length}{' '}
                  {insights.top_price_spikes.length === 1 ? 'alta' : 'altas'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-4 flex-1 flex flex-col justify-start">
              {insights.top_price_spikes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 flex-1 text-center text-zinc-400">
                  <TrendingUp className="h-8 w-8 text-zinc-500 mb-2" />
                  <p className="text-sm font-medium text-zinc-300">Nenhum aumento expressivo detectado</p>
                  <p className="text-xs text-zinc-400 mt-1 max-w-xs">
                    Não há registros de aumentos repentinos de preço nesta cidade nos últimos 30 dias.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/70">
                  {insights.top_price_spikes.map((product, idx) => (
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
                  {insights.cheapest_stores.length}{' '}
                  {insights.cheapest_stores.length === 1 ? 'loja' : 'lojas'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-4 flex-1 flex flex-col justify-start">
              {insights.cheapest_stores.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 flex-1 text-center text-zinc-400">
                  <Building2 className="h-8 w-8 text-zinc-500 mb-2" />
                  <p className="text-sm font-medium text-zinc-300">Ainda sem dados suficientes</p>
                  <p className="text-xs text-zinc-400 mt-1 max-w-xs">
                    Seja o primeiro a doar notas de supermercados em {city} para desbloquear o ranking!
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/70">
                  {insights.cheapest_stores.map((store, index) => {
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
      )}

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

