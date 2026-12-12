import { Suspense } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Loader2,
  PlusCircle,
  ReceiptText,
  Settings,
  TrendingDown,
  UserPlus,
} from 'lucide-react';
import AuthModal from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeToggle } from './components/ThemeToggle';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Button } from './components/ui/button';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { cn } from './lib/utils';

const DashboardPage = lazyWithRetry(() => import('./pages/DashboardPage'));
const LoginPage = lazyWithRetry(() => import('./pages/LoginPage'));
const ReceiptsPage = lazyWithRetry(() => import('./pages/ReceiptsPage'));
const ReceiptDetailPage = lazyWithRetry(() => import('./pages/ReceiptDetailPage'));
const NewReceiptPage = lazyWithRetry(() => import('./pages/NewReceiptPage'));
const ProductHistoryPage = lazyWithRetry(() => import('./pages/ProductHistoryPage'));
const SettingsPage = lazyWithRetry(() => import('./pages/SettingsPage'));
const SettingsCategoriesPage = lazyWithRetry(() => import('./pages/SettingsCategoriesPage'));
const SettingsProductsPage = lazyWithRetry(() => import('./pages/SettingsProductsPage'));
const SettingsSupportPage = lazyWithRetry(() => import('./pages/SettingsSupportPage'));

function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

const NAV_ITEMS = [
  { to: '/', label: 'Início', icon: LayoutDashboard, end: true },
  { to: '/receipts', label: 'Histórico', icon: ReceiptText, end: true },
  { to: '/receipts/new', label: 'Nova Nota', icon: PlusCircle, end: false },
  { to: '/settings', label: 'Ajustes', icon: Settings, end: false },
];

function isNavItemActive(pathname: string, to: string, end: boolean) {
  if (end) {
    if (to === '/' && pathname.startsWith('/products/')) return true;
    if (
      to === '/receipts' &&
      pathname.startsWith('/receipts/') &&
      pathname !== '/receipts/new'
    ) {
      return true;
    }
    return pathname === to;
  }
  return pathname.startsWith(to);
}

function BottomNav() {
  const { pathname } = useLocation();

  if (pathname === '/login') {
    return null;
  }

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-background/95 px-4 pt-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      aria-label="Navegação principal"
    >
      <div className="mx-auto grid w-full max-w-3xl grid-cols-4 gap-2 pb-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.to, item.end);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={cn(
                'relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs font-medium transition-colors',
                active
                  ? 'text-primary'
                  : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
              )}
            >
              {active && (
                <motion.span
                  layoutId="bottom-nav-indicator"
                  className="absolute inset-0 rounded-xl border border-primary/30 bg-primary/12"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <Icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const { isAuthenticated, openAuthModal } = useAuth();

  const showDesktopNav = pathname !== '/login';

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl lg:max-w-6xl flex-col px-4 pb-28 md:pb-12 gap-5">
      <AuthModal />

      <div className="sticky top-0 z-20 -mx-4 bg-background/95 px-4 pt-3 pb-1 backdrop-blur-sm">
        <header className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card/95 px-3 sm:px-4 py-2 backdrop-blur-md shadow-sm">
        <Link to="/" className="inline-flex min-h-[44px] shrink-0 items-center gap-2 sm:gap-2.5 py-1 min-w-0">
          <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 border border-primary/30 text-primary">
            <TrendingDown className="h-4 w-4 stroke-[2.25]" />
          </div>
          <span className="text-[15px] sm:text-base font-bold tracking-tight text-foreground whitespace-nowrap">
            Baixômetro
          </span>
        </Link>

        {showDesktopNav && (
          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Navegação principal"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(pathname, item.to, item.end);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 lg:px-3 text-xs lg:text-sm font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'border-primary/30 bg-primary/12 text-primary'
                      : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          {!isAuthenticated && (
            <Button
              type="button"
              size="default"
              variant="secondary"
              aria-label="Entrar ou criar conta"
              title="Entrar ou criar conta"
              onClick={() => openAuthModal({ defaultTab: 'register' })}
              className="h-11 min-h-[44px] shrink-0 gap-1.5 px-2.5 sm:px-3 text-xs sm:text-sm font-medium whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4 shrink-0 text-primary" />
              <span>Entrar</span>
            </Button>
          )}

          <Link
            to="/settings"
            aria-label="Ajustes"
            title="Abrir ajustes e configurações"
            className={cn(
              'inline-flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-foreground whitespace-nowrap transition-colors hover:border-primary/40 hover:text-primary',
              'hidden sm:inline-flex md:hidden',
            )}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Ajustes</span>
          </Link>
        </div>
      </header>
      </div>

      <main className="flex-1">
        {/* A tela de erro fica dentro do app e reinicia ao trocar de rota:
            um pedaço de código que falhou não prende a pessoa na tela morta. */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<DashboardPage />} />
              <Route path="/receipts" element={<ReceiptsPage />} />
              <Route path="/receipts/new" element={<NewReceiptPage />} />
              <Route path="/receipts/:id" element={<ReceiptDetailPage />} />
              <Route path="/products/:id" element={<ProductHistoryPage />} />
              <Route path="/products/:id/history" element={<ProductHistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/settings/categories" element={<SettingsCategoriesPage />} />
              <Route path="/settings/products" element={<SettingsProductsPage />} />
              <Route path="/settings/support" element={<SettingsSupportPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>

      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
