import { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Camera,
  CameraOff,
  Keyboard,
  Loader2,
  ScanLine,
  AlertTriangle,
  ExternalLink,
  Copy,
  Info,
} from 'lucide-react';

/**
 * QrScanner — Phase 6 QR-first layout.
 *
 * Camera scanner is ALWAYS the primary section at the top (whenever the
 * environment has any chance of exposing a camera). Manual booking-code
 * input is ALWAYS rendered below as a clearly-labelled fallback.
 *
 * Camera availability is evaluated in layers so the message the staff member
 * sees is actually accurate on real devices (not just the theoretical case):
 *
 *  • insecure-context   — page is not HTTPS and not localhost. getUserMedia
 *                         cannot work. Action: open via HTTPS.
 *  • in-app-browser     — page is running inside a webview (WhatsApp,
 *                         Messenger, Facebook, Instagram, Line, TikTok,
 *                         etc). On iOS these webviews frequently do NOT
 *                         expose getUserMedia. Action: open in Safari/Chrome.
 *                         We offer a "Copy link" button so staff can paste
 *                         it into the system browser in one step. We still
 *                         render the Start Camera button so staff can try —
 *                         some webviews DO expose the API.
 *  • no-getusermedia    — truly unsupported (very old browser, no legacy
 *                         getUserMedia either). Action: update browser.
 *  • supported          — show the Start Camera button.
 *
 * Decoding:
 *  - If the browser ships `window.BarcodeDetector` (Chrome/Edge on Android &
 *    desktop), we use the fast native path.
 *  - Otherwise we fall back to `jsQR` running on a 2D canvas snapshot of the
 *    <video>. This is what makes iPhone Safari and iPhone Chrome (both
 *    WebKit, neither implements BarcodeDetector) work.
 *
 * Props:
 *   onScan(value)  — called with the scanned/typed string when submitted.
 *   busy           — when true, disables submit while the parent is calling
 *                    the API.
 */

// Small helper: does the page have ANY form of getUserMedia available?
// Checks both the modern mediaDevices API and the legacy prefixed forms
// that some older iOS WebKit versions still ship.
function hasAnyGetUserMedia() {
  if (typeof navigator === 'undefined') return false;
  if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
    return true;
  }
  const legacy =
    navigator.getUserMedia ||
    navigator.webkitGetUserMedia ||
    navigator.mozGetUserMedia ||
    navigator.msGetUserMedia;
  return typeof legacy === 'function';
}

// Best-effort detection of in-app webviews where camera is often blocked.
// We stay conservative: we only flag known in-app browsers, we don't
// mis-flag system Safari/Chrome. Returns { isInApp, name }.
function detectInAppBrowser() {
  if (typeof navigator === 'undefined') return { isInApp: false, name: '' };
  const ua = (navigator.userAgent || '').toLowerCase();

  // WhatsApp in-app browser on iOS identifies as a regular iOS WebKit with
  // no distinct token in most versions, but recent iOS WhatsApp adds
  // "whatsapp" to the UA string. On Android it consistently includes it.
  if (ua.includes('whatsapp')) return { isInApp: true, name: 'WhatsApp' };

  // Facebook family (Messenger, FB app, Instagram) — all use FBAN/FBAV/FB_IAB.
  if (ua.includes('fban') || ua.includes('fbav') || ua.includes('fb_iab')) {
    return { isInApp: true, name: 'Facebook/Messenger/Instagram' };
  }
  if (ua.includes('instagram')) return { isInApp: true, name: 'Instagram' };
  if (ua.includes('messenger')) return { isInApp: true, name: 'Messenger' };

  // Line, WeChat, TikTok, Snapchat, Twitter
  if (ua.includes(' line/')) return { isInApp: true, name: 'Line' };
  if (ua.includes('micromessenger')) return { isInApp: true, name: 'WeChat' };
  if (ua.includes('tiktok') || ua.includes('bytedance') || ua.includes('musical_ly')) {
    return { isInApp: true, name: 'TikTok' };
  }
  if (ua.includes('snapchat')) return { isInApp: true, name: 'Snapchat' };
  if (ua.includes('twitter')) return { isInApp: true, name: 'Twitter' };

  return { isInApp: false, name: '' };
}

function detectIsIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // iPadOS 13+ reports as Mac — include that heuristic.
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (ua.includes('Mac') && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1)
  );
}

export default function QrScanner({ onScan, busy = false }) {
  const [manualValue, setManualValue] = useState('');
  // 'supported' | 'no-getusermedia' | 'insecure-context' | 'in-app-browser'
  const [cameraSupport, setCameraSupport] = useState('supported');
  // Name of the detected in-app browser (for the copy-link hint).
  const [inAppName, setInAppName] = useState('');
  // Detailed reason for the latest camera error, rendered in Arabic.
  const [cameraError, setCameraError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState('');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const scanLoopRef = useRef(null);
  const lastScanRef = useRef({ value: '', at: 0 });

  const isIOS = useMemo(() => detectIsIOS(), []);

  // Determine camera availability once, across multiple fallbacks.
  // IMPORTANT: do NOT gate on BarcodeDetector — iOS Safari/Chrome do not
  // ship it but `getUserMedia` works fine there.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const secure =
      window.isSecureContext ||
      window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    if (!secure) {
      setCameraSupport('insecure-context');
      return;
    }

    const hasMedia = hasAnyGetUserMedia();
    const { isInApp, name } = detectInAppBrowser();
    setInAppName(name);

    if (hasMedia) {
      // Even if the UA looks like an in-app browser, if getUserMedia is
      // present we let the staff try. Some webviews (e.g. recent Android
      // WhatsApp on A13+) DO expose it.
      setCameraSupport('supported');
    } else if (isInApp) {
      // Webview with no getUserMedia at all. This is the most common real
      // failure mode on iPhone (staff taps link from WhatsApp → opens in
      // WhatsApp webview → no camera API).
      setCameraSupport('in-app-browser');
    } else {
      setCameraSupport('no-getusermedia');
    }
  }, []);

  const stopCamera = () => {
    if (scanLoopRef.current) {
      cancelAnimationFrame(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    detectorRef.current = null;
    setCameraActive(false);
  };

  const emitScan = (rawValue) => {
    const value = (rawValue || '').trim();
    if (!value) return;
    const now = Date.now();
    // Debounce duplicate scans within 1.5s.
    if (value !== lastScanRef.current.value || now - lastScanRef.current.at > 1500) {
      lastScanRef.current = { value, at: now };
      onScan?.(value);
    }
  };

  // Wrapper that tolerates browsers without navigator.mediaDevices by
  // falling back to the legacy callback-based getUserMedia.
  const requestUserMediaStream = (constraints) => {
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      return navigator.mediaDevices.getUserMedia(constraints);
    }
    const legacy =
      navigator.getUserMedia ||
      navigator.webkitGetUserMedia ||
      navigator.mozGetUserMedia ||
      navigator.msGetUserMedia;
    if (!legacy) {
      return Promise.reject(
        Object.assign(new Error('getUserMedia is not supported'), { name: 'NotSupportedError' })
      );
    }
    return new Promise((resolve, reject) => {
      legacy.call(navigator, constraints, resolve, reject);
    });
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await requestUserMediaStream({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        // iOS Safari requires playsInline + muted (already on the element)
        // and an explicit play() call inside the user gesture handler.
        try {
          await videoRef.current.play();
        } catch (_playErr) {
          // Autoplay can occasionally reject — user can tap the video to retry.
        }
      }
      setCameraActive(true);

      // Prefer native BarcodeDetector when available (fast path).
      const hasNativeDetector = typeof window.BarcodeDetector !== 'undefined';
      if (hasNativeDetector) {
        try {
          const Detector = window.BarcodeDetector;
          detectorRef.current = new Detector({ formats: ['qr_code'] });
        } catch (_ctorErr) {
          // Some browsers advertise the class but throw on construction.
          detectorRef.current = null;
        }
      }

      // Ensure a reusable hidden canvas exists for the jsQR fallback path.
      if (!canvasRef.current) {
        canvasRef.current = document.createElement('canvas');
      }

      const tick = async () => {
        const video = videoRef.current;
        if (!video || !streamRef.current) return;

        // Only try to decode once the video has enough data.
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          try {
            if (detectorRef.current) {
              // Native decoder path.
              const codes = await detectorRef.current.detect(video);
              if (codes && codes.length > 0) {
                emitScan(codes[0].rawValue);
              }
            } else {
              // jsQR fallback path — used on iOS Safari / iPhone Chrome and
              // any other browser without BarcodeDetector.
              const canvas = canvasRef.current;
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const result = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (result?.data) {
                emitScan(result.data);
              }
            }
          } catch (_err) {
            // Transient decode errors (e.g. tab switch, frame not ready) are
            // expected — just skip this frame.
          }
        }

        scanLoopRef.current = requestAnimationFrame(tick);
      };
      scanLoopRef.current = requestAnimationFrame(tick);
    } catch (err) {
      // Map the browser's MediaStreamError.name to an accurate Arabic reason.
      const name = err?.name || '';
      let reason;
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        reason = isIOS
          ? 'تم رفض إذن الكاميرا. من إعدادات آيفون: الإعدادات ← Safari (أو Chrome) ← الكاميرا ← اسمح، ثم أعد تحميل الصفحة. أو استخدم الإدخال اليدوي بالأسفل.'
          : 'تم رفض إذن الكاميرا. يرجى السماح بالوصول للكاميرا من إعدادات المتصفح ثم إعادة المحاولة، أو استخدم الإدخال اليدوي بالأسفل.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
        reason = 'لم يتم العثور على كاميرا متاحة على هذا الجهاز. استخدم الإدخال اليدوي بالأسفل.';
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        reason = 'الكاميرا مستخدمة من تطبيق آخر. أغلق التطبيقات الأخرى وأعد المحاولة، أو استخدم الإدخال اليدوي بالأسفل.';
      } else if (name === 'TypeError') {
        // getUserMedia throws TypeError when not in a secure context.
        reason = 'يتطلب تشغيل الكاميرا اتصالاً آمناً (HTTPS). استخدم الإدخال اليدوي بالأسفل.';
      } else if (name === 'NotSupportedError') {
        // Legacy path wasn't available either. Reflect that in the banner.
        setCameraSupport((prev) => (prev === 'supported' ? 'no-getusermedia' : prev));
        reason = 'الكاميرا غير متاحة في هذا المتصفح. الرجاء فتح الصفحة في Safari أو Chrome، أو استخدم الإدخال اليدوي بالأسفل.';
      } else {
        reason = 'تعذّر تشغيل الكاميرا. استخدم الإدخال اليدوي بالأسفل.';
      }
      setCameraError(reason);
      setCameraActive(false);
      // Make sure no orphan tracks stay alive.
      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    }
  };

  // Cleanup on unmount.
  useEffect(() => {
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const value = manualValue.trim();
    if (!value) return;
    onScan?.(value);
  };

  const handleCopyPageUrl = async () => {
    if (typeof window === 'undefined') return;
    const url = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        // Fallback for contexts without Clipboard API.
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopyFeedback('تم نسخ الرابط ✓');
      setTimeout(() => setCopyFeedback(''), 2500);
    } catch (_e) {
      setCopyFeedback('تعذّر النسخ — يرجى نسخ الرابط يدوياً من شريط العنوان');
      setTimeout(() => setCopyFeedback(''), 3500);
    }
  };

  // Decide if the Start Camera button should be shown. We show it whenever
  // getUserMedia appears to be available, and ALSO when we merely suspect an
  // in-app webview (some webviews expose the API despite UA heuristics);
  // a click gives us a real error we can display.
  const showStartCameraButton =
    cameraSupport === 'supported' || cameraSupport === 'in-app-browser';

  return (
    <div className="space-y-6" data-testid="qr-scanner-root">
      {/* ─────────── PRIMARY: Camera QR scanner ─────────── */}
      <section className="space-y-3" data-testid="qr-scanner-camera-section">
        <div className="flex items-center gap-2">
          <ScanLine className="h-5 w-5 text-primary" />
          <h3 className="font-heading text-base font-bold">ماسح رمز QR بالكاميرا</h3>
        </div>

        {/* In-app browser warning — rendered above the viewport so staff know
            to switch browsers if the camera doesn't start. We still allow
            them to try (some webviews work). */}
        {cameraSupport === 'in-app-browser' && (
          <div
            className="flex items-start gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3"
            data-testid="scanner-inapp-warning"
          >
            <Info className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="font-semibold">
                  يبدو أنك تفتح الصفحة داخل {inAppName || 'تطبيق آخر'}
                </p>
                <p className="text-xs mt-1 leading-relaxed">
                  الكاميرا قد لا تعمل داخل هذا المتصفح. الحل المضمون: انسخ الرابط وافتحه في
                  {isIOS ? ' Safari أو Chrome ' : ' Chrome أو Firefox '}
                  مباشرةً. يمكنك أيضاً المحاولة بالضغط على «تشغيل الكاميرا» أو استخدام الإدخال اليدوي بالأسفل.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPageUrl}
                  className="rounded-full gap-2 border-amber-300 text-amber-900 hover:bg-amber-100"
                  data-testid="scanner-copy-url-btn"
                >
                  <Copy className="h-3.5 w-3.5" />
                  نسخ رابط الصفحة
                </Button>
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 text-xs text-amber-900 underline"
                  data-testid="scanner-open-external-link"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  فتح في المتصفح
                </a>
                {copyFeedback && (
                  <span className="text-xs text-amber-900" data-testid="scanner-copy-feedback">
                    {copyFeedback}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {showStartCameraButton ? (
          <>
            <div className="relative aspect-square w-full max-w-sm mx-auto rounded-2xl overflow-hidden bg-black">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                muted
                autoPlay
                data-testid="scanner-video"
              />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80 gap-2">
                  <CameraOff className="h-10 w-10" />
                  <p className="text-xs">الكاميرا متوقفة</p>
                </div>
              )}
              {cameraActive && (
                // Subtle framing overlay to guide staff where to hold the QR.
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-2/3 aspect-square rounded-xl border-2 border-white/70 shadow-[0_0_0_2000px_rgba(0,0,0,0.25)]" />
                </div>
              )}
            </div>

            {cameraError && (
              <div
                className="flex items-start gap-2 text-sm text-destructive bg-red-50 border border-red-200 rounded-lg p-3"
                data-testid="scanner-camera-error"
              >
                <AlertTriangle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
            )}

            {!cameraActive ? (
              <Button
                type="button"
                onClick={startCamera}
                disabled={busy}
                className="w-full rounded-full h-12"
                data-testid="scanner-start-camera"
              >
                <Camera className="h-4 w-4 ml-2" />
                تشغيل الكاميرا
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={stopCamera}
                className="w-full rounded-full h-12"
                data-testid="scanner-stop-camera"
              >
                <CameraOff className="h-4 w-4 ml-2" />
                إيقاف الكاميرا
              </Button>
            )}

            <p className="text-xs text-muted-foreground text-center">
              وجّه الكاميرا نحو رمز QR الموجود على تذكرة الحجز
            </p>
          </>
        ) : cameraSupport === 'insecure-context' ? (
          <div
            className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3"
            data-testid="scanner-camera-unsupported"
          >
            <AlertTriangle className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">يتطلب تشغيل الكاميرا اتصالاً آمناً</p>
              <p className="text-xs mt-1">
                افتح لوحة الموظفين عبر رابط يبدأ بـ HTTPS، أو استخدم الإدخال اليدوي الاحتياطي بالأسفل.
              </p>
            </div>
          </div>
        ) : (
          // no-getusermedia — truly unsupported browser.
          <div
            className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3"
            data-testid="scanner-camera-unsupported"
          >
            <AlertTriangle className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">الكاميرا غير مدعومة في هذا المتصفح</p>
              <p className="text-xs mt-1">
                {isIOS
                  ? 'يرجى فتح الصفحة مباشرةً في Safari أو Chrome (وليس داخل تطبيق آخر)، أو تحديث النظام، أو استخدم الإدخال اليدوي الاحتياطي بالأسفل.'
                  : 'يرجى تحديث المتصفح أو استخدم Chrome/Firefox/Safari حديث، أو استخدم الإدخال اليدوي الاحتياطي بالأسفل.'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* ─────────── Divider ─────────── */}
      <div className="relative" aria-hidden="true">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-muted-foreground/20" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">أو</span>
        </div>
      </div>

      {/* ─────────── FALLBACK: Manual booking-code input ─────────── */}
      <section
        className="space-y-3 rounded-2xl border border-dashed border-muted-foreground/25 bg-muted/30 p-4"
        data-testid="qr-scanner-manual-section"
      >
        <div className="flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-heading text-sm font-bold text-muted-foreground">إدخال يدوي احتياطي</h3>
        </div>

        <form onSubmit={handleManualSubmit} className="space-y-3">
          <div>
            <Label htmlFor="scanner-manual-input" className="text-sm">
              أدخل رمز QR أو رمز الحجز
            </Label>
            <Input
              id="scanner-manual-input"
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              placeholder="PK-H-XXXXXXXX أو رمز QR الممسوح"
              className="rounded-xl h-12 mt-2 bg-background"
              autoComplete="off"
              dir="ltr"
              data-testid="scanner-manual-input"
            />
          </div>
          <Button
            type="submit"
            disabled={busy || !manualValue.trim()}
            className="w-full rounded-full h-12"
            variant="outline"
            data-testid="scanner-manual-submit"
          >
            {busy ? <Loader2 className="h-4 w-4 ml-2 animate-spin" /> : null}
            تحقق من الرمز
          </Button>
        </form>
      </section>
    </div>
  );
}
