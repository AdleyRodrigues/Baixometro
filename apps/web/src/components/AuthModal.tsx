import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  TrendingDown,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { api } from '../api';
import { useAuth, type AuthModalTab } from '../context/AuthContext';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { cn } from '../lib/utils';

export default function AuthModal() {
  const {
    authModalOpen,
    authModalDefaultTab,
    closeAuthModal,
    completeAuthModal,
  } = useAuth();

  const [mode, setMode] = useState<AuthModalTab>(authModalDefaultTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalDefaultTab);
      setShowPassword(false);
      setError(null);
    }
  }, [authModalOpen, authModalDefaultTab]);

  const handleModeSwitch = (nextMode: AuthModalTab) => {
    setMode(nextMode);
    setShowPassword(false);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Preencha todos os campos obrigatórios.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Informe seu nome para criar a conta.');
        return;
      }
      if (password.length < 6) {
        setError('A senha deve ter pelo menos 6 caracteres.');
        return;
      }
    }

    setLoading(true);
    try {
      const response =
        mode === 'login'
          ? await api.login({ email: trimmedEmail, password })
          : await api.register({
              name: name.trim(),
              email: trimmedEmail,
              password,
            });

      await completeAuthModal(response.token, response.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível autenticar. Tente novamente.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={authModalOpen}
      onOpenChange={(open) => {
        if (!open) closeAuthModal();
      }}
    >
      <DialogContent onClose={closeAuthModal} className="max-w-md">
        <DialogHeader className="mb-3 space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
              <TrendingDown className="h-4 w-4 stroke-[2.25]" />
            </div>
            <div>
              <DialogTitle className="text-base text-foreground">
                {mode === 'login'
                  ? 'Entrar no Baixômetro'
                  : 'Crie sua conta para salvar'}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {mode === 'login'
                  ? 'Acesse seu histórico de compras e alertas de preços.'
                  : 'Salve seus cupons fiscais e acompanhe a evolução de preços.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div
          className="mb-4 grid w-full grid-cols-2 gap-1.5 rounded-xl border border-border bg-background p-1"
          role="tablist"
          aria-label="Modo de autenticação"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => handleModeSwitch('login')}
            className={cn(
              'relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors',
              mode === 'login'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Entrar</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => handleModeSwitch('register')}
            className={cn(
              'relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors',
              mode === 'register'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Criar Conta</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-1.5">
              <label
                htmlFor="modal-auth-name"
                className="block text-sm font-medium text-foreground"
              >
                Seu nome
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="modal-auth-name"
                  name="name"
                  type="text"
                  placeholder="Ex.: Adley Rodrigues"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  className="pl-10"
                  required
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="modal-auth-email"
              className="block text-sm font-medium text-foreground"
            >
              E-mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="modal-auth-email"
                name="email"
                type="email"
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="pl-10"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="modal-auth-password"
              className="block text-sm font-medium text-foreground"
            >
              Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="modal-auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder={
                  mode === 'register'
                    ? 'Mínimo de 6 caracteres'
                    : 'Sua senha secreta'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                className="pl-10 pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute top-1/2 right-0 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full font-semibold"
          >
            {loading ? (
              <span>Autenticando...</span>
            ) : mode === 'login' ? (
              <>
                <span>Entrar e Continuar</span>
                <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                <span>Criar Conta e Continuar</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <div className="flex items-center justify-center gap-1.5 pt-1 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            <span>Sua senha e sua conta são protegidas</span>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
