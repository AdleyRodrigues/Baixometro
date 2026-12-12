import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card';
import { isChunkLoadError } from '../lib/lazyWithRetry';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

const CHUNK_RELOAD_AT_KEY = 'baixometro-chunk-reload-at';
// Se o arquivo da tela não chega, recarregar uma vez resolve (versão antiga em
// cache). A trava de 15 segundos evita recarregar em looping quando o servidor
// está realmente fora do ar.
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private autoRecoveryTried = false;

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

    if (!isChunkLoadError(error) || this.autoRecoveryTried) return;
    this.autoRecoveryTried = true;

    const now = Date.now();
    let lastReloadAt = 0;
    try {
      lastReloadAt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_AT_KEY)) || 0;
    } catch {
      lastReloadAt = 0;
    }
    if (now - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) return;

    try {
      window.sessionStorage.setItem(CHUNK_RELOAD_AT_KEY, String(now));
    } catch {
      // sem sessionStorage: segue com a recarga simples
    }
    window.location.reload();
  }

  handleReload = (): void => {
    try {
      window.sessionStorage.removeItem(CHUNK_RELOAD_AT_KEY);
    } catch {
      // sem sessionStorage: segue com a recarga simples
    }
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
        <div
          role="alert"
          aria-live="assertive"
          className="flex min-h-[70vh] items-center justify-center p-4"
        >
          <Card className="w-full max-w-md border-amber-500/25 bg-card shadow-2xl">
            <CardHeader className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-7 w-7" />
              </div>
              <CardTitle className="mt-3 text-lg font-bold text-foreground">
                Não foi possível abrir esta tela agora
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                O conteúdo desta tela não carregou completamente. Seus dados e suas notas continuam
                seguros.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="rounded-xl border border-border bg-background p-3 text-sm text-muted-foreground">
                Toque em <strong className="text-foreground">Tentar de novo</strong> para abrir a
                tela outra vez. Se o problema continuar, volte ao início e tente por lá.
              </div>
              {import.meta.env.DEV && this.state.error && (
                <details className="rounded-xl border border-border bg-background p-3 text-[11px] text-muted-foreground">
                  <summary className="cursor-pointer select-none text-muted-foreground">
                    Detalhes técnicos (visível só no modo de desenvolvimento)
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
                <span>Tentar de novo</span>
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

