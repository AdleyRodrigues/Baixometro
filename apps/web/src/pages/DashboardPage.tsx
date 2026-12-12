import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Compass,
  Loader2,
  QrCode,
  Search,
  UserPlus,
  Wallet,
} from 'lucide-react';
import type { DashboardPeriod } from '../api';
import { Button, buttonVariants } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Select } from '../components/ui/select';
import { Skeleton } from '../components/ui/skeleton';
import { useAuth } from '../context/AuthContext';
import { CityRadarSection } from '../features/dashboard/components/CityRadarSection';
import { CommunityPricesTab } from '../features/dashboard/components/CommunityPricesTab';
import { DashboardKpiCards } from '../features/dashboard/components/DashboardKpiCards';
import { PriceAlertsBanner } from '../features/dashboard/components/PriceAlertsBanner';
import { ProductThermometerSection } from '../features/dashboard/components/ProductThermometerSection';
import { SpendingChartsSection } from '../features/dashboard/components/SpendingChartsSection';
import {
  StoreRankingItem,
  StoreRankingSection,
} from '../features/dashboard/components/StoreRankingSection';
import { useCityInsights } from '../features/dashboard/hooks/useCityInsights';
import { useDashboardData } from '../features/dashboard/hooks/useDashboardData';
import { usePublicPrices } from '../features/dashboard/hooks/usePublicPrices';
import { PERIOD_LABELS } from '../features/dashboard/types';
import { cn } from '../lib/utils';

export default function DashboardPage() {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [viewMode, setViewMode] = useState<'radar' | 'personal'>('radar');
  const [activeTab, setActiveTab] = useState<'overview' | 'community'>('overview');

  // Hook do Radar Público por Cidade
  const {
    city,
    setCity,
    state,
    setState,
    cities,
    insights,
    loading: loadingCity,
    error: errorCity,
    reload: reloadCity,
  } = useCityInsights();

  // Hook dos dados financeiros pessoais
  const {
    period,
    setPeriod,
    summary,
    alerts,
    loading: loadingPersonal,
    error: errorPersonal,
    productFilter,
    setProductFilter,
    productInsights,
    reload: reloadPersonal,
  } = useDashboardData();

  const {
    publicQuery,
    setPublicQuery,
    publicPrices,
    loadingPublic,
    errorPublic,
    loadPublicPrices,
  } = usePublicPrices(activeTab === 'community' ? 'community' : 'radar');

  const storePriceRanking = useMemo<StoreRankingItem[]>(() => {
    if (!summary) return [];

    const cheapestByStore = new Map<
      string,
      { cheapestProducts: { name: string; price: number }[] }
    >();

    for (const item of productInsights) {
      if (item.observationCount > 0 && item.minStoreName) {
        const current = cheapestByStore.get(item.minStoreName) ?? { cheapestProducts: [] };
        current.cheapestProducts.push({
          name: item.product.name,
          price: item.minUnitPrice,
        });
        cheapestByStore.set(item.minStoreName, current);
      }
    }

    return summary.by_store
      .map((store) => {
        const cheapest = cheapestByStore.get(store.name)?.cheapestProducts ?? [];
        return {
          ...store,
          cheapestCount: cheapest.length,
          cheapestProducts: cheapest,
        };
      })
      .sort((a, b) => {
        if (b.cheapestCount !== a.cheapestCount) {
          return b.cheapestCount - a.cheapestCount;
        }
        return a.total - b.total;
      });
  }, [summary, productInsights]);

  const droppedOrLowestCount = productInsights.filter(
    (p) => p.status === 'dropped' || p.status === 'lowest',
  ).length;
  const increasedCount = Math.max(
    alerts.length,
    productInsights.filter((p) => p.status === 'increased').length,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="flex flex-col gap-5 pb-16"
    >
      {/* Banner de Modo Visitante */}
      {!isAuthenticated && (
        <div
          role="region"
          aria-label="Aviso de modo visitante"
          className="flex flex-col justify-between gap-3 rounded-xl border border-primary/35 bg-gradient-to-r from-primary/15 via-card to-card p-4 sm:flex-row sm:items-center"
        >
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Veja onde comprar mais barato sem precisar de cadastro.
            </p>
            <p className="text-sm text-muted-foreground">
              Envie seus cupons fiscais de forma anônima para ajudar outros moradores ou crie uma conta grátis para salvar seu histórico.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => openAuthModal({ defaultTab: 'register' })}
            className="shrink-0 gap-1.5"
          >
            <UserPlus className="h-4 w-4" />
            <span>Criar Conta Grátis</span>
          </Button>
        </div>
      )}

      {/* Top Header & Modo de Visualização */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-foreground leading-tight break-words">
            {viewMode === 'radar' ? `Radar de Preços: ${city}, ${state}` : 'Minhas Finanças Pessoais'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {viewMode === 'radar'
              ? 'Preços enviados por moradores e ranking dos mercados mais baratos da sua região'
              : `Acompanhe seus gastos, alertas e termômetro individual • ${PERIOD_LABELS[period]}`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center xl:shrink-0">
          {/* Ação principal sempre visível em destaque: Escanear Nota */}
          <Link
            to="/receipts/new?scan=1"
            className={cn(
              buttonVariants({ variant: 'default' }),
              'min-h-[44px] gap-2 px-3.5 text-sm font-semibold whitespace-nowrap',
              isAuthenticated ? 'col-span-2 sm:col-span-1' : 'col-span-1',
            )}
          >
            <QrCode className="h-4 w-4 shrink-0 stroke-[2.25]" />
            <span>Escanear Nota</span>
          </Link>

          {/* Alternância entre Radar Público e Minhas Finanças (se logado) */}
          {isAuthenticated && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setViewMode((prev) => (prev === 'radar' ? 'personal' : 'radar'))}
              className="gap-2 bg-secondary border-border text-foreground px-3 text-sm whitespace-normal sm:whitespace-nowrap text-center"
            >
              {viewMode === 'radar' ? (
                <>
                  <Wallet className="h-4 w-4 shrink-0 text-primary" />
                  <span>Minhas Finanças</span>
                </>
              ) : (
                <>
                  <Compass className="h-4 w-4 shrink-0 text-primary" />
                  <span>Radar Público</span>
                </>
              )}
            </Button>
          )}

          {/* Busca Pública Global */}
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setActiveTab((prev) => (prev === 'community' ? 'overview' : 'community'))
            }
            className={cn(
              'gap-2 px-3 text-sm whitespace-normal sm:whitespace-nowrap text-center',
              activeTab === 'community' &&
                'border-primary/50 bg-primary/15 text-primary hover:bg-primary/20',
            )}
          >
            <Search className="h-4 w-4 shrink-0 text-primary" />
            <span>Buscar Preços</span>
          </Button>

          {/* Período (apenas na visão pessoal) */}
          {viewMode === 'personal' && (
            <>
              <label htmlFor="period-select" className="sr-only">
                Período
              </label>
              <Select
                id="period-select"
                name="period-select"
                value={period}
                onChange={(e) => setPeriod(e.target.value as DashboardPeriod)}
                wrapperClassName="col-span-2 w-full sm:col-span-1 sm:w-auto"
              >
                <option value="3m">Últimos 3 meses</option>
                <option value="month">Mês Atual</option>
                <option value="year">Ano</option>
              </Select>
            </>
          )}
        </div>
      </div>

      {/* Painel de Busca de Preços da Comunidade */}
      {activeTab === 'community' && (
        <CommunityPricesTab
          query={publicQuery}
          setQuery={setPublicQuery}
          prices={publicPrices}
          loading={loadingPublic}
          error={errorPublic}
          onRetry={() => {
            loadPublicPrices(publicQuery).catch(() => {});
          }}
        />
      )}

      {/* VISÃO 1: RADAR PÚBLICO DA CIDADE (Default) */}
      {viewMode === 'radar' && (
        <CityRadarSection
          city={city}
          state={state}
          cities={cities}
          onCityChange={setCity}
          onStateChange={setState}
          insights={insights}
          loading={loadingCity}
          error={errorCity}
          onReload={reloadCity}
        />
      )}

      {/* VISÃO 2: MINHAS FINANÇAS PESSOAIS (Somente se logado e selecionado) */}
      {viewMode === 'personal' && isAuthenticated && (
        <>
          {loadingPersonal && !summary && (
            <div className="flex flex-col gap-4" aria-label="Carregando finanças pessoais">
              <Skeleton className="h-[60px] w-full" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Skeleton className="h-[104px] w-full" />
                <Skeleton className="h-[104px] w-full" />
                <Skeleton className="h-[104px] w-full" />
              </div>
              <Skeleton className="h-[320px] w-full" />
            </div>
          )}

          {errorPersonal && (
            <Card className="p-5 space-y-4">
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-destructive">
                {errorPersonal}
              </div>
              <Button variant="secondary" onClick={reloadPersonal}>
                Tentar novamente
              </Button>
            </Card>
          )}

          {summary && (
            <>
              {loadingPersonal && (
                <div className="flex items-center justify-center gap-2 py-1 text-xs font-medium text-primary">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Atualizando gastos...</span>
                </div>
              )}

              {/* 1. KPIs */}
              <DashboardKpiCards
                droppedOrLowestCount={droppedOrLowestCount}
                increasedCount={increasedCount}
                totalProducts={productInsights.length}
              />

              {/* 2. Termômetro de Preços */}
              <ProductThermometerSection
                productInsights={productInsights}
                productFilter={productFilter}
                setProductFilter={setProductFilter}
                droppedOrLowestCount={droppedOrLowestCount}
                increasedCount={increasedCount}
              />

              {/* 3. Alertas de Alta */}
              <PriceAlertsBanner alerts={alerts} />

              {/* 4. Ranking de Mercados */}
              <StoreRankingSection storePriceRanking={storePriceRanking} />

              {/* 5. Gráficos de Gastos */}
              <SpendingChartsSection summary={summary} />
            </>
          )}
        </>
      )}

      {/* Botão Flutuante (FAB) Grande e Verde para Escanear Nota — apenas desktop (mobile usa barra inferior e tablet usa cabeçalho) */}
      <Link
        to="/receipts/new?scan=1"
        aria-label="Escanear Nota Fiscal"
        className="fixed bottom-6 right-6 z-40 hidden lg:inline-flex items-center gap-2.5 rounded-full bg-primary px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-2xl shadow-primary/30 ring-4 ring-primary/20 transition-all hover:scale-105 hover:bg-primary/90 focus:outline-none"
      >
        <QrCode className="h-5 w-5 stroke-[2.5]" />
        <span>Escanear Nota</span>
      </Link>
    </motion.div>
  );
}
