import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { MetroDashEngine } from './game/engine';
import { HudSnapshot, PowerUpType } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  highScore: 0,
  coins: 0,
  totalCoins: 0,
  distance: 0,
  speedPct: 0,
  multiplier: 1,
  hoverboards: 2,
  hoverboardActive: false,
  hoverboardRemaining: 0,
  hoverboardDuration: 30,
  activePowerUps: [],
  muted: false,
  isNewBest: false,
  crashReason: '',
  toast: null,
};

function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#F59E0B" stroke="#92400E" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.4" fill="#FCD34D" stroke="#B45309" strokeWidth="1" />
      <path d="M12 6.8l1.55 3.14 3.46.5-2.5 2.44.59 3.44L12 14.7l-3.1 1.62.59-3.44-2.5-2.44 3.46-.5L12 6.8z" fill="#FFFBEB" />
    </svg>
  );
}

function PowerUpIcon({ type, className = 'w-5 h-5' }: { type: PowerUpType; className?: string }) {
  if (type === 'magnet') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M6 4h4v8a2 2 0 0 0 4 0V4h4v8a6 6 0 0 1-12 0V4z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.3" />
        <rect x="6" y="4" width="4" height="3.2" fill="#E2E8F0" />
        <rect x="14" y="4" width="4" height="3.2" fill="#E2E8F0" />
      </svg>
    );
  }
  if (type === 'jetpack') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="5" y="5" width="5.5" height="12" rx="2.7" fill="#E2E8F0" stroke="#334155" strokeWidth="1.2" />
        <rect x="13.5" y="5" width="5.5" height="12" rx="2.7" fill="#E2E8F0" stroke="#334155" strokeWidth="1.2" />
        <path d="M6 17l1.75 4.5L9.5 17H6zm8.5 0l1.75 4.5L18 17h-3.5z" fill="#FBBF24" />
        <rect x="9.5" y="9" width="5" height="3" fill="#FF5A3D" />
      </svg>
    );
  }
  if (type === 'sneakers') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M4 15.5V9h5l3.5 3.5H19a2 2 0 0 1 2 2v1H4z" fill="#84CC16" stroke="#365314" strokeWidth="1.3" />
        <rect x="3.5" y="15.5" width="18" height="3" rx="1" fill="#F8FAFC" stroke="#334155" strokeWidth="1.1" />
      </svg>
    );
  }
  if (type === 'multiplier') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1.3" />
        <text x="12" y="15.8" textAnchor="middle" fill="#FDE047" fontSize="10" fontWeight="800" fontFamily="Barlow Condensed, sans-serif">
          2×
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="8.5" width="20" height="7" rx="3.5" transform="rotate(-14 12 12)" fill="#0EA5E9" stroke="#0C4A6E" strokeWidth="1.3" />
      <rect x="6" y="10.2" width="12" height="3.6" rx="1.8" transform="rotate(-14 12 12)" fill="#FBBF24" />
    </svg>
  );
}

const POWERUP_META: Record<Exclude<PowerUpType, 'hoverboard'>, { label: string; color: string }> = {
  magnet: { label: 'Magnet', color: '#EF4444' },
  jetpack: { label: 'Jetpack', color: '#FF5A3D' },
  sneakers: { label: 'Sneakers', color: '#84CC16' },
  multiplier: { label: '2× Score', color: '#3B82F6' },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MetroDashEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new MetroDashEngine(el, setHud);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const toastTone =
    hud.toast?.tone === 'gold'
      ? 'bg-[#1f2937]/95 text-[#fde047] border-[#f59e0b]'
      : hud.toast?.tone === 'teal'
      ? 'bg-[#102a38]/95 text-[#7dd3fc] border-[#0ea5e9]'
      : 'bg-[#361b18]/95 text-[#fca5a5] border-[#ff5a3d]';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#162436]">
      {/* Isolated WebGL canvas mount — sibling overlays never rebuild it */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between py-10 px-6">
          <div className="flex flex-col items-center mt-2">
            {/* Bespoke inline SVG street-art emblem over golden sky negative space */}
            <svg
              viewBox="0 0 540 164"
              className="w-[min(460px,86vw)] h-auto drop-shadow-[0_10px_22px_rgba(12,24,42,0.45)]"
              role="img"
              aria-label="Metro Dash"
            >
              <defs>
                <linearGradient id="mdYellow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFE566" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
                <linearGradient id="mdCoral" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF7A59" />
                  <stop offset="100%" stopColor="#E6392E" />
                </linearGradient>
              </defs>
              {/* Angled rail-sign backing bar */}
              <polygon points="34,26 516,14 498,136 18,148" fill="#122133" stroke="#F8FAFC" strokeWidth="6" strokeLinejoin="round" />
              <polygon points="42,126 488,114 484,128 38,140" fill="#14B8A6" />
              {/* Primary display wordmark */}
              <text
                x="266"
                y="84"
                textAnchor="middle"
                fill="url(#mdYellow)"
                stroke="#0B1522"
                strokeWidth="10"
                paintOrder="stroke fill"
                style={{ fontFamily: '"Barlow Condensed", sans-serif', fontWeight: 800, fontStyle: 'italic', fontSize: '86px', letterSpacing: '3px' }}
              >
                METRO
              </text>
              <text
                x="278"
                y="129"
                textAnchor="middle"
                fill="url(#mdCoral)"
                stroke="#0B1522"
                strokeWidth="9"
                paintOrder="stroke fill"
                style={{ fontFamily: '"Barlow Condensed", sans-serif', fontWeight: 800, fontStyle: 'italic', fontSize: '64px', letterSpacing: '8px' }}
              >
                DASH
              </text>
            </svg>

            {hud.highScore > 0 && (
              <div className="mt-2 px-4 py-1.5 rounded-md bg-[#122133]/88 text-[#f8fafc] border border-white/15 flex items-center gap-3 text-sm font-medium">
                <span className="text-[#fde047] font-mono-hud tabular-nums">Best {hud.highScore.toLocaleString()}</span>
                <span aria-hidden="true" className="text-white/35">·</span>
                <span className="flex items-center gap-1.5 font-mono-hud tabular-nums">
                  <CoinIcon className="w-4 h-4" />
                  {hud.totalCoins.toLocaleString()}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-3 mb-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="group cursor-pointer flex items-center gap-3 px-12 py-4 rounded-xl bg-[#ff5a3d] hover:bg-[#ff6d52] active:translate-y-0.5 text-white font-display font-extrabold text-3xl tracking-wider uppercase shadow-[0_8px_0_#9f2614,0_16px_32px_rgba(0,0,0,0.4)] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#fde047]"
            >
              <Play className="w-7 h-7 fill-white" />
              Play
            </button>

            <div className="px-4 py-1.5 rounded-lg bg-[#0f1d2e]/82 text-[#e2e8f0] text-xs font-medium tracking-wide whitespace-nowrap">
              ← → / A D Move · ↑ / W Jump · ↓ / S Roll · Space Board · Esc Pause
            </div>
          </div>

          {/* Mute toggle top-right on Title Screen */}
          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="pointer-events-auto fixed top-4 right-4 cursor-pointer p-2.5 rounded-lg bg-[#122133]/88 hover:bg-[#1e344d] text-white border border-white/15 transition-colors focus-visible:outline-2 focus-visible:outline-[#fde047]"
          >
            {hud.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD (>90% unobstructed, zero backdrop-filter) */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
          {/* Top Perimeter Row */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-Left: Controls & Hoverboard charge */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
                className="cursor-pointer p-2.5 rounded-lg bg-[#122133]/88 hover:bg-[#1e344d] text-white border border-white/15 transition-colors"
              >
                {hud.phase === 'paused' ? <Play className="w-5 h-5 fill-white" /> : <Pause className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="cursor-pointer p-2.5 rounded-lg bg-[#122133]/88 hover:bg-[#1e344d] text-white border border-white/15 transition-colors"
              >
                {hud.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.activateHoverboard()}
                disabled={hud.hoverboards <= 0 || hud.hoverboardActive}
                title="Activate Hoverboard (Space)"
                className={`cursor-pointer flex items-center gap-2 px-3 py-2 rounded-lg border font-mono-hud text-sm font-bold transition-colors ${
                  hud.hoverboardActive
                    ? 'bg-[#0ea5e9]/92 text-white border-[#7dd3fc]'
                    : hud.hoverboards > 0
                    ? 'bg-[#122133]/88 hover:bg-[#1e344d] text-white border-white/15'
                    : 'bg-[#122133]/55 text-white/40 border-white/10 cursor-not-allowed'
                }`}
              >
                <PowerUpIcon type="hoverboard" className="w-5 h-5" />
                <span className="tabular-nums">{hud.hoverboards}</span>
              </button>
            </div>

            {/* Top-Right: Score & Coins */}
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg bg-[#122133]/88 border border-white/15 text-white">
                {hud.multiplier > 1 && (
                  <span className="text-xs font-display font-extrabold px-1.5 py-0.5 rounded bg-[#2563eb] text-[#fde047] tracking-wide">
                    2×
                  </span>
                )}
                <span className="font-mono-hud text-2xl font-bold leading-none tabular-nums">
                  {hud.score.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-[#122133]/88 border border-white/15 text-[#fde047] font-mono-hud text-base font-bold leading-none tabular-nums">
                <CoinIcon className="w-4 h-4" />
                <span>{hud.coins.toLocaleString()}</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="text-[#cbd5e1] text-sm">{hud.distance}m</span>
              </div>
            </div>
          </div>

          {/* Center-Top Transient Toast */}
          {hud.toast && (
            <div
              key={hud.toast.id}
              className={`toast-anim fixed top-16 left-1/2 px-4 py-1.5 rounded-lg border text-sm font-bold tracking-wide shadow-lg whitespace-nowrap ${toastTone}`}
            >
              {hud.toast.text}
            </div>
          )}

          {/* Bottom-Left: Active Power-up Depletion Bars */}
          <div className="flex flex-col gap-2 max-w-[200px]">
            {hud.hoverboardActive && (
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0c2738]/90 border border-[#38bdf8]/45">
                <PowerUpIcon type="hoverboard" className="w-5 h-5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-[11px] font-bold text-[#e0f2fe] leading-none mb-1">
                    <span>Hoverboard</span>
                    <span className="font-mono-hud tabular-nums">{Math.ceil(hud.hoverboardRemaining)}s</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#38bdf8]"
                      style={{ width: `${Math.max(0, Math.min(100, (hud.hoverboardRemaining / hud.hoverboardDuration) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
            {hud.activePowerUps.map((pu) => {
              const meta = POWERUP_META[pu.type];
              const pct = Math.max(0, Math.min(100, (pu.remaining / pu.duration) * 100));
              return (
                <div
                  key={pu.type}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#122133]/90 border border-white/15"
                >
                  <PowerUpIcon type={pu.type} className="w-5 h-5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-[11px] font-bold text-white leading-none mb-1">
                      <span>{meta.label}</span>
                      <span className="font-mono-hud tabular-nums">{Math.ceil(pu.remaining)}s</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div className="h-full" style={{ width: `${pct}%`, backgroundColor: meta.color }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#09131f]/72 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#132336] border border-white/15 p-6 text-white shadow-2xl">
            <h2 className="font-display text-4xl font-extrabold tracking-wide text-center text-[#fde047] uppercase">
              Paused
            </h2>
            <div className="mt-4 flex justify-center gap-5 text-sm text-[#cbd5e1] font-mono-hud tabular-nums">
              <span>Score {hud.score.toLocaleString()}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span>Coins {hud.coins}</span>
            </div>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="cursor-pointer w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#ff5a3d] hover:bg-[#ff6d52] text-white font-display font-extrabold text-2xl tracking-wider uppercase transition-colors"
              >
                <Play className="w-5 h-5 fill-white" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="cursor-pointer w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 text-white font-semibold text-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Run
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="cursor-pointer w-full py-2.5 rounded-xl text-[#94a3b8] hover:text-white font-medium text-sm transition-colors"
              >
                Back to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#09131f]/76 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#132336] border border-white/18 p-6 text-white shadow-2xl">
            <div className="text-center">
              {hud.isNewBest && (
                <div className="inline-block mb-1.5 text-xs font-bold tracking-widest uppercase text-[#fde047]">
                  New Best Score
                </div>
              )}
              <h2 className="font-display text-5xl font-extrabold tracking-wide text-[#ff6d52] uppercase leading-none">
                Caught!
              </h2>
              {hud.crashReason && (
                <p className="mt-1.5 text-sm text-[#cbd5e1]">{hud.crashReason}</p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl bg-[#0c1928] border border-white/10 py-3 px-2">
                <div className="text-xs text-[#94a3b8]">Score</div>
                <div className="font-mono-hud text-2xl font-bold text-white tabular-nums mt-0.5">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#0c1928] border border-white/10 py-3 px-2">
                <div className="text-xs text-[#94a3b8]">Best</div>
                <div className="font-mono-hud text-2xl font-bold text-[#fde047] tabular-nums mt-0.5">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#0c1928] border border-white/10 py-2.5 px-2 flex items-center justify-center gap-1.5">
                <CoinIcon className="w-5 h-5" />
                <span className="font-mono-hud text-lg font-bold text-[#fde047] tabular-nums">
                  {hud.coins}
                </span>
              </div>
              <div className="rounded-xl bg-[#0c1928] border border-white/10 py-2.5 px-2">
                <span className="font-mono-hud text-lg font-bold text-[#cbd5e1] tabular-nums">
                  {hud.distance}m
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="cursor-pointer w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#ff5a3d] hover:bg-[#ff6d52] text-white font-display font-extrabold text-2xl tracking-wider uppercase shadow-[0_5px_0_#9f2614] transition-transform active:translate-y-0.5"
              >
                <RotateCcw className="w-5 h-5" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="cursor-pointer w-full py-2.5 rounded-xl text-[#94a3b8] hover:text-white font-medium text-sm transition-colors"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
