import { lazy, type ComponentType } from 'react';

const CHUNK_ERROR_PATTERN =
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Cannot read properties of undefined \(reading ['"]default['"]\)/i;

type LazyModule = { default: ComponentType };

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

function validateModule(module: LazyModule | null | undefined): LazyModule {
  // Em vez de deixar o React quebrar ao ler `.default` de um módulo incompleto,
  // transformamos isso na mesma falha recuperável de um arquivo que não chegou.
  if (!module || typeof module.default !== 'function') {
    throw new ChunkLoadError('O arquivo da tela chegou incompleto.');
  }
  return module;
}

/**
 * Carrega uma tela sob demanda e tenta de novo uma vez quando o arquivo da tela
 * não chega (rede instável ou versão anterior presa no cache do navegador).
 * Sem isso, o React guarda a falha e a rota fica morta até recarregar a página.
 */
export function lazyWithRetry(factory: () => Promise<LazyModule>) {
  return lazy(async () => {
    try {
      return validateModule(await factory());
    } catch (error) {
      if (!isChunkLoadError(error)) throw error;

      await new Promise((resolve) => setTimeout(resolve, 250));

      try {
        return validateModule(await factory());
      } catch (retryError) {
        if (!isChunkLoadError(retryError)) throw retryError;
        const message =
          retryError instanceof Error ? retryError.message : String(retryError);
        throw new ChunkLoadError(message);
      }
    }
  });
}
