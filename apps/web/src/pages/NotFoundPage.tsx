import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button, buttonVariants } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { cn } from '../lib/utils';

/**
 * Rota desconhecida: avisa com uma frase simples em vez de cair na Home
 * como se nada tivesse acontecido. O endereço digitado aparece só como
 * referência, sem link e sem detalhe técnico.
 */
export default function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 py-4">
      <Card className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-foreground">Página não encontrada</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              O endereço que você tentou abrir não existe ou mudou de lugar. Nenhum dado foi
              perdido.
            </p>
            <p className="mt-2 break-all text-xs text-muted-foreground/80">{pathname}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link to="/" className={cn(buttonVariants(), 'min-h-[44px] gap-2')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar ao Início</span>
          </Link>
          <Button
            type="button"
            variant="secondary"
            className="min-h-[44px] gap-2"
            onClick={() => window.history.back()}
          >
            Voltar para a página anterior
          </Button>
        </div>
      </Card>
    </div>
  );
}
