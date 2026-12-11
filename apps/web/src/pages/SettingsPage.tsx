import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowUpRight,
  Database,
  GitMerge,
  Globe,
  Heart,
  LogOut,
  Package,
  Palette,
  RefreshCw,
  Settings,
  Tags,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import type { HealthResponse } from '@baixometro/shared-types';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { cn } from '../lib/utils';

const APP_VERSION = 'v0.1.0';

export default function SettingsPage() {
  const { user, isAuthenticated, logout, updateUser, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [catCount, setCatCount] = useState<number | null>(null);
  const [prodCount, setProdCount] = useState<number | null>(null);
  const [updatingShare, setUpdatingShare] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(true);

  const checkSystemHealth = useCallback(() => {
    setCheckingHealth(true);
    api
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth(null))
      .finally(() => setCheckingHealth(false));
  }, []);

  useEffect(() => {
    checkSystemHealth();
  }, [checkSystemHealth]);

  useEffect(() => {
    api
      .getCategories()
      .then((cats) => setCatCount(cats.length))
      .catch(() => {});
    if (isAuthenticated) {
      api
        .getProducts()
        .then((prods) => setProdCount(prods.length))
        .catch(() => {});
    } else {
      setProdCount(0);
    }
  }, [isAuthenticated]);

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const handleToggleShareData = async () => {
    if (!isAuthenticated || !user) {
      openAuthModal({ defaultTab: 'register' });
      return;
    }

    setUpdatingShare(true);
    try {
      const updated = await api.updateUserSettings({
        share_data: !user.share_data,
      });
      updateUser(updated);
    } catch {
      // mantém estado atual em caso de falha
    } finally {
      setUpdatingShare(false);
    }
  };

  const isSharing = Boolean(user?.share_data);
  const isSystemOnline = health?.status === 'ok';
  const isDatabaseConnected =
    health?.database === 'connected' || health?.database === 'ok';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="flex flex-col gap-4"
    >
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-[#10b981]" />
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            Ajustes e Dados
          </h1>
        </div>
        <p className="mt-1 text-sm text-zinc-300">
          Gerencie sua conta, compartilhamento de preços, produtos padronizados e categorias
        </p>
      </div>

      {/* Card da Conta (Logado ou Visitante) */}
      <Card className="border-[#27272a] bg-[#121215]/90">
        <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#10b981]/30 bg-[#10b981]/15 text-[#10b981]">
              <UserIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold text-zinc-100">
                  {isAuthenticated
                    ? user?.name || 'Usuário Autenticado'
                    : 'Modo Visitante'}
                </p>
                <Badge
                  variant={isAuthenticated ? 'default' : 'secondary'}
                  className="text-xs"
                >
                  {isAuthenticated ? 'Conectado' : 'Visitante'}
                </Badge>
              </div>
              <p className="truncate text-sm text-zinc-300">
                {isAuthenticated
                  ? user?.email || 'Conta protegida'
                  : 'Crie uma conta gratuita para salvar seus cupons e histórico'}
              </p>
            </div>
          </div>

          {isAuthenticated ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              className="border-red-500/30 bg-red-500/10 text-red-300 hover:border-red-500/50 hover:bg-red-500/20 hover:text-red-200"
            >
              <LogOut className="h-4 w-4" />
              <span>Sair da Conta</span>
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => openAuthModal({ defaultTab: 'register' })}
            >
              <UserPlus className="h-4 w-4" />
              <span>Criar Conta / Entrar</span>
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Card de Compartilhamento Anônimo */}
      <Card className="border-[#10b981]/30 bg-gradient-to-r from-[#10b981]/10 via-[#121215] to-[#121215]">
        <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#10b981]/30 bg-[#10b981]/15 text-[#10b981]">
              <Globe className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-zinc-100">
                  Compartilhar meus preços de forma anônima
                </p>
                <Badge
                  variant={isSharing ? 'default' : 'secondary'}
                  className="text-xs"
                >
                  {isSharing ? 'Ativado' : 'Desativado'}
                </Badge>
              </div>
              <p className="text-sm text-zinc-300">
                Ajude outros moradores a encontrar os menores preços nos mercados da sua região. Seus dados pessoais nunca são exibidos.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isSharing}
            aria-label="Compartilhar meus preços de forma anônima"
            disabled={updatingShare}
            onClick={() => {
              handleToggleShareData().catch(() => {});
            }}
            className={cn(
              'inline-flex min-h-[44px] min-w-[52px] shrink-0 cursor-pointer items-center justify-center rounded-xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981]',
              updatingShare && 'opacity-60',
            )}
          >
            <span
              className={cn(
                'relative inline-flex h-7 w-12 items-center rounded-full border transition-colors',
                isSharing
                  ? 'border-[#10b981] bg-[#10b981]'
                  : 'border-[#27272a] bg-[#09090b]',
              )}
            >
              <span
                className={cn(
                  'inline-block h-5 w-5 transform rounded-full transition-transform',
                  isSharing
                    ? 'translate-x-6 bg-[#052e16]'
                    : 'translate-x-1 bg-zinc-400',
                )}
              />
            </span>
          </button>
        </CardContent>
      </Card>

      {/* Cards de Navegação de Configurações */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Link to="/settings/products" className="group block">
          <Card className="h-full transition-all duration-150 group-hover:border-[#10b981]/50 group-hover:bg-[#18181b]/90">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#10b981]/30 bg-[#10b981]/15 text-[#10b981]">
                <Package className="h-5 w-5" />
              </div>
              <div className="flex items-center gap-2">
                {prodCount !== null && (
                  <Badge variant="default">
                    {prodCount} {prodCount === 1 ? 'produto' : 'produtos'}
                  </Badge>
                )}
                <ArrowUpRight className="h-4 w-4 text-zinc-500 transition-all group-hover:translate-x-0.5 group-hover:text-[#10b981]" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <CardTitle className="text-base group-hover:text-white">
                Produtos Padronizados
              </CardTitle>
              <CardDescription className="text-sm text-zinc-300">
                Edite nomes, marcas e códigos de barras, ou junte produtos repetidos mantendo todo o histórico de preços.
              </CardDescription>
              <div className="flex items-center gap-1.5 pt-1 text-sm font-medium text-[#10b981]">
                <GitMerge className="h-4 w-4" />
                <span>Abrir catálogo de produtos</span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/settings/categories" className="group block">
          <Card className="h-full transition-all duration-150 group-hover:border-[#10b981]/50 group-hover:bg-[#18181b]/90">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#10b981]/30 bg-[#10b981]/15 text-[#10b981]">
                <Tags className="h-5 w-5" />
              </div>
              <div className="flex items-center gap-2">
                {catCount !== null && (
                  <Badge variant="secondary">
                    {catCount} {catCount === 1 ? 'categoria' : 'categorias'}
                  </Badge>
                )}
                <ArrowUpRight className="h-4 w-4 text-zinc-500 transition-all group-hover:translate-x-0.5 group-hover:text-[#10b981]" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <CardTitle className="text-base group-hover:text-white">
                Categorias de Compra
              </CardTitle>
              <CardDescription className="text-sm text-zinc-300">
                Crie novas categorias, personalize cores e ícones ou remova categorias que não utiliza.
              </CardDescription>
              <div className="flex items-center gap-1.5 pt-1 text-sm font-medium text-[#10b981]">
                <Palette className="h-4 w-4" />
                <span>Gerenciar categorias</span>
              </div>
            </CardContent>
          </Card>
        </Link>

        {/* Card 3: Apoie o Baixômetro (Doações / Open Source) */}
        <Link to="/settings/support" className="group block sm:col-span-2">
          <Card className="border-[#10b981]/30 bg-gradient-to-r from-[#10b981]/10 via-[#121215] to-[#121215] transition-all duration-150 group-hover:border-[#10b981]/60 group-hover:bg-[#18181b]/90">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#10b981]/30 bg-[#10b981]/15 text-[#10b981]">
                <Heart className="h-5 w-5 fill-[#10b981]/20" />
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="default">Open Source</Badge>
                <ArrowUpRight className="h-4 w-4 text-zinc-500 transition-all group-hover:translate-x-0.5 group-hover:text-[#10b981]" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <CardTitle className="text-base group-hover:text-white">
                Apoie o Baixômetro
              </CardTitle>
              <CardDescription className="text-sm text-zinc-300">
                O Baixômetro é 100% gratuito e de código aberto. Contribua via Pix, GitHub Sponsors ou Ko-fi para ajudar na evolução do projeto.
              </CardDescription>
              <div className="flex items-center gap-1.5 pt-1 text-sm font-medium text-[#10b981]">
                <Heart className="h-4 w-4" />
                <span>Apoiar projeto</span>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Seção Técnica (Divulgação Progressiva): Sobre o sistema */}
      <Card className="border-[#27272a] bg-[#121215]/90">
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#27272a] bg-[#09090b] text-[#10b981]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base text-zinc-100">
                Sobre o sistema
              </CardTitle>
              <CardDescription className="text-sm text-zinc-300">
                Status técnico do serviço e versão do aplicativo
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={checkSystemHealth}
            disabled={checkingHealth}
            className="h-11 min-h-[44px] w-full gap-2 sm:w-auto"
          >
            <RefreshCw className={cn('h-4 w-4', checkingHealth && 'animate-spin')} />
            <span>Verificar status</span>
          </Button>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div
            role="status"
            aria-label={
              checkingHealth
                ? 'Verificando servidor'
                : isSystemOnline
                  ? 'API online'
                  : 'API offline'
            }
            className="flex items-center justify-between rounded-xl border border-[#27272a] bg-[#09090b] p-3.5"
          >
            <span className="text-sm text-zinc-300">Servidor (API)</span>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full',
                  checkingHealth
                    ? 'bg-zinc-500'
                    : isSystemOnline
                      ? 'bg-[#10b981] shadow-[0_0_8px_#10b981]'
                      : 'bg-red-500 shadow-[0_0_8px_#ef4444]',
                )}
              />
              <span>
                {checkingHealth ? 'Verificando...' : isSystemOnline ? 'Online' : 'Offline'}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#27272a] bg-[#09090b] p-3.5">
            <span className="inline-flex items-center gap-1.5 text-sm text-zinc-300">
              <Database className="h-4 w-4 text-zinc-400" />
              <span>Banco</span>
            </span>
            <span className="text-sm font-semibold text-zinc-100">
              {checkingHealth
                ? 'Verificando...'
                : isDatabaseConnected
                  ? 'Conectado'
                  : 'Indisponível'}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#27272a] bg-[#09090b] p-3.5">
            <span className="text-sm text-zinc-300">Versão</span>
            <span className="font-mono text-sm font-semibold text-emerald-400">
              {APP_VERSION}
            </span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
