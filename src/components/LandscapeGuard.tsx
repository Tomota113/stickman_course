import { useEffect, useState } from 'react';
import { Maximize2, RotateCw } from 'lucide-react';

/**
 * Pure helper determining whether a viewport is a mobile phone held in portrait orientation.
 */
export function isMobilePortraitViewport(
  width: number,
  height: number,
  isTouchLike: boolean,
): boolean {
  if (width <= 0 || height <= 0) return false;
  // Treat narrow screens (< 640px) or touch-capable devices under 820px width in portrait as mobile portrait
  const isPhoneSized = width < 640 || (isTouchLike && width < 820);
  return isPhoneSized && height > width * 1.05;
}

/**
 * Best-effort Fullscreen + Landscape orientation lock for Android Chrome / Edge / PWA.
 * Safe no-op on iOS Safari or desktop browsers that restrict screen.orientation.lock.
 */
export async function requestLandscapeFullscreen(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const isMobileLike =
    (window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
    (navigator.maxTouchPoints ?? 0) > 0 ||
    Math.min(window.innerWidth, window.innerHeight) < 768;
  if (!isMobileLike) return false;

  let locked = false;
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (typeof docEl.requestFullscreen === 'function') {
        await docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (typeof docEl.webkitRequestFullscreen === 'function') {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Fullscreen may be blocked outside direct user gesture or on iOS Safari
  }

  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      locked = true;
    }
  } catch {
    // Some browsers disallow orientation lock without fullscreen or on iOS
  }
  return locked;
}

interface LandscapeGuardProps {
  onVisibilityChange?: (blocking: boolean) => void;
}

export function LandscapeGuard({ onVisibilityChange }: LandscapeGuardProps) {
  const [dismissed, setDismissed] = useState(false);
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isTouchLike =
      (window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
      (navigator.maxTouchPoints ?? 0) > 0;
    return isMobilePortraitViewport(window.innerWidth, window.innerHeight, isTouchLike);
  });

  useEffect(() => {
    const update = () => {
      const isTouchLike =
        (window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
        (navigator.maxTouchPoints ?? 0) > 0;
      const next = isMobilePortraitViewport(window.innerWidth, window.innerHeight, isTouchLike);
      setIsPortraitMobile(next);
      if (!next) {
        setLockMessage(null);
      }
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const visible = isPortraitMobile && !dismissed;

  useEffect(() => {
    onVisibilityChange?.(visible);
  }, [visible, onVisibilityChange]);

  if (!visible) return null;

  const handleForceLandscape = async () => {
    const locked = await requestLandscapeFullscreen();
    if (!locked) {
      setLockMessage('Active la rotation automatique et tourne ton téléphone à l’horizontale.');
    }
  };

  return (
    <div
      data-testid="landscape-guard"
      className="fixed inset-0 z-50 bg-[#F6F2E8]/96 flex items-center justify-center p-5 pointer-events-auto"
    >
      <div className="ink-card w-full max-w-xs rounded-xl p-5 flex flex-col items-center text-center gap-3.5">
        {/* Hand-drawn rotating phone icon */}
        <div className="relative w-16 h-16 rounded-xl bg-[#FEF3C7] border-2 border-[#141418] shadow-[3px_3px_0_#141418] flex items-center justify-center">
          <svg viewBox="0 0 64 64" className="w-11 h-11" aria-hidden="true">
            <rect
              x="22"
              y="10"
              width="20"
              height="34"
              rx="4"
              fill="#FAF7F0"
              stroke="#141418"
              strokeWidth="3"
              opacity="0.35"
            />
            <rect
              x="14"
              y="26"
              width="36"
              height="22"
              rx="4"
              fill="#FAF7F0"
              stroke="#141418"
              strokeWidth="3"
            />
            <rect x="19" y="30" width="24" height="14" rx="1.5" fill="#E11D48" opacity="0.2" />
            <circle cx="46.5" cy="37" r="1.8" fill="#141418" />
          </svg>
          <RotateCw className="w-4 h-4 text-[#E11D48] absolute -top-2 -right-2 bg-[#FAF7F0] rounded-full p-0.5 border border-[#141418]" />
        </div>

        <div>
          <h2 className="font-display font-extrabold text-xl text-[#141418] leading-tight">
            Tourne ton téléphone
          </h2>
          <p className="text-xs font-medium text-[#57534E] mt-1 leading-relaxed">
            Stick Rush est taillé pour le <strong>mode paysage</strong> : vision large du parcours et manette tactile confort à deux pouces.
          </p>
        </div>

        <button
          type="button"
          data-testid="force-landscape-btn"
          onClick={handleForceLandscape}
          className="ink-btn w-full bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-sm py-2.5 px-4 rounded-md flex items-center justify-center gap-2 cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
          <span>Passer en Mode Paysage</span>
        </button>

        {lockMessage && (
          <p className="text-[11px] font-bold text-[#B45309] bg-[#FEF3C7] border border-[#141418]/40 rounded px-2.5 py-1.5 leading-snug">
            {lockMessage}
          </p>
        )}

        <button
          type="button"
          data-testid="dismiss-landscape-btn"
          onClick={() => setDismissed(true)}
          className="text-xs font-bold text-[#57534E] underline hover:text-[#141418] cursor-pointer pt-0.5"
        >
          Continuer en portrait quand même
        </button>
      </div>
    </div>
  );
}
