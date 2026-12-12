import { lazy, type ComponentType } from 'react';

const CHUNK_ERROR_PATTERN =
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Cannot read properties of undefined \(reading ['"]default['"]\)/i;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = ComponentType<any>;

type LazyModule<T extends AnyComponent> = {
  default: T,
};

const RETRY_DELAYS_MS = [250, 600];

/** Falha ao carregar o pedaço de código de uma tela (rede ou versão antiga em cache). */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof ChunkLoadError) return true;
  const message = error instanceof Error ? error.message : String(error);
  return CHUNK_ERROR_PATTERN.test(message);
}

export class ChunkLoadError extends Error {
  readonly isChunkLoadError = true;

  constructor(message: string) {
    super(message);
    this.name = 'ChunkLoadError';
  }
}

function validateModule<T extends AnyComponent>(
  module: LazyModule<T> | null | undefined,
): LazyModule<T> {
  // Em vez de deixar o React quebrar ao ler `.default` de um módulo incompleto,
  // transformamos isso na mesma falha recuperável de um arquivo que não chegou.
  if (!module || typeof module.default !== 'function') {
    throw new ChunkLoadError('O arquivo da tela chegou incompleto.');
  }
  return module;
}

/**
 * Carrega um componente sob demanda e tenta novamente com espera curta quando o
 * arquivo não chega na primeira tentativa (rede instável ou versão anterior em cache).
 */
export function lazyWithRetry<T extends AnyComponent>(
  factory: () => Promise<LazyModule<T>>,
) {
  return lazy(async () => {
    let lastError: unknown;

    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      try {
        return validateModule(await factory());
      } catch (error) {
        if (!isChunkLoadError(error)) throw error;
        lastError = error;

        const delayMs = RETRY_DELAYS_MS[attempt];
        if (delayMs !== undefined) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    const message = lastError instanceof Error ? lastError.message : String(lastError);
    throw new ChunkLoadError(message);
  });
}
