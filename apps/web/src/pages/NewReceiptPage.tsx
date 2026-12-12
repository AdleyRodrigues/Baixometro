import { Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  FileUp,
  KeyRound,
  Loader2,
  MapPin,
  PencilLine,
  Plus,
  QrCode,
  Sparkles,
  Store,
} from 'lucide-react';
import { lazyWithRetry } from '../lib/lazyWithRetry';

// Carrega o leitor de QR Code (html5-qrcode) só quando a pessoa abre a câmera,
// mantendo a carga inicial leve sem fragmentar as rotas em chunks separados.
const QrScannerModal = lazyWithRetry(() => import('../components/QrScannerModal'));
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select } from '../components/ui/select';
import { cn } from '../lib/utils';

const BRAZIL_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];
import { formatCurrency } from '../format';
import { AnonymousSaveSuccessModal } from '../features/receipts/components/AnonymousSaveSuccessModal';
import { ConsentModal } from '../features/receipts/components/ConsentModal';
import { DuplicateReceiptAlertModal } from '../features/receipts/components/DuplicateReceiptAlertModal';
import { ReceiptItemRow } from '../features/receipts/components/ReceiptItemRow';
import { SefazErrorModal } from '../features/receipts/components/SefazErrorModal';
import { useNewReceipt } from '../features/receipts/hooks/useNewReceipt';

export default function NewReceiptPage() {
  const navigate = useNavigate();
  const [showOtherMethods, setShowOtherMethods] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const {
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
    consentModalOpen,
    handleConsentAccept,
    handleConsentDecline,
    handleConsentDismiss,
    anonymousSuccessModalOpen,
    setAnonymousSuccessModalOpen,
    triggerWithConsent,
    openAuthModal,
    addItem,
    removeItem,
    updateItem,
    previewTotal,
    handleQrDetected,
    handleXmlFileChange,
    handleFormSubmit,
  } = useNewReceipt();

  const isFormVisible =
    showManualForm || Boolean(accessKey) || Boolean(importedBanner) || Boolean(storeName.trim());

  return (
    <>
      {/* Modal LGPD de Consentimento Comunitário */}
      <ConsentModal
        open={consentModalOpen}
        onAccept={handleConsentAccept}
        onDecline={handleConsentDecline}
        onDismiss={handleConsentDismiss}
      />

      {/* Modal de Sucesso para Salvamento Anônimo */}
      <AnonymousSaveSuccessModal
        open={anonymousSuccessModalOpen}
        onClose={() => {
          setAnonymousSuccessModalOpen(false);
          navigate('/');
        }}
        onOpenAuth={() => openAuthModal({ defaultTab: 'register' })}
        onViewRadar={() => navigate('/')}
      />

      <DuplicateReceiptAlertModal
        open={duplicateModalOpen}
        duplicateReceipt={duplicateReceipt}
        onClose={() => setDuplicateModalOpen(false)}
      />

      <SefazErrorModal
        open={sefazErrorModalOpen}
        errorMessage={error}
        onClose={() => setSefazErrorModalOpen(false)}
        onImportXml={() => triggerWithConsent('xml')}
        onRetryQr={() => triggerWithConsent('qr')}
      />

      {scannerOpen && (
        <Suspense fallback={null}>
          <QrScannerModal
            open={scannerOpen}
            onClose={() => setScannerOpen(false)}
            onDetected={(key, qrUrl) => {
              handleQrDetected(key, qrUrl).catch(() => {});
            }}
            onRequestXmlUpload={() => triggerWithConsent('xml')}
          />
        </Suspense>
      )}

      <input
        ref={xmlInputRef}
        id="nfce-xml-upload"
        name="nfce-xml-upload"
        type="file"
        accept=".xml,text/xml,application/xml"
        onChange={handleXmlFileChange}
        className="hidden"
      />

      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        onSubmit={handleFormSubmit}
        className="flex flex-col gap-4"
      >
        {/* Passo Principal em Destaque: Ler QR Code com a câmera */}
        <Card className="border-primary/35 bg-gradient-to-br from-primary/12 via-card to-card">
          <CardContent className="flex flex-col gap-4 p-5">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight text-foreground leading-tight">
                {accessKey ? 'Revisar Cupom Importado' : 'Nova Nota Fiscal'}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {accessKey
                  ? 'Confira os produtos e preços encontrados antes de salvar.'
                  : 'Aponte a câmera para o QR Code no final do cupom fiscal. Os produtos e preços serão preenchidos automaticamente.'}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="default"
                onClick={() => triggerWithConsent('qr')}
                disabled={importing}
                className="min-h-[52px] w-full gap-2.5 px-6 text-base font-bold sm:w-auto"
              >
                {importing ? (
                  <Loader2 className="h-5 w-5 animate-spin text-primary-foreground" />
                ) : (
                  <QrCode className="h-5 w-5 text-primary-foreground" />
                )}
                <span>
                  {importing ? 'Lendo cupom fiscal...' : 'Ler QR Code da nota com a câmera'}
                </span>
              </Button>
            </div>

            <p className="text-sm text-muted-foreground">
              Mais rápido e sem precisar digitar os itens da compra.
            </p>
          </CardContent>
        </Card>

        {/* Bloco Expansível Secundário (Divulgação Progressiva): Outras formas de cadastrar */}
        <Card className="border-border bg-card/90">
          <button
            type="button"
            aria-expanded={showOtherMethods}
            onClick={() => setShowOtherMethods((prev) => !prev)}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                Outras formas de cadastrar
              </p>
              <p className="text-sm text-muted-foreground">
                Enviar arquivo do cupom ou digitar os itens à mão
              </p>
            </div>
            <ChevronDown
              className={cn(
                'h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200',
                showOtherMethods && 'rotate-180 text-primary',
              )}
            />
          </button>

          {showOtherMethods && (
            <CardContent className="flex flex-col gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                type="button"
                variant="secondary"
                onClick={() => triggerWithConsent('xml')}
                disabled={importing}
                className="min-h-[44px] w-full gap-2 text-sm sm:w-auto"
              >
                <FileUp className="h-4 w-4 text-primary" />
                <span>Importar XML</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowManualForm((prev) => !prev)}
                disabled={importing}
                className={cn(
                  'min-h-[44px] w-full gap-2 text-sm sm:w-auto',
                  isFormVisible &&
                    'border-primary/50 bg-primary/15 text-primary',
                )}
              >
                <PencilLine className="h-4 w-4 text-primary" />
                <span>{isFormVisible ? 'Formulário manual aberto' : 'Digitar manualmente'}</span>
              </Button>

              {import.meta.env.DEV && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => triggerWithConsent('sample')}
                  disabled={importing}
                  className="min-h-[44px] w-full text-sm text-muted-foreground hover:text-foreground sm:w-auto"
                >
                  <Sparkles className="h-4 w-4 text-muted-foreground" />
                  <span>Testar cupom exemplo (dev)</span>
                </Button>
              )}
            </CardContent>
          )}
        </Card>

        {/* Indicador de carregamento / consulta ao portal oficial */}
        {importing && (
          <div className="flex items-center gap-3 rounded-xl border border-primary/35 bg-primary/10 p-3.5 text-sm text-primary animate-pulse">
            <Loader2 className="h-5 w-5 animate-spin text-primary shrink-0" />
            <div>
              <p className="font-semibold text-foreground">Consultando os itens do cupom fiscal...</p>
              <p className="text-muted-foreground">Aguardando resposta do portal oficial (até 20 segundos)</p>
            </div>
          </div>
        )}

        {/* Banner de Sucesso na Importação */}
        {importedBanner && (
          <div className="flex items-start gap-2.5 rounded-xl border border-primary/35 bg-primary/10 p-3.5 text-sm text-primary">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{importedBanner}</span>
          </div>
        )}

        {/* Erro / Sugestão de Fallback */}
        {error && (
          <div className="space-y-3 rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-destructive">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span className="font-medium">{error}</span>
            </div>

            {suggestXmlFallback && (
              <div className="space-y-2.5 border-t border-red-500/25 pt-3">
                <p className="text-foreground">
                  <strong>Dica:</strong> Se o portal oficial estiver fora do ar agora, você pode
                  enviar o arquivo <strong>.xml</strong> do cupom fiscal ou preencher os itens à mão:
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => triggerWithConsent('xml')}
                    disabled={importing}
                  >
                    <FileUp className="h-4 w-4" />
                    <span>Importar XML</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowManualForm(true)}
                  >
                    <PencilLine className="h-4 w-4" />
                    <span>Digitar manualmente</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {isFormVisible && (
          <>
            {/* Card 1: Dados Gerais da Nota */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold text-foreground">
                  Dados do Estabelecimento
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  Identificação do supermercado ou loja emissora
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="receipt-store-name" className="text-sm font-medium text-foreground">
                    Supermercado / Estabelecimento *
                  </label>
                  <div className="relative">
                    <Store className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="receipt-store-name"
                      name="receipt-store-name"
                      type="text"
                      placeholder="Ex: Supermercado Guará"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="receipt-issued-date" className="text-sm font-medium text-foreground">
                    Data da Compra *
                  </label>
                  <Input
                    id="receipt-issued-date"
                    name="receipt-issued-date"
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="receipt-store-city" className="text-sm font-medium text-foreground">
                    Cidade do Estabelecimento
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="receipt-store-city"
                      name="receipt-store-city"
                      type="text"
                      placeholder={
                        storeCnpj
                          ? 'Automático pelo CNPJ (ou informe a cidade)'
                          : 'Ex: Fortaleza'
                      }
                      value={storeCity}
                      onChange={(e) => setStoreCity(e.target.value)}
                      className="pl-9 text-base sm:text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="receipt-store-state" className="text-sm font-medium text-foreground">
                    Estado (UF)
                  </label>
                  <Select
                    id="receipt-store-state"
                    name="receipt-store-state"
                    wrapperClassName="w-full"
                    className="bg-background text-left"
                    value={storeState}
                    onChange={(e) => setStoreState(e.target.value)}
                  >
                    {BRAZIL_STATES.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </Select>
                </div>

                {accessKey && (
                  <div className="col-span-full space-y-1.5 rounded-lg border border-border bg-secondary/50 p-3">
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <KeyRound className="h-4 w-4 text-primary" />
                      <span className="font-semibold text-foreground">Código do Cupom Fiscal:</span>
                    </div>
                    <p className="font-mono text-xs break-all text-primary">{accessKey}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Card 2: Itens da Nota */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    Itens da Compra
                  </CardTitle>
                  <CardDescription className="text-sm text-muted-foreground">
                    Produtos registrados neste cupom fiscal
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={addItem}
                  className="gap-1.5 text-sm shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Adicionar Item</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {items.map((item, idx) => (
                  <ReceiptItemRow
                    key={item.key}
                    item={item}
                    index={idx}
                    totalItems={items.length}
                    categories={categories}
                    products={products}
                    onUpdate={updateItem}
                    onRemove={removeItem}
                  />
                ))}
              </CardContent>
            </Card>

            {/* Card 3: Total & Salvar */}
            <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-card to-card">
              <CardContent className="flex flex-col items-stretch justify-between gap-4 p-4 sm:flex-row sm:items-center">
                <div>
                  <span className="text-sm text-muted-foreground">Valor Total Calculado</span>
                  <div className="text-2xl font-bold tracking-tight text-primary">
                    {formatCurrency(previewTotal)}
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {items.length} {items.length === 1 ? 'item' : 'itens'} no cupom
                  </span>
                </div>

                <div className="flex gap-2.5">
                  <Link
                    to="/"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-secondary px-4 text-sm font-medium text-foreground hover:bg-accent"
                  >
                    Voltar
                  </Link>

                  <Button type="submit" disabled={submitting}>
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-primary-foreground" />
                        <span>Salvando...</span>
                      </>
                    ) : (
                      <span>Salvar Cupom Fiscal</span>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </motion.form>
    </>
  );
}
