import { useState } from 'react';
import { Check, ShieldCheck, X } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog';

export const CONSENT_STORAGE_KEY = 'baixometro_consent_v1';

export function hasUserConsented(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(CONSENT_STORAGE_KEY) === 'true';
}

interface ConsentModalProps {
  open: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onDismiss?: () => void;
}

export function ConsentModal({ open, onAccept, onDecline, onDismiss }: ConsentModalProps) {
  const [dontAskAgain, setDontAskAgain] = useState(true);

  const handleAccept = () => {
    if (dontAskAgain && typeof window !== 'undefined') {
      localStorage.setItem(CONSENT_STORAGE_KEY, 'true');
    }
    onAccept();
  };

  const handleDecline = () => {
    if (dontAskAgain && typeof window !== 'undefined') {
      localStorage.setItem(CONSENT_STORAGE_KEY, 'true');
    }
    onDecline();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && (onDismiss ? onDismiss() : handleDecline())}>
      <DialogContent
        className="max-w-md border-primary/25 bg-card"
        onClose={onDismiss ? onDismiss : handleDecline}
      >
        <DialogHeader>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <DialogTitle className="text-base font-semibold text-foreground">
            Compartilhar Preços com a Comunidade?
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Para ajudar outros moradores, podemos usar apenas os preços e o nome do supermercado dos
            seus cupons no Baixômetro. Nenhum dado pessoal (como seu nome ou CPF) será
            compartilhado. Você aceita?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 rounded-xl border border-border bg-background p-3.5 text-sm text-muted-foreground">
          <div className="flex items-start gap-2">
            <span className="text-primary font-bold">✓</span>
            <span>
              <strong className="text-foreground">100% Anônimo:</strong> Seus dados pessoais nunca são
              armazenados publicamente.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-primary font-bold">✓</span>
            <span>
              <strong className="text-foreground">Radar de Economia:</strong> Ajuda a apontar onde os
              produtos estão mais baratos na sua cidade.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-primary font-bold">✓</span>
            <span>
              <strong className="text-foreground">Colaborativo:</strong> Como no Waze, quanto mais
              pessoas colaboram, mais todos economizam.
            </span>
          </div>
        </div>

        <label
          htmlFor="dont-ask-again-consent"
          className="flex min-h-[44px] cursor-pointer items-center gap-2.5 select-none text-sm text-muted-foreground hover:text-foreground"
        >
          <input
            id="dont-ask-again-consent"
            type="checkbox"
            checked={dontAskAgain}
            onChange={(e) => setDontAskAgain(e.target.checked)}
            className="h-4 w-4 rounded border-border bg-secondary text-primary focus:ring-primary/30"
          />
          <span>Não perguntar novamente</span>
        </label>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            type="button"
            className="h-11 w-full justify-center gap-2 bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            onClick={handleAccept}
          >
            <Check className="h-4 w-4" />
            <span>Sim, quero colaborar</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="h-11 w-full justify-center gap-1.5 text-muted-foreground hover:text-foreground"
            onClick={handleDecline}
          >
            <X className="h-3.5 w-3.5" />
            <span>Agora não</span>
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Escolhendo "Agora não", a nota é salva só para você e não entra no Radar de Preços.
          </p>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

