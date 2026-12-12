import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

function getInitials(name: string | undefined, email: string | undefined) {
  const cleanName = (name ?? '').trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  return (email ?? '?').slice(0, 2).toUpperCase();
}

function getFirstName(name: string | undefined, email: string | undefined) {
  const cleanName = (name ?? '').trim();
  if (cleanName) {
    return cleanName.split(/\s+/)[0];
  }
  return (email ?? '').split('@')[0];
}

/**
 * Indicador de conta conectada do cabeçalho.
 * Mostra apenas as iniciais entre 768px e 1023px para não apertar a barra;
 * a partir de 1024px acrescenta o primeiro nome. Sem sessão, não renderiza nada
 * e o botão "Entrar" continua aparecendo no lugar.
 */
export function AccountMenu() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    // O foco entra no primeiro item ao abrir. Sem isso, o Tab continua
    // andando pelo conteúdo atrás do menu, que fica aberto sem ninguém nele.
    const firstItem = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
    firstItem?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    // Se o foco sair do menu (Tab até o fim, por exemplo), fecha e devolve
    // a navegação para o resto da página.
    const handleFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (next && containerRef.current?.contains(next)) return;
      setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    const container = containerRef.current;
    container?.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      container?.removeEventListener('focusout', handleFocusOut);
    };
  }, [open]);

  if (!user) {
    return null;
  }

  const initials = getInitials(user.name, user.email);
  const firstName = getFirstName(user.name, user.email);
  const accountLabel = `Conta conectada: ${user.name || user.email} (${user.email})`;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={accountLabel}
        title={accountLabel}
        className={cn(
          'inline-flex h-11 min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
          'sm:gap-2 lg:rounded-lg lg:pl-1.5 lg:pr-3 lg:text-sm',
        )}
      >
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/15 text-[11px] font-bold text-primary">
          {initials}
          <span
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500"
            aria-hidden="true"
          />
        </span>
        <span className="hidden max-w-[110px] truncate lg:inline">{firstName}</span>
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Conta conectada"
          className="absolute right-0 top-full z-30 mt-2 w-[280px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-card p-2 text-card-foreground shadow-lg"
        >
          <div className="px-2 py-1.5">
            <p className="truncate text-sm font-semibold">{user.name || 'Conta conectada'}</p>
            <p className="truncate text-xs text-muted-foreground" title={user.email}>
              {user.email}
            </p>
          </div>
          <div className="my-1 h-px bg-border" aria-hidden="true" />
          <Link
            to="/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <Settings className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            Minha conta e Ajustes
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/50"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            Sair da conta
          </button>
        </div>
      )}
    </div>
  );
}
