import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[Baixômetro ErrorBoundary] Capturou erro na renderização:', error, errorInfo);

    // Depois de uma publicação, o navegador pode ter pedaços antigos do app em cache.
    // Nesse caso a tela costuma falhar ao carregar uma parte do código: recarregamos
    // uma vez para pegar a versão atual, sem mostrar erro técnico para a pessoa.
    const looksLikeStaleChunk =
      /dynamically imported module|Importing a module script failed|reading 'default'/i.test(
        error.message,
      );
    if (!looksLikeStaleChunk) return;

    const reloadKey = 'baixometro-chunk-reload';
    let alreadyRetried = false;
    try {
      alreadyRetried = window.sessionStorage.getItem(reloadKey) === '1';
    } catch {
      alreadyRetried = false;
    }
    if (alreadyRetried) return;
    try {
      window.sessionStorage.setItem(reloadKey, '1');
    } catch {
      // sem sessionStorage: segue com a recarga simples
    }
    window.location.reload();
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleGoHome = (): void => {
    window.location.href = '/';
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-[70vh] items-center justify-center p-4">
          <Card className="w-full max-w-md border-amber-500/25 bg-card shadow-2xl">
            <CardHeader className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <CardTitle className="mt-3 text-lg font-bold text-foreground">
                Algo Deu Errado na Interface
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Ocorreu uma falha inesperada durante a exibição desta tela. Fique tranquilo: todos os seus dados e notas fiscais continuam seguros.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground">
                <p>
                  💡 <strong>O que fazer agora?</strong> Recarregue a página para reiniciar o aplicativo. Se o problema persistir, retorne ao início do painel.
                </p>
              </div>
              {this.state.error && (
                <details className="rounded-xl border border-border bg-background p-3 text-[11px] text-muted-foreground">
                  <summary className="cursor-pointer select-none text-muted-foreground">
                    Detalhes técnicos
                  </summary>
                  <p className="mt-2 break-words font-mono text-[10px] text-muted-foreground">
                    {this.state.error.message}
                  </p>
                </details>
              )}
            </CardContent>

            <CardFooter className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                className="w-full sm:flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={this.handleReload}
              >
                <RefreshCw className="h-4 w-4" />
                <span>Recarregar Página</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                className="w-full sm:flex-1 gap-2"
                onClick={this.handleGoHome}
              >
                <Home className="h-4 w-4" />
                <span>Ir para o Início</span>
              </Button>
            </CardFooter>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

