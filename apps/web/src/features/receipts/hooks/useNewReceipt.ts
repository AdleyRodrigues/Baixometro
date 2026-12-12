import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type {
  Category,
  ImportedReceipt,
  Product,
  ReceiptDetail,
} from '@baixometro/shared-types';
import { api, ApiError } from '../../../api';
import { useAuth } from '../../../context/AuthContext';
import { getErrorMessage } from '../../../lib/errorMessages';
import { SAMPLE_CEARA_NFCE_XML } from '../constants';
import { hasUserConsented } from '../components/ConsentModal';
import type { DraftItem } from '../types';
import {
  createEmptyDraftItem,
  isoToLocalDate,
  isValidDateInput,
  issuedDateToIso,
  mapPreviewToDraftItems,
  parseReceiptFormItems,
  todayLocalISO,
} from '../utils';

export { SAMPLE_CEARA_NFCE_XML, todayLocalISO, isoToLocalDate };

/**
 * Erro de leitura do XML em frase de gente: nunca repassa o texto cru do
 * leitor de arquivos (linha, coluna, tag) para a tela.
 */
function describeXmlImportError(err: unknown): string {
  if (err instanceof ApiError) {
    const known =
      err.code.startsWith('RECEIPT_XML') ||
      err.code.startsWith('SEFAZ') ||
      err.code === 'NETWORK_TIMEOUT' ||
      err.code === 'NETWORK_DISCONNECTED';
    if (known) {
      const desc = getErrorMessage(err.code);
      return `${desc.message} ${desc.action ?? ''}`.trim();
    }
  }
  return 'Não foi possível ler este arquivo XML. Confira se ele é o arquivo oficial do cupom fiscal (NFC-e), baixado no site da SEFAZ, e tente de novo.';
}

export function useNewReceipt() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, openAuthModal } = useAuth();
  const xmlInputRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeName, setStoreName] = useState('');
  const [storeCnpj, setStoreCnpj] = useState<string | undefined>(undefined);
  const [storeCity, setStoreCity] = useState('Fortaleza');
  const [storeState, setStoreState] = useState('CE');
  const [accessKey, setAccessKey] = useState<string | undefined>(undefined);
  const [issuedDate, setIssuedDate] = useState(todayLocalISO);
  const [items, setItems] = useState<DraftItem[]>([createEmptyDraftItem(1)]);
  const [nextKey, setNextKey] = useState(2);
  const [isReviewingFreshImport, setIsReviewingFreshImport] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestXmlFallback, setSuggestXmlFallback] = useState(false);
  const [importedBanner, setImportedBanner] = useState<string | null>(null);

  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [duplicateReceipt, setDuplicateReceipt] = useState<ReceiptDetail | null>(null);
  const [sefazErrorModalOpen, setSefazErrorModalOpen] = useState(false);

  // Estados de Consentimento (exibido apenas antes do envio final) e Salvamento Anônimo
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const pendingSubmitItemsRef = useRef<ReturnType<typeof parseReceiptFormItems> | null>(null);
  const [anonymousSuccessModalOpen, setAnonymousSuccessModalOpen] = useState(false);
  const [savedReceiptDetail, setSavedReceiptDetail] = useState<ReceiptDetail | null>(null);

  useEffect(() => {
    api.getCategories().then(setCategories).catch(() => {});
    if (isAuthenticated) {
      api.getProducts().then(setProducts).catch(() => {});
    }
  }, [isAuthenticated]);

  const handleDuplicateConflict = useCallback(
    async (err: ApiError) => {
      setScannerOpen(false);
      setImporting(false);
      setSubmitting(false);

      if (err.existingReceipt) {
        setDuplicateReceipt(err.existingReceipt);
        setDuplicateModalOpen(true);
        return;
      }

      if (err.existingReceiptId) {
        try {
          const detail = await api.getReceipt(err.existingReceiptId);
          setDuplicateReceipt(detail);
          setDuplicateModalOpen(true);
          return;
        } catch {
          // fallback
        }
      }

      setError(err.message || 'Esta nota fiscal já foi registrada anteriormente no histórico.');
    },
    [],
  );

  const populateFromPreview = useCallback(
    (preview: ImportedReceipt, productCatalog: Product[]) => {
      setStoreName(preview.store_name);
      setStoreCnpj(preview.store_cnpj ?? undefined);
      if (preview.store_city) {
        setStoreCity(preview.store_city);
      } else if (preview.store_cnpj) {
        setStoreCity('');
      }
      if (preview.store_state) {
        setStoreState(preview.store_state);
      }
      setAccessKey(preview.access_key || undefined);
      setIssuedDate(isoToLocalDate(preview.issued_at));

      const mapped = mapPreviewToDraftItems(preview.items, productCatalog);
      setItems(mapped.length > 0 ? mapped : [createEmptyDraftItem(1)]);
      setNextKey(mapped.length + 1);
      setIsReviewingFreshImport(false);
      setSuggestXmlFallback(false);
      setImportedBanner(
        'Nota lida com sucesso! Revise os itens e valores abaixo e clique em Salvar Nota.',
      );
    },
    [],
  );

  const handleQrDetected = useCallback(
    async (detectedKey: string, qrUrl?: string) => {
      setScannerOpen(false);
      setImporting(true);
      setError(null);
      setSuggestXmlFallback(false);
      setImportedBanner(null);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, 20000);

      try {
        const preview = await api.previewReceipt(
          {
            access_key: detectedKey,
            qr_url: qrUrl,
          },
          { signal: controller.signal },
        );
        clearTimeout(timeoutId);

        const latestProducts = isAuthenticated
          ? await api.getProducts().catch(() => products)
          : products;
        if (isAuthenticated) {
          setProducts(latestProducts);
        }
        populateFromPreview(preview, latestProducts);
        navigate('/receipts/new', { replace: true });
      } catch (err: unknown) {
        clearTimeout(timeoutId);

        if (err instanceof ApiError && err.status === 409) {
          await handleDuplicateConflict(err);
          return;
        }

        const isTimeout =
          (err instanceof DOMException && err.name === 'AbortError') ||
          (err instanceof Error && err.name === 'AbortError');
        const is422 = err instanceof ApiError && err.status === 422;

        let message =
          'Não foi possível ler o QR Code (SEFAZ instável). Você pode tentar novamente ou importar o XML da nota.';

        if (isTimeout) {
          message =
            'Tempo limite de 20 segundos atingido ao consultar a SEFAZ. O portal fiscal pode estar instável ou sobrecarregado.';
        } else if (err instanceof ApiError && err.message) {
          message = err.message;
        } else if (err instanceof Error && err.message) {
          message = err.message;
        }

        setError(message);
        setSuggestXmlFallback(true);

        if (isTimeout || is422) {
          setSefazErrorModalOpen(true);
        }
      } finally {
        setImporting(false);
      }
    },
    [handleDuplicateConflict, isAuthenticated, navigate, populateFromPreview, products],
  );

  const importXmlFileObject = useCallback(
    async (file: File) => {
      setImporting(true);
      setError(null);
      setSuggestXmlFallback(false);
      setImportedBanner(null);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, 20000);

      try {
        const preview = await api.previewReceiptXml(file, { signal: controller.signal });
        clearTimeout(timeoutId);

        const latestProducts = isAuthenticated
          ? await api.getProducts().catch(() => products)
          : products;
        if (isAuthenticated) {
          setProducts(latestProducts);
        }
        populateFromPreview(preview, latestProducts);
        navigate('/receipts/new', { replace: true });
      } catch (err: unknown) {
        clearTimeout(timeoutId);

        if (err instanceof ApiError && err.status === 409) {
          await handleDuplicateConflict(err);
          return;
        }
        setError(describeXmlImportError(err));
        setSuggestXmlFallback(true);
      } finally {
        setImporting(false);
      }
    },
    [handleDuplicateConflict, isAuthenticated, navigate, populateFromPreview, products],
  );

  const handleXmlFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    importXmlFileObject(file).catch(() => {});
    e.target.value = '';
  };

  const executeSampleXmlImport = useCallback(() => {
    const sampleFile = new File([SAMPLE_CEARA_NFCE_XML], 'nfce-ceara-exemplo.xml', {
      type: 'application/xml',
    });
    importXmlFileObject(sampleFile).catch(() => {});
  }, [importXmlFileObject]);

  // Executa ações de leitura/importação imediatamente, sem bloquear o primeiro toque
  const executeAction = useCallback(
    (action: 'qr' | 'xml' | 'sample') => {
      if (action === 'qr') {
        setScannerOpen(true);
      } else if (action === 'xml') {
        xmlInputRef.current?.click();
      } else if (action === 'sample') {
        executeSampleXmlImport();
      }
    },
    [executeSampleXmlImport],
  );

  const triggerWithConsent = useCallback(
    (action: 'qr' | 'xml' | 'sample') => {
      executeAction(action);
    },
    [executeAction],
  );

  const handleConsentDismiss = useCallback(() => {
    setConsentModalOpen(false);
    pendingSubmitItemsRef.current = null;
  }, []);

  // Se URL tem ?scan=1 (ex: clicou no FAB do Dashboard)
  const handledScanParamRef = useRef<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('scan') !== '1') {
      handledScanParamRef.current = null;
      return;
    }
    // Abre o leitor uma única vez por endereço. Sem esta trava, o leitor
    // reabre sozinho quando o login ou os produtos terminam de carregar.
    if (handledScanParamRef.current === location.search) return;
    handledScanParamRef.current = location.search;
    triggerWithConsent('qr');
  }, [location.search, triggerWithConsent]);

  const addItem = () => {
    setItems((prev) => [...prev, createEmptyDraftItem(nextKey)]);
    setNextKey((k) => k + 1);
  };

  const removeItem = (key: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.key !== key) : prev));
  };

  const updateItem = (
    key: number,
    field: keyof Omit<DraftItem, 'key' | 'gtin'>,
    value: string,
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: value } : item)),
    );
  };

  const previewTotal = items.reduce((acc, item) => {
    const qty = Number.parseFloat(item.quantity.replace(',', '.'));
    const price = Number.parseFloat(item.unit_price.replace(',', '.'));
    if (Number.isFinite(qty) && Number.isFinite(price) && qty > 0 && price >= 0) {
      return acc + qty * price;
    }
    return acc;
  }, 0);

  const persistReceiptPayload = async (
    parsedItems: ReturnType<typeof parseReceiptFormItems>,
  ) => {
    const issuedAtIso = issuedDateToIso(issuedDate);
    if (!issuedAtIso) {
      setError(
        'Informe uma data válida para a compra, no formato dia/mês/ano (por exemplo, 12/12/2026).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const trimmedCity = storeCity.trim();
      const trimmedState = storeState.trim().toUpperCase();
      const created = await api.createReceipt({
        store_name: storeName.trim(),
        store_cnpj: storeCnpj,
        store_city: trimmedCity || undefined,
        store_state: trimmedCity && trimmedState.length === 2 ? trimmedState : undefined,
        access_key: accessKey,
        replace_existing: isReviewingFreshImport ? true : undefined,
        issued_at: issuedAtIso,
        items: parsedItems,
      });

      if (!isAuthenticated) {
        setSavedReceiptDetail(created);
        setAnonymousSuccessModalOpen(true);
        return;
      }

      navigate('/receipts');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await handleDuplicateConflict(err);
        return;
      }
      setError(err instanceof Error ? err.message : 'Erro ao salvar a nota');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!storeName.trim()) {
      throw new Error('Informe o nome do supermercado.');
    }

    if (!isValidDateInput(issuedDate)) {
      throw new Error(
        'Informe uma data válida para a compra, no formato dia/mês/ano (por exemplo, 12/12/2026).',
      );
    }

    const parsedItems = parseReceiptFormItems(items);
    if (parsedItems.length === 0) {
      throw new Error('Adicione ao menos um item à nota fiscal.');
    }

    // Pede consentimento explícito apenas antes do envio final da nota
    if (!hasUserConsented()) {
      pendingSubmitItemsRef.current = parsedItems;
      setConsentModalOpen(true);
      return;
    }

    // Salva anonimamente se não estiver autenticado
    await persistReceiptPayload(parsedItems);
  };

  const handleConsentAccept = () => {
    setConsentModalOpen(false);
    const pendingItems = pendingSubmitItemsRef.current;
    pendingSubmitItemsRef.current = null;
    if (pendingItems) {
      persistReceiptPayload(pendingItems).catch(() => {});
    }
  };

  const handleConsentDecline = () => {
    setConsentModalOpen(false);
    const pendingItems = pendingSubmitItemsRef.current;
    pendingSubmitItemsRef.current = null;
    if (pendingItems) {
      persistReceiptPayload(pendingItems).catch(() => {});
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    handleSubmit(e).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Erro de validação');
    });
  };

  return {
    xmlInputRef,
    storeName,
    setStoreName,
    storeCnpj,
    storeCity,
    setStoreCity,
    storeState,
    setStoreState,
    accessKey,
    issuedDate,
    setIssuedDate,
    items,
    categories,
    products,
    scannerOpen,
    setScannerOpen,
    importing,
    submitting,
    error,
    suggestXmlFallback,
    importedBanner,
    duplicateModalOpen,
    setDuplicateModalOpen,
    duplicateReceipt,
    sefazErrorModalOpen,
    setSefazErrorModalOpen,
    // Fase 17
    consentModalOpen,
    handleConsentAccept,
    handleConsentDecline,
    handleConsentDismiss,
    anonymousSuccessModalOpen,
    setAnonymousSuccessModalOpen,
    savedReceiptDetail,
    triggerWithConsent,
    openAuthModal,
    addItem,
    removeItem,
    updateItem,
    previewTotal,
    handleQrDetected,
    handleXmlFileChange,
    handleFormSubmit,
  };
}
