import { useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { api } from '../api';

type AppMode = 'real' | 'test';

let cachedMode: AppMode | null = null;
let pendingMode: Promise<AppMode> | null = null;

/**
 * Pergunta à API em qual base ela está. A resposta fica guardada na memória da
 * página para não repetir a chamada a cada troca de rota. Se a API não
 * responder, assume-se o modo real: é melhor não mostrar a faixa do que
 * assustar quem está usando a base de verdade.
 */
function loadMode(): Promise<AppMode> {
  if (cachedMode) {
    return Promise.resolve(cachedMode);
  }
  if (!pendingMode) {
    pendingMode = api
      .getHealth()
      .then((health) => {
        const mode: AppMode = health.mode === 'test' ? 'test' : 'real';
        cachedMode = mode;
        return mode;
      })
      .catch(() => {
        pendingMode = null;
        return 'real' as const;
      });
  }
  return pendingMode;
}

/**
 * Faixa de aviso do modo teste. Só aparece quando a API confirma que está
 * usando o banco de teste. No modo real não desenha nada.
 */
export function TestModeBanner() {
  const [mode, setMode] = useState<AppMode | null>(cachedMode);

  useEffect(() => {
    let active = true;
    void loadMode().then((resolved) => {
      if (active) setMode(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  if (mode !== 'test') {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-30 mb-2 flex items-center justify-center gap-2 rounded-lg border border-amber-500/70 bg-amber-100 px-3 py-1.5 text-center text-xs font-semibold text-amber-900 shadow-sm dark:border-amber-400/60 dark:bg-amber-950 dark:text-amber-100"
    >
      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>MODO TESTE · os dados aqui não são reais</span>
    </div>
  );
}
