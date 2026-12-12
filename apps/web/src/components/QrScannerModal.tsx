import { ChangeEvent, useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, Camera, FileUp, QrCode, X, Zap } from 'lucide-react';
import { Button, buttonVariants } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { cn } from '../lib/utils';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (accessKey: string, qrUrl?: string) => void;
  onRequestXmlUpload?: () => void;
}

const DEMO_NFCE_URL =
  'http://nfce.sefaz.ce.gov.br/pages/ShowNFCe.html?p=23261007123456000188650010000456781000456789|2|1|1|A1B2C3';

const SCAN_CONFIG = {
  fps: 10,
  qrbox: { width: 240, height: 240 },
};

/**
 * Extrai a chave de acesso de 44 dígitos de um QR Code de NFC-e
 * (geralmente no formato `...?p=44_DIGITOS|2|1|...`) ou texto bruto.
 */
export function extractAccessKey(raw: string): string | null {
  const paramMatch = raw.match(/[?&]p=([0-9]{44})/i);
  if (paramMatch?.[1]) {
    return paramMatch[1];
  }

  const anyMatch = raw.match(/\b([0-9]{44})\b/) ?? raw.match(/([0-9]{44})/);
  return anyMatch?.[1] ?? null;
}

function getCameraErrorToken(err: unknown): string {
  if (err && typeof err === 'object') {
    const record = err as { name?: unknown; message?: unknown };
    const name = typeof record.name === 'string' ? record.name : '';
    const message = typeof record.message === 'string' ? record.message : '';
    return `${name} ${message}`.trim();
  }
  return typeof err === 'string' ? err : '';
}

function isOverconstrainedCameraError(err: unknown): boolean {
  const token = getCameraErrorToken(err);
  return /OverconstrainedError|ConstraintNotSatisfiedError|overconstrained/i.test(token);
}

function formatCameraError(err: unknown): string {
  const token = getCameraErrorToken(err);

  if (/NotAllowedError|PermissionDeniedError|Permission denied|NotAllowed/i.test(token)) {
    return 'Permissão da câmera bloqueada pelo navegador. Libere o acesso à câmera nas configurações do site ou toque em "Tirar foto do QR" abaixo.';
  }

  if (/NotFoundError|DevicesNotFoundError|Requested device not found/i.test(token)) {
    return 'Nenhuma câmera disponível foi encontrada neste dispositivo. Use "Tirar foto do QR" ou cole a chave da nota abaixo.';
  }

  if (/NotReadableError|TrackStartError|Could not start video source/i.test(token)) {
    return 'A câmera está sendo usada por outro aplicativo ou aba. Feche o outro app e tente de novo, ou use "Tirar foto do QR".';
  }

  if (/AbortError/i.test(token)) {
    return 'A abertura da câmera foi interrompida. Tente fechar e abrir o leitor novamente ou use "Tirar foto do QR".';
  }

  return 'Não foi possível abrir a câmera ao vivo agora. Use "Tirar foto do QR" ou cole a chave da nota abaixo.';
}

export default function QrScannerModal({
  open,
  onClose,
  onDetected,
  onRequestXmlUpload,
}: QrScannerModalProps) {
  const reactId = useId().replace(/:/g, '');
  const readerElementId = `qr-reader-${reactId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  // Mantém o callback sempre atual sem reiniciar a câmera a cada render do pai.
  const onDetectedRef = useRef(onDetected);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualKey, setManualKey] = useState('');
  const [scanningFile, setScanningFile] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;

    handledRef.current = false;
    setCameraError(null);
    setCameraUnavailable(false);
    setScanError(null);

    const html5QrCode = new Html5Qrcode(readerElementId);
    scannerRef.current = html5QrCode;
    const readerContainer = document.getElementById(readerElementId);
    const trackedStreams = new Set<MediaStream>();

    let cancelled = false;
    let startInFlight = false;

    const stopMediaStream = (stream: MediaStream | null | undefined) => {
      if (!stream) return;
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // faixa já encerrada
        }
      }
    };

    // Captura e (quando stopNow = true) encerra todas as faixas de mídia ligadas
    // ao container do leitor, inclusive antes de video.readyState >= 2 ou após
    // AbortError em video.play(), quando o html5-qrcode deixa isScanning = false.
    const collectAndStopContainerStreams = (stopNow: boolean) => {
      if (readerContainer) {
        const videos = readerContainer.querySelectorAll('video');
        videos.forEach((video) => {
          const src = video.srcObject;
          if (src instanceof MediaStream) {
            trackedStreams.add(src);
            if (stopNow) {
              stopMediaStream(src);
              video.srcObject = null;
            }
          }
          if (stopNow) {
            try {
              video.pause();
            } catch {
              // vídeo já pausado ou fora do documento
            }
          }
        });
      }
      if (stopNow) {
        trackedStreams.forEach((stream) => stopMediaStream(stream));
        trackedStreams.clear();
      }
    };

    const observer =
      readerContainer && typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            collectAndStopContainerStreams(cancelled);
            if (cancelled) {
              queueMicrotask(() => {
                if (cancelled) collectAndStopContainerStreams(true);
              });
            }
          })
        : null;

    observer?.observe(readerContainer!, { childList: true, subtree: true });

    // Encerra a câmera de verdade: para a leitura, libera o elemento e garante
    // stop() em todas as faixas, sem deixar transmissão viva em segundo plano.
    const stopScanner = async () => {
      collectAndStopContainerStreams(true);
      try {
        if (html5QrCode.isScanning) {
          await html5QrCode.stop();
        }
      } catch {
        // scanner já parado ou em transição
      }
      collectAndStopContainerStreams(true);
      try {
        html5QrCode.clear();
      } catch {
        // elemento já removido da tela
      }
    };

    const handleDecodedText = (decodedText: string) => {
      if (handledRef.current || cancelled) return;
      const key = extractAccessKey(decodedText);
      if (!key) {
        setScanError(
          'QR Code lido, mas não contém um código válido de 44 dígitos do cupom fiscal.',
        );
        return;
      }
      handledRef.current = true;
      const trimmed = decodedText.trim();
      const qrUrl =
        trimmed.startsWith('http://') || trimmed.startsWith('https://')
          ? trimmed
          : undefined;
      stopScanner().finally(() => {
        if (cancelled) return;
        onDetectedRef.current(key, qrUrl);
      });
    };

    const startCameraAttempt = async () => {
      if (!window.isSecureContext) {
        if (cancelled) return;
        setCameraUnavailable(true);
        setCameraError(
          `A câmera ao vivo exige conexão segura (HTTPS). No celular pela rede local, acesse https://${window.location.host} ou toque em "Tirar foto do QR" abaixo.`,
        );
        return;
      }

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        if (cancelled) return;
        setCameraUnavailable(true);
        setCameraError(
          'Este navegador não liberou acesso à câmera ao vivo. Use "Tirar foto do QR" ou cole a chave da nota abaixo.',
        );
        return;
      }

      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          SCAN_CONFIG,
          handleDecodedText,
          () => {
            // frame sem QR Code — ignorado
          },
        );
      } catch (primaryErr) {
        if (cancelled) return;

        if (isOverconstrainedCameraError(primaryErr)) {
          try {
            const cameras = await Html5Qrcode.getCameras().catch(() => []);
            const fallbackSource: string | MediaTrackConstraints =
              cameras.length > 0 ? cameras[0].id : { facingMode: 'user' };

            await html5QrCode.start(
              fallbackSource,
              SCAN_CONFIG,
              handleDecodedText,
              () => {
                // frame sem QR Code — ignorado
              },
            );
            return;
          } catch (fallbackErr) {
            if (cancelled) return;
            setCameraUnavailable(true);
            setCameraError(formatCameraError(fallbackErr));
            return;
          }
        }

        setCameraUnavailable(true);
        setCameraError(formatCameraError(primaryErr));
      }
    };

    const startCamera = async () => {
      startInFlight = true;
      try {
        await startCameraAttempt();
      } finally {
        startInFlight = false;
      }
      // Fechou o leitor (ou trocou de tela) enquanto a câmera abria (inclusive se
      // video.play() falhou com AbortError e deixou isScanning = false):
      // encerra todas as faixas agora para não deixar transmissão viva.
      if (cancelled) {
        await stopScanner();
        observer?.disconnect();
      }
    };

    startCamera().catch(() => {});

    return () => {
      cancelled = true;
      // Para imediatamente qualquer faixa já associada ao <video>, mesmo antes
      // de video.readyState >= 2 ou enquanto start() ainda não concluiu.
      collectAndStopContainerStreams(true);
      if (startInFlight) {
        // A abertura da câmera ainda está em andamento; o observer e o bloco
        // pós-tentativa acima encerram qualquer faixa que chegar depois.
        return;
      }
      observer?.disconnect();
      stopScanner().catch(() => {});
    };
  }, [open, readerElementId]);

  if (!open) return null;

  const handleManualSubmit = () => {
    const trimmed = manualKey.trim();
    const key = extractAccessKey(trimmed);
    if (!key) {
      setScanError('Informe o link ou o código válido com 44 dígitos do cupom fiscal.');
      return;
    }
    setScanError(null);
    const qrUrl =
      trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : undefined;
    onDetected(key, qrUrl);
  };

  const handleSimulateScan = () => {
    const key = extractAccessKey(DEMO_NFCE_URL);
    if (key) {
      onDetected(key, DEMO_NFCE_URL);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !scannerRef.current) return;

    setScanningFile(true);
    setScanError(null);
    try {
      if (scannerRef.current.isScanning) {
        await scannerRef.current.stop();
      }
      const decodedText = await scannerRef.current.scanFile(file, false);
      const key = extractAccessKey(decodedText);
      if (!key) {
        setScanError(
          'QR Code lido da foto, mas não contém um código válido de 44 dígitos do cupom fiscal.',
        );
        return;
      }
      const trimmed = decodedText.trim();
      const qrUrl =
        trimmed.startsWith('http://') || trimmed.startsWith('https://')
          ? trimmed
          : undefined;
      onDetected(key, qrUrl);
    } catch {
      setScanError('Não foi possível encontrar um QR Code válido nesta foto.');
    } finally {
      setScanningFile(false);
      e.target.value = '';
    }
  };

  const alertMessage = scanError ?? cameraError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ler QR Code do cupom fiscal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="w-full max-w-[460px]"
      >
        <Card className="max-h-[90dvh] overflow-y-auto border-border bg-card shadow-2xl">
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
            <div className="min-w-0 space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <QrCode className="h-4 w-4 shrink-0 text-primary" />
                <span>Ler QR Code do cupom fiscal</span>
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Aponte a câmera para o cupom fiscal ou escolha uma alternativa abaixo
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="h-11 w-11 shrink-0"
              onClick={onClose}
              aria-label="Fechar scanner"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            <div
              id={readerElementId}
              className={cn(
                'w-full overflow-hidden rounded-xl border border-border bg-background',
                cameraUnavailable ? 'hidden' : 'min-h-[240px]',
              )}
            />

            {alertMessage && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-700 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>{alertMessage}</span>
              </div>
            )}

            <label
              htmlFor="qr-image-upload"
              className={cn(
                buttonVariants({ variant: cameraUnavailable ? 'default' : 'secondary' }),
                'min-h-[44px] w-full cursor-pointer',
              )}
            >
              <Camera
                className={cn(
                  'h-4 w-4 shrink-0',
                  cameraUnavailable ? 'text-primary-foreground' : 'text-primary',
                )}
              />
              <span>{scanningFile ? 'Lendo foto do QR...' : 'Tirar foto do QR'}</span>
              <input
                id="qr-image-upload"
                name="qr-image-upload"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  handleFileChange(e).catch(() => {});
                }}
                className="hidden"
              />
            </label>

            <div className="space-y-2 border-t border-border pt-3">
              <label
                className="block text-sm font-medium text-muted-foreground"
                htmlFor="manual-access-key"
              >
                Ou cole o link / código de 44 dígitos do cupom:
              </label>
              <div className="flex gap-2">
                <Input
                  id="manual-access-key"
                  name="manual-access-key"
                  type="text"
                  placeholder="Cole aqui o link ou os 44 números do cupom"
                  value={manualKey}
                  onChange={(e) => setManualKey(e.target.value)}
                  className="min-w-0 flex-1"
                />
                <Button type="button" onClick={handleManualSubmit} className="min-h-[44px] shrink-0">
                  Importar
                </Button>
              </div>

              {onRequestXmlUpload && (
                <Button
                  type="button"
                  variant="secondary"
                  className="mt-2 h-auto min-h-[44px] w-full py-2.5 whitespace-normal text-center leading-snug"
                  onClick={() => {
                    onClose();
                    onRequestXmlUpload();
                  }}
                >
                  <FileUp className="h-4 w-4 shrink-0 text-primary" />
                  <span>Não conseguiu ler? Importar arquivo do cupom</span>
                </Button>
              )}

              {import.meta.env.DEV && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleSimulateScan}
                  className="min-h-[44px] w-full text-xs text-muted-foreground hover:text-foreground"
                >
                  <Zap className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Simular QR Teste (dev)</span>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
