import { Package, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '../../../components/ui/card';

type DashboardKpiCardsProps = {
  droppedOrLowestCount: number,
  increasedCount: number,
  totalProducts: number,
};

export function DashboardKpiCards({
  droppedOrLowestCount,
  increasedCount,
  totalProducts,
}: DashboardKpiCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {/* 1. Em queda / menor preço */}
      <Card className="border-primary/30 bg-gradient-to-br from-primary/15 via-card to-card">
        <CardContent className="space-y-1.5 p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-primary">
            <span>Em Queda / Menor Preço</span>
            <TrendingDown className="h-4 w-4" />
          </div>
          <div className="text-3xl font-bold tracking-tight text-primary">
            {droppedOrLowestCount}{' '}
            <span className="text-base font-normal text-muted-foreground">
              {droppedOrLowestCount === 1 ? 'produto' : 'produtos'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Com preço baixo ou estável no período
          </p>
        </CardContent>
      </Card>

      {/* 2. Subiram de preço */}
      <Card className="border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-card to-card">
        <CardContent className="space-y-1.5 p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <span>Subiram de Preço</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="text-3xl font-bold tracking-tight text-amber-700 dark:text-amber-300">
            {increasedCount}{' '}
            <span className="text-base font-normal text-muted-foreground">
              {increasedCount === 1 ? 'produto' : 'produtos'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Acima da média das compras anteriores
          </p>
        </CardContent>
      </Card>

      {/* 3. Total de Produtos Monitorados */}
      <Card className="border-border bg-card">
        <CardContent className="space-y-1.5 p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Produtos Monitorados</span>
            <Package className="h-4 w-4 text-primary" />
          </div>
          <div className="text-3xl font-bold tracking-tight text-foreground">
            {totalProducts}{' '}
            <span className="text-base font-normal text-muted-foreground">
              {totalProducts === 1 ? 'item' : 'itens'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">Comparados por preço unitário</p>
        </CardContent>
      </Card>
    </div>
  );
}
