import { useCallback, useEffect, useRef, useState } from 'react';

const RIBBON_SRC = '/intro-ribbon-platinum.png';
const WORDMARK_SRC = '/intro-wordmark-white.png';

interface LaunchIntroProps {
  onExitStart: () => void;
  onComplete: () => void;
}

const EXIT_START_MS = 1720;
const COMPLETE_MS = 2300;
const REDUCED_EXIT_MS = 220;

export function LaunchIntro({ onExitStart, onComplete }: LaunchIntroProps) {
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<'loading' | 'playing' | 'exiting'>('loading');
  const finishedRef = useRef(false);
  const exitingRef = useRef(false);

  const onExitStartRef = useRef(onExitStart);
  const onCompleteRef = useRef(onComplete);
  onExitStartRef.current = onExitStart;
  onCompleteRef.current = onComplete;

  const triggerExit = useCallback((durationMs: number) => {
    if (finishedRef.current) return;
    if (!exitingRef.current) {
      exitingRef.current = true;
      setPhase('exiting');
      onExitStartRef.current();
    }
    window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onCompleteRef.current();
    }, durationMs);
  }, []);

  // Preload & decode both lossless transparent PNG layers so frame 1 is razor-sharp
  useEffect(() => {
    let cancelled = false;
    let loaded = 0;
    const markOne = () => {
      loaded += 1;
      if (!cancelled && loaded >= 2) {
        setReady(true);
      }
    };

    [RIBBON_SRC, WORDMARK_SRC].forEach((src) => {
      const img = new Image();
      img.src = src;
      if (img.complete && img.naturalWidth > 0) {
        markOne();
      } else {
        img.onload = markOne;
        img.onerror = markOne;
      }
    });

    // Safety ceiling so intro never stalls
    const fallback = window.setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, []);

  // Kick off the GPU-only choreography timeline once decoded
  useEffect(() => {
    if (!ready) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('playing');
      const t = window.setTimeout(() => triggerExit(REDUCED_EXIT_MS), 150);
      return () => window.clearTimeout(t);
    }

    setPhase('playing');
    const exitTimer = window.setTimeout(() => {
      triggerExit(COMPLETE_MS - EXIT_START_MS);
    }, EXIT_START_MS);

    return () => window.clearTimeout(exitTimer);
  }, [ready, triggerExit]);

  const isPlaying = phase === 'playing' || phase === 'exiting';
  const isExiting = phase === 'exiting';

  return (
    <div
      data-testid="launch-intro"
      data-phase={phase}
      role="presentation"
      onClick={() => triggerExit(360)}
      className={`fixed inset-0 z-[100] flex select-none items-center justify-center overflow-hidden bg-[#050505] ${
        isExiting ? 'pointer-events-none intro-curtain-exit' : 'cursor-pointer'
      }`}
      aria-label="Parky launching"
    >
      {/* Sculpted radial graphite spotlight shining cleanly through the infinity loops */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          isPlaying ? 'intro-halo-in' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.07) 22%, rgba(0,0,0,0) 58%)',
        }}
      />

      {/* Centered razor-sharp stacked Parky lockup */}
      <div
        className={`relative z-10 flex w-[184px] flex-col items-center sm:w-[224px] ${
          isExiting ? 'intro-lockup-exit' : ''
        }`}
      >
        {/* Platinum Infinity Ribbon */}
        <div
          className={`relative w-full ${
            isPlaying ? 'intro-ribbon-lift' : 'opacity-0'
          }`}
        >
          <div className={isPlaying ? 'intro-ribbon-reveal' : ''}>
            <img
              src={RIBBON_SRC}
              alt=""
              draggable={false}
              className="block h-auto w-full select-none pointer-events-none"
            />
          </div>

          {/* Specular light sweep masked strictly to the infinity ribbon silhouette */}
          {isPlaying && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{
                WebkitMaskImage: `url(${RIBBON_SRC})`,
                maskImage: `url(${RIBBON_SRC})`,
                WebkitMaskSize: '100% 100%',
                maskSize: '100% 100%',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
              }}
            >
              <div
                className="intro-ribbon-sheen h-full w-[38%]"
                style={{
                  background:
                    'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.45) 48%, rgba(255,255,255,0.75) 52%, transparent 100%)',
                }}
              />
            </div>
          )}
        </div>

        {/* Crisp white Parky wordmark */}
        <div
          className={`mt-2 w-[90%] sm:mt-2.5 ${
            isPlaying ? 'intro-wordmark-rise' : 'opacity-0'
          }`}
        >
          <img
            src={WORDMARK_SRC}
            alt="Parky"
            draggable={false}
            className="block h-auto w-full select-none pointer-events-none"
          />
        </div>
      </div>

      {/* Subtle luminous silk veil on exit for a clean dark-to-light handoff */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-white ${
          isExiting ? 'intro-veil-flash' : 'opacity-0'
        }`}
      />
    </div>
  );
}
