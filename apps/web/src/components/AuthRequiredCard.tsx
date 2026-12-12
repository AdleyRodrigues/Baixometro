import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LogIn, Lock } from 'lucide-react';
import { SESSION_EXPIRED_KEY, useAuth } from '../context/AuthContext';
import { Button, buttonVariants } from './ui/button';
import { Card } from './ui/card';
import { cn } from '../lib/utils';

type AuthRequiredCardProps = {
  title?: string,
  description?: string,
  backTo?: string,
  backLabel?: string,
};

/**
 * Tela amigável para páginas que precisam de conta.
 * Nunca mostra mensagem técnica da API para quem está só visitando.
 */
export function AuthRequiredCard({
  title = 'Entre para ver seus dados',
  description = 'Esta área mostra informações da sua conta. Entre ou crie uma conta gratuita para continuar.',
  backTo = '/',
  backLabel = 'Voltar ao Início',
}: AuthRequiredCardProps) {
  const { openAuthModal } = useAuth();
  const [sessionExpired] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SESSION_EXPIRED_KEY) === '1';
  });

  // O aviso de sessão expirada é de uso único: depois de mostrado, não volta
  // a aparecer para quem só está visitando.
  useEffect(() => {
    if (sessionExpired) {
      localStorage.removeItem(SESSION_EXPIRED_KEY);
    }
  }, [sessionExpired]);

  const heading = sessionExpired ? 'Sessão expirada' : title;
  const body = sessionExpired
    ? 'Sua sessão expirou por segurança. Entre novamente para continuar de onde parou.'
    : description;

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{heading}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{body}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          className="min-h-[44px] gap-2"
          onClick={() => openAuthModal({ defaultTab: 'login' })}
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{sessionExpired ? 'Entrar novamente' : 'Entrar ou criar conta'}</span>
        </Button>
        <Link
          to={backTo}
          className={cn(buttonVariants({ variant: 'secondary' }), 'min-h-[44px] gap-2')}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>
      </div>
    </Card>
  );
}
