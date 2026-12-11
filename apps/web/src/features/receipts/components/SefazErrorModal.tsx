import { FileUp, RefreshCw, ServerCrash, X } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog';

interface SefazErrorModalProps {
  open: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onImportXml: () => void;
  onRetryQr?: () => void;
}

export function SefazErrorModal({
  open,
  errorMessage,
  onClose,
  onImportXml,
  onRetryQr,
}: SefazErrorModalProps) {
  const displayMessage =
    errorMessage ||
    'Não foi possível consultar o QR Code agora. Você pode tentar novamente, importar o arquivo XML do cupom ou digitar manualmente.';

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-md border-amber-500/25 bg-card">
        <DialogHeader>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400">
            <ServerCrash className="h-6 w-6" />
          </div>
          <DialogTitle className="text-base font-semibold text-foreground">
            Portal Fiscal Temporariamente Instável
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {displayMessage}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-border bg-background p-3.5 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Dica:</strong> Instabilidades no portal estadual
            acontecem com frequência. Se você tiver o arquivo <strong>.xml</strong> do cupom fiscal,
            o Baixômetro lê todos os produtos e valores na hora.
          </p>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            type="button"
            className="w-full justify-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={() => {
              onClose();
              onImportXml();
            }}
          >
            <FileUp className="h-4 w-4" />
            <span>Importar XML da Nota</span>
          </Button>

          <div className="flex w-full gap-2">
            {onRetryQr && (
              <Button
                type="button"
                variant="secondary"
                className="flex-1 justify-center gap-1.5"
                onClick={() => {
                  onClose();
                  onRetryQr();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Tentar QR Novamente</span>
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              className="flex-1 justify-center text-muted-foreground hover:text-foreground"
              onClick={onClose}
            >
              <X className="h-3.5 w-3.5" />
              <span>Digitar Manualmente</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

