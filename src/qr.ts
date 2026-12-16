import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { BarcodeFormat, BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import jsQR from 'jsqr';
import QRCode from 'qrcode';

/**
 * Extrai host:porta ou endereço conectável a partir de um QR Code ou URL de deep link.
 * Aceita:
 *  - crabboxing://join?ip=192.168.1.15:8080
 *  - http://192.168.1.15:8080
 *  - ws://192.168.1.15:8080/ws
 *  - 192.168.1.15:8080
 */
export function parseLanJoinPayload(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.toLowerCase().startsWith('crabboxing://')) {
    try {
      const normalized = trimmed.replace(/^crabboxing:\/\//i, 'http://');
      const parsed = new URL(normalized);
      const ipParam = parsed.searchParams.get('ip') || parsed.searchParams.get('host');
      if (ipParam && ipParam.trim()) {
        return ipParam.trim();
      }
    } catch {
      const match = trimmed.match(/[?&](?:ip|host)=([^&]+)/i);
      if (match && match[1]) {
        return decodeURIComponent(match[1]).trim();
      }
    }
    return null;
  }

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('ws://') ||
    trimmed.startsWith('wss://')
  ) {
    try {
      const u = new URL(trimmed);
      if (u.hostname) {
        return u.port ? `${u.hostname}:${u.port}` : u.hostname;
      }
    } catch {
      return trimmed;
    }
  }

  // Aceita IP:porta ou hostname simples
  if (/^[a-zA-Z0-9.-]+(?::\d{2,5})?$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Constrói a URL de Deep Link (`crabboxing://join?ip=<host:porta>`) usada no QR Code.
 * Funciona tanto no leitor embutido quanto ao apontar a câmera nativa do Android!
 */
export function buildLanJoinDeepLink(hostUrl: string): string {
  const addr = parseLanJoinPayload(hostUrl) || hostUrl.trim();
  return `crabboxing://join?ip=${encodeURIComponent(addr)}`;
}

/**
 * Gera um HTMLCanvasElement nítido com fundo branco contendo o QR Code do endereço LAN.
 */
export async function generateQrCanvas(payload: string, size = 196): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, payload, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0a0f1a',
      light: '#ffffff',
    },
  });
  return canvas;
}

/**
 * Fallback de leitor QR via câmera Web (`getUserMedia` + `jsQR`) quando rodando no navegador.
 */
function scanQrViaWebCamera(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      resolve(null);
      return;
    }

    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:10000;background:rgba(5,9,16,0.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;font-family:ui-monospace,monospace;color:#f8fafc;';

    const title = document.createElement('div');
    title.textContent = '📷 APONTE A CÂMERA PARA O QR CODE DA SALA LAN';
    title.style.cssText = 'font-size:14px;font-weight:800;color:#ffd166;text-align:center;';

    const videoWrap = document.createElement('div');
    videoWrap.style.cssText =
      'position:relative;width:min(88vw,360px);aspect-ratio:1/1;border:3px solid #ffd166;border-radius:12px;overflow:hidden;background:#000;';

    const video = document.createElement('video');
    video.setAttribute('playsinline', 'true');
    video.muted = true;
    video.style.cssText = 'width:100%;height:100%;object-fit:cover;';
    videoWrap.appendChild(video);

    const status = document.createElement('div');
    status.textContent = 'Abrindo câmera...';
    status.style.cssText = 'font-size:12px;color:#94a3b8;text-align:center;';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = '✕ Cancelar';
    cancelBtn.style.cssText =
      'padding:10px 22px;border-radius:8px;border:2px solid #64748b;background:#1e293b;color:#f8fafc;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;';

    overlay.append(title, videoWrap, status, cancelBtn);
    document.body.appendChild(overlay);

    let stream: MediaStream | null = null;
    let rafId = 0;
    let finished = false;
    const decodeCanvas = document.createElement('canvas');
    const decodeCtx = decodeCanvas.getContext('2d', { willReadFrequently: true });

    const cleanup = (result: string | null): void => {
      if (finished) return;
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
      }
      overlay.remove();
      resolve(result);
    };

    cancelBtn.addEventListener('click', () => cleanup(null));

    const scanFrame = (): void => {
      if (finished) return;
      if (video.readyState >= video.HAVE_ENOUGH_DATA && decodeCtx) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (vw > 0 && vh > 0) {
          decodeCanvas.width = vw;
          decodeCanvas.height = vh;
          decodeCtx.drawImage(video, 0, 0, vw, vh);
          const imageData = decodeCtx.getImageData(0, 0, vw, vh);
          const code = jsQR(imageData.data, vw, vh, { inversionAttempts: 'dontInvert' });
          if (code && code.data) {
            const addr = parseLanJoinPayload(code.data);
            if (addr) {
              cleanup(addr);
              return;
            }
            status.textContent = 'QR detectado, mas não é um endereço LAN do Crab Boxing.';
          }
        }
      }
      rafId = requestAnimationFrame(scanFrame);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((mediaStream) => {
        if (finished) {
          for (const t of mediaStream.getTracks()) t.stop();
          return;
        }
        stream = mediaStream;
        video.srcObject = mediaStream;
        status.textContent = 'Procurando QR Code...';
        void video.play().then(() => {
          rafId = requestAnimationFrame(scanFrame);
        });
      })
      .catch(() => {
        status.textContent = 'Câmera indisponível ou permissão negada.';
        window.setTimeout(() => cleanup(null), 1100);
      });
  });
}

/**
 * Abre o leitor de QR Code nativo (@capacitor-mlkit/barcode-scanning) no Android
 * ou o fallback via câmera web (`getUserMedia` + `jsQR`) no navegador.
 */
export async function scanLanQrCode(): Promise<{ address: string | null; error?: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await BarcodeScanner.requestPermissions();
      if (perm.camera !== 'granted' && perm.camera !== 'limited') {
        return { address: null, error: 'Permissão de câmera negada no Android.' };
      }
      const { barcodes } = await BarcodeScanner.scan({
        formats: [BarcodeFormat.QrCode],
      });
      for (const b of barcodes) {
        const raw = b.rawValue || b.displayValue || '';
        const addr = parseLanJoinPayload(raw);
        if (addr) {
          return { address: addr };
        }
      }
      return { address: null, error: 'Nenhum QR Code válido do Crab Boxing detectado.' };
    } catch {
      // Fallback para câmera web caso o módulo ML Kit não esteja disponível no dispositivo
      const webAddr = await scanQrViaWebCamera();
      return { address: webAddr };
    }
  }

  const webAddr = await scanQrViaWebCamera();
  return {
    address: webAddr,
    error: webAddr ? undefined : 'Leitura de QR cancelada ou câmera indisponível.',
  };
}

/**
 * Registra listener de Deep Link (`crabboxing://join?ip=...`) via `@capacitor/app`
 * e também verifica query string `?ip=` / `?join=` na URL do navegador.
 */
export function registerLanDeepLinkListener(onJoinAddress: (address: string) => void): void {
  const handleRawUrl = (url?: string | null): void => {
    if (!url) return;
    const addr = parseLanJoinPayload(url);
    if (addr) {
      onJoinAddress(addr);
    }
  };

  // Suporte a query param web (?ip=192.168.1.15:8080 ou ?join=...)
  if (typeof window !== 'undefined' && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('ip') || params.get('join');
    if (param) {
      handleRawUrl(param);
    }
  }

  if (Capacitor.isNativePlatform()) {
    void App.getLaunchUrl()
      .then((launch) => handleRawUrl(launch?.url))
      .catch(() => {});

    void App.addListener('appUrlOpen', (event) => {
      handleRawUrl(event.url);
    }).catch(() => {});
  }
}
