import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Cpu,
  Info,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Clock,
} from 'lucide-react';
import { computeSunTrackDailyWh, computeSunTrackTelemetry } from '../../utils/labPhysics';

interface SunTrackSimulatorProps {
  reducedMotion?: boolean;
  isTabHidden?: boolean;
}

interface PhotonParticle {
  target: 'fixed' | 'tracker';
  life: number;
}

const DAILY_BENCHMARK = computeSunTrackDailyWh(12.0);

export const SunTrackSimulator: React.FC<SunTrackSimulatorProps> = ({
  reducedMotion = false,
  isTabHidden = false,
}) => {
  const [timeOfDay, setTimeOfDay] = useState<number>(8.5);
  const [isSunPlaying, setIsSunPlaying] = useState<boolean>(true);
  const [smoothAngleDeg, setSmoothAngleDeg] = useState<number>(-42);
  const [frameTick, setFrameTick] = useState<number>(0);

  const curveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef<number>(timeOfDay);
  const playingRef = useRef<boolean>(isSunPlaying);
  const reducedRef = useRef<boolean>(reducedMotion);
  const hiddenRef = useRef<boolean>(isTabHidden);
  const angleRef = useRef<number>(-42);
  const photonsRef = useRef<PhotonParticle[]>([]);

  useEffect(() => {
    timeRef.current = timeOfDay;
  }, [timeOfDay]);

  useEffect(() => {
    playingRef.current = isSunPlaying;
  }, [isSunPlaying]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    hiddenRef.current = isTabHidden;
  }, [isTabHidden]);

  useEffect(() => {
    const seeds: PhotonParticle[] = [];
    for (let i = 0; i < 16; i++) {
      seeds.push({
        target: i % 2 === 0 ? 'fixed' : 'tracker',
        life: (i % 8) / 8,
      });
    }
    photonsRef.current = seeds;
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      if (!hiddenRef.current) {
        if (playingRef.current && !reducedRef.current) {
          let next = timeRef.current + dt * 0.72;
          if (next > 18.0) next = 6.0;
          timeRef.current = next;
        }

        const tel = computeSunTrackTelemetry(timeRef.current, playingRef.current, 12.0);
        const diff = tel.trackerAngleDeg - angleRef.current;
        angleRef.current += diff * Math.min(1, dt * (reducedRef.current ? 18 : 7.5));

        const speedMult = reducedRef.current ? 0.35 : 1;
        for (const p of photonsRef.current) {
          p.life += dt * 0.95 * speedMult;
          if (p.life >= 1) p.life = 0;
        }

        uiTimer += dt;
        if (uiTimer >= 0.033) {
          uiTimer = 0;
          if (playingRef.current) {
            setTimeOfDay(Number(timeRef.current.toFixed(2)));
          }
          setSmoothAngleDeg(angleRef.current);
          setFrameTick((t) => (t + 1) % 10000);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const telemetry = computeSunTrackTelemetry(timeOfDay, isSunPlaying, 12.0);

  useEffect(() => {
    const canvas = curveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 150;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0B0F17';
    ctx.fillRect(0, 0, w, h);

    const padL = 38;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const pw = Math.max(40, w - padL - padR);
    const ph = Math.max(40, h - padT - padB);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const y = padT + (ph * g) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + pw, y);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${(12 - g * 3).toFixed(0)}W`, padL - 6, y + 3);
    }

    const hours = [6, 8, 10, 12, 14, 16, 18];
    ctx.textAlign = 'center';
    for (const hr of hours) {
      const x = padL + ((hr - 6) / 12) * pw;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + ph);
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`${hr.toString().padStart(2, '0')}:00`, x, h - 8);
    }

    const toX = (hr: number) => padL + ((hr - 6) / 12) * pw;
    const toY = (watts: number) => padT + ph - (Math.min(12.5, Math.max(0, watts)) / 12.5) * ph;

    const pts: { h: number; fixed: number; gross: number; net: number }[] = [];
    for (let hr = 6; hr <= 18.01; hr += 0.2) {
      const s = computeSunTrackTelemetry(hr, true, 12.0);
      pts.push({ h: hr, fixed: s.fixedWatts, gross: s.trackerGrossWatts, net: s.trackerNetWatts });
    }

    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const x = toX(pt.h);
      const y = toY(Math.max(pt.net, pt.fixed));
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    for (let i = pts.length - 1; i >= 0; i--) {
      ctx.lineTo(toX(pts[i].h), toY(pts[i].fixed));
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.fill();

    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const x = toX(pt.h);
      const y = toY(pt.fixed);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const x = toX(pt.h);
      const y = toY(pt.gross);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const x = toX(pt.h);
      const y = toY(pt.net);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    const cx = toX(timeOfDay);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, padT + ph);
    ctx.stroke();

    const fy = toY(telemetry.fixedWatts);
    const ty = toY(telemetry.trackerGrossWatts);
    const ny = toY(telemetry.trackerNetWatts);

    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(cx, fy, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(cx, ty, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(cx, ny, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }, [timeOfDay, telemetry.fixedWatts, telemetry.trackerGrossWatts, telemetry.trackerNetWatts, frameTick]);

  const getSkyPalette = (hour: number) => {
    const p = (hour - 6) / 12;
    const daylight = Math.sin(p * Math.PI);
    if (daylight < 0.35) {
      return { top: '#1E1B4B', mid: '#9A3412', horizon: '#F59E0B' };
    }
    if (daylight < 0.7) {
      return { top: '#0F172A', mid: '#1D4ED8', horizon: '#38BDF8' };
    }
    return { top: '#0C4A6E', mid: '#0284C7', horizon: '#7DD3FC' };
  };

  const sky = getSkyPalette(timeOfDay);
  const sunRad = (telemetry.sunProgress - 0.5) * Math.PI * 0.86;
  const sunX = Math.sin(sunRad) * 98;
  const sunY = -Math.cos(sunRad) * 66;
  const cloudDrift = ((frameTick * 0.35) % 280) - 140;

  const ldrDiffMv = Math.abs(telemetry.ldrLeftMv - telemetry.ldrRightMv);
  const servoStepping = ldrDiffMv > 85 || isSunPlaying;

  const renderPanelStage = (mode: 'fixed' | 'tracker') => {
    const isTracker = mode === 'tracker';
    const panelDeg = isTracker ? smoothAngleDeg : -10;
    const panelRad = (panelDeg * Math.PI) / 180;
    const cosine = isTracker ? telemetry.trackerCosineFactor : telemetry.fixedCosineFactor;
    const watts = isTracker ? telemetry.trackerGrossWatts : telemetry.fixedWatts;
    const wireFlowSpeed = (watts / 12) * 0.9 + 0.1;
    const wirePhase = ((frameTick * 0.04 * wireFlowSpeed) % 1 + 1) % 1;

    return (
      <div className="h-60 w-full relative bg-neutral-950 rounded-xl border border-neutral-800 flex items-center justify-center overflow-hidden">
        <svg viewBox="-130 -84 260 168" className="w-full h-full">
          <defs>
            <linearGradient id={`sky-${mode}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={sky.top} />
              <stop offset="62%" stopColor={sky.mid} stopOpacity="0.55" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
            <radialGradient id={`sunHalo-${mode}`}>
              <stop offset="0%" stopColor="#FDE047" stopOpacity="0.95" />
              <stop offset="40%" stopColor="#F59E0B" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="-130" y="-84" width="260" height="168" fill={`url(#sky-${mode})`} />

          <g transform={`translate(${reducedMotion ? -35 : cloudDrift}, -48)`} opacity="0.22">
            <ellipse cx="0" cy="0" rx="26" ry="6" fill="#E2E8F0" />
            <ellipse cx="14" cy="-3" rx="16" ry="5" fill="#F8FAFC" />
          </g>

          <path
            d="M -100 36 A 106 82 0 0 1 100 36"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />

          <g transform={`translate(${sunX.toFixed(1)}, ${sunY.toFixed(1)})`}>
            <circle r="24" fill={`url(#sunHalo-${mode})`} />
            <circle r="8.5" fill="#FDE047" stroke="#FEF9C3" strokeWidth="1.2" />
          </g>

          {photonsRef.current
            .filter((p) => p.target === mode)
            .map((p, idx) => {
              const lane = (idx % 4) - 1.5;
              const impactX = lane * 14 * Math.cos(panelRad);
              const impactY = 32 + lane * 14 * Math.sin(panelRad);
              const sx = sunX + lane * 3;
              const sy = sunY + 4;

              const isObliqueBounce = !isTracker && cosine < 0.78;
              let px = sx + (impactX - sx) * Math.min(1, p.life / 0.75);
              let py = sy + (impactY - sy) * Math.min(1, p.life / 0.75);
              let opacity = 0.9;

              if (p.life > 0.75) {
                const postT = (p.life - 0.75) / 0.25;
                if (isObliqueBounce) {
                  const vx = (impactX - sx) * 0.45;
                  const vy = -Math.abs(impactY - sy) * 0.35;
                  px = impactX + vx * postT;
                  py = impactY + vy * postT;
                  opacity = (1 - postT) * 0.75;
                } else {
                  px = impactX;
                  py = impactY;
                  opacity = (1 - postT) * 0.95;
                }
              }

              return (
                <g key={idx} opacity={opacity}>
                  <circle
                    cx={px.toFixed(1)}
                    cy={py.toFixed(1)}
                    r={p.life > 0.75 && !isObliqueBounce ? 3.2 : 1.9}
                    fill={p.life > 0.75 && isObliqueBounce ? '#F87171' : '#FDE047'}
                  />
                </g>
              );
            })}

          <line
            x1="0"
            y1="32"
            x2={(Math.sin(panelRad) * 28).toFixed(1)}
            y2={(32 - Math.cos(panelRad) * 28).toFixed(1)}
            stroke={isTracker ? '#34D399' : '#94A3B8'}
            strokeWidth="1.2"
            strokeDasharray="2 2"
            opacity="0.7"
          />

          <rect x="-82" y="46" width="164" height="7" rx="2" fill="#334155" stroke="#475569" strokeWidth="0.8" />
          <rect x="-54" y="53" width="6" height="27" fill="#1E293B" />
          <rect x="48" y="53" width="6" height="27" fill="#1E293B" />
          <rect x="-24" y="57" width="48" height="20" rx="3" fill="#0F172A" stroke="#334155" strokeWidth="1" />
          <text x="0" y="69" fill={isTracker ? '#FBBF24' : '#94A3B8'} fontSize="5.4" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            {isTracker ? 'SOLVEXIS TRACKER' : 'FIXED 25° SHELTER'}
          </text>

          <path
            d="M 10 38 L 40 38 L 40 67 L 24 67"
            fill="none"
            stroke={isTracker ? '#F59E0B' : '#64748B'}
            strokeWidth="1.4"
            opacity="0.65"
          />
          {!reducedMotion && watts > 0.3 && (
            <>
              {[0, 0.33, 0.66].map((offset) => {
                const t = (wirePhase + offset) % 1;
                let ex = 10;
                let ey = 38;
                if (t < 0.4) {
                  ex = 10 + (t / 0.4) * 30;
                  ey = 38;
                } else if (t < 0.8) {
                  ex = 40;
                  ey = 38 + ((t - 0.4) / 0.4) * 29;
                } else {
                  ex = 40 - ((t - 0.8) / 0.2) * 16;
                  ey = 67;
                }
                return (
                  <circle
                    key={offset}
                    cx={ex.toFixed(1)}
                    cy={ey.toFixed(1)}
                    r="2.1"
                    fill={isTracker ? '#FDE047' : '#93C5FD'}
                  />
                );
              })}
            </>
          )}

          {isTracker ? (
            <g>
              <rect x="-8" y="37" width="16" height="9" rx="2" fill="#B45309" stroke="#F59E0B" strokeWidth="1" />
              <line
                x1="12"
                y1="45"
                x2={(Math.cos(panelRad) * 18).toFixed(1)}
                y2={(32 + Math.sin(panelRad) * 18).toFixed(1)}
                stroke="#E2E8F0"
                strokeWidth="1.6"
              />
              <circle cx="0" cy="32" r="3.4" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.2" />
            </g>
          ) : (
            <polygon points="-3,46 3,46 2,34 -2,34" fill="#64748B" />
          )}

          <g transform={`translate(0, 32) rotate(${panelDeg.toFixed(1)})`}>
            <rect
              x="-38"
              y="-4"
              width="76"
              height="7"
              rx="1.5"
              fill={isTracker ? '#1E3A8A' : '#1E293B'}
              stroke={isTracker ? '#60A5FA' : '#64748B'}
              strokeWidth="1.3"
            />
            <rect
              x="-36"
              y="-3"
              width="72"
              height="2.2"
              rx="1"
              fill={isTracker ? '#38BDF8' : '#60A5FA'}
              opacity={(0.2 + cosine * 0.65).toFixed(2)}
            />
            {[-24, -12, 0, 12, 24].map((bx) => (
              <line key={bx} x1={bx} y1="-3.5" x2={bx} y2="2.5" stroke="#93C5FD" strokeWidth="0.7" opacity="0.7" />
            ))}
            {isTracker && (
              <>
                <rect x="-38" y="-7.5" width="5" height="3.5" rx="0.8" fill="#EF4444" stroke="#FCA5A5" strokeWidth="0.6" />
                <rect x="33" y="-7.5" width="5" height="3.5" rx="0.8" fill="#EF4444" stroke="#FCA5A5" strokeWidth="0.6" />
              </>
            )}
          </g>

          <text x="-122" y="-68" fill={isTracker ? '#FBBF24' : '#CBD5E1'} fontSize="6.8" fontFamily="monospace" fontWeight="bold">
            {isTracker
              ? `SERVO AXIS: ${smoothAngleDeg > 0 ? `+${smoothAngleDeg.toFixed(0)}` : smoothAngleDeg.toFixed(0)}°`
              : `INCIDENCE LOSS: ${Math.round((1 - cosine) * 100)}%`}
          </text>
          <text x="-122" y="-58" fill="#94A3B8" fontSize="5.8" fontFamily="monospace">
            {isTracker
              ? `ΔLDR: ${ldrDiffMv} mV (${servoStepping ? 'TRACKING' : 'LOCKED'})`
              : 'STATIC TILT · OBLIQUE REFLECTION'}
          </text>
        </svg>

        <div
          className={`absolute bottom-2 left-2 px-2 py-0.5 rounded text-[10px] font-mono border ${
            isTracker
              ? 'bg-amber-950/90 text-amber-300 border-amber-700'
              : 'bg-neutral-900/90 text-neutral-300 border-neutral-700'
          }`}
        >
          Capture Efficiency: <strong className="text-white">{(cosine * 100).toFixed(0)}%</strong>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E2E4E8] p-4 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <div>
            <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 uppercase">
              REQUIRED SHOWCASE: FIXED PANEL VS SUNTRACK TRACKER
            </span>
            <h3 className="text-xl font-bold font-display text-neutral-900 mt-1">
              SunTrack — Dynamic Astronomical Alignment
            </h3>
            <p className="text-xs text-neutral-600 max-w-2xl">
              Real-time optical photon capture simulation comparing a fixed 25° canopy array against an active LDR-guided servo tracker across the full solar arc.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSunPlaying(!isSunPlaying)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono text-xs font-bold transition-all cursor-pointer shadow-xs ${
                isSunPlaying ? 'bg-amber-500 text-neutral-950' : 'bg-neutral-900 hover:bg-neutral-800 text-white'
              }`}
            >
              {isSunPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-amber-400" />}
              <span>{isSunPlaying ? 'PAUSE SUN' : 'ORBIT SUN'}</span>
            </button>

            <button
              onClick={() => {
                setIsSunPlaying(false);
                setTimeOfDay(12);
              }}
              className="p-1.5 rounded-md bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors cursor-pointer"
              title="Reset to Solar Noon (12:00)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3.5 bg-neutral-50 rounded-xl border border-neutral-200/80 space-y-3 font-mono text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-neutral-800 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>SIMULATED TIME OF DAY:</span>
              <span className="px-2 py-0.5 rounded bg-neutral-900 text-amber-400 font-bold text-sm tabular-nums">
                {Math.floor(timeOfDay).toString().padStart(2, '0')}:
                {Math.floor((timeOfDay % 1) * 60).toString().padStart(2, '0')} hrs
              </span>
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-neutral-500 text-[11px] mr-1">QUICK POSITIONS:</span>
              {[
                { label: '08:00 (Morning)', val: 8 },
                { label: '12:00 (Solar Noon)', val: 12 },
                { label: '15:30 (Afternoon)', val: 15.5 },
                { label: '17:30 (Sunset)', val: 17.5 },
              ].map((p) => (
                <button
                  key={p.val}
                  onClick={() => {
                    setIsSunPlaying(false);
                    setTimeOfDay(p.val);
                  }}
                  className={`px-2 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                    Math.abs(timeOfDay - p.val) < 0.3
                      ? 'bg-amber-500 text-neutral-950 font-extrabold'
                      : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <input
              id="suntrack-time-slider"
              type="range"
              min="6"
              max="18"
              step="0.1"
              value={timeOfDay}
              aria-label="Simulated time of day from 06:00 sunrise to 18:00 sunset"
              aria-valuetext={`${Math.floor(timeOfDay).toString().padStart(2, '0')}:${Math.floor((timeOfDay % 1) * 60).toString().padStart(2, '0')} hours`}
              onChange={(e) => {
                setIsSunPlaying(false);
                setTimeOfDay(Number(e.target.value));
              }}
              className="w-full h-2.5 bg-gradient-to-r from-amber-300 via-amber-500 to-orange-400 rounded-lg appearance-none cursor-pointer accent-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
            />
            <div className="flex justify-between text-[10px] text-neutral-500 font-mono">
              <span>06:00 (Sunrise East)</span>
              <span>09:00</span>
              <span>12:00 (Zenith Noon)</span>
              <span>15:00</span>
              <span>18:00 (Sunset West)</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#14171C] text-white p-4 rounded-xl border border-neutral-800 space-y-3">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2 text-xs font-mono">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-neutral-400" />
                <span className="font-bold text-neutral-300">BENCHMARK: FIXED SOLAR PANEL</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-800 text-neutral-400 border border-neutral-700">
                STATIC 25° TILT
              </span>
            </div>

            {renderPanelStage('fixed')}

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 bg-neutral-900 rounded-lg border border-neutral-800">
                <span className="text-[9px] text-neutral-400 block">SIMULATED OUTPUT</span>
                <span className="text-lg font-bold text-neutral-200 tabular-nums">{telemetry.fixedWatts} W</span>
                <span className="text-[9px] text-neutral-500 block">Air Mass: {(telemetry.airMassFactor * 100).toFixed(0)}%</span>
              </div>
              <div className="p-2.5 bg-neutral-900 rounded-lg border border-neutral-800">
                <span className="text-[9px] text-neutral-400 block">ACTUATOR LOAD</span>
                <span className="text-sm font-bold text-neutral-400">0.00 W (STATIC)</span>
                <span className="text-[9px] text-neutral-500 block">Zero mechanical wear</span>
              </div>
            </div>
          </div>

          <div className="bg-[#14171C] text-white p-4 rounded-xl border border-amber-500/50 space-y-3 shadow-md">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2 text-xs font-mono">
              <div className="flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-bold text-amber-400">INNOVATION: SUNTRACK SERVO TRACKER</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800 font-bold">
                {telemetry.gainPercent >= 0 ? `+${telemetry.gainPercent}% NET GAIN` : `${telemetry.gainPercent}%`}
              </span>
            </div>

            {renderPanelStage('tracker')}

            <div className="grid grid-cols-3 gap-2 text-xs font-mono">
              <div className="p-2 bg-neutral-900 rounded-lg border border-neutral-800">
                <span className="text-[9px] text-amber-400 block">GROSS PV</span>
                <span className="text-base font-bold text-amber-400 tabular-nums">{telemetry.trackerGrossWatts} W</span>
                <span className="text-[9px] text-neutral-500 block">Net: {telemetry.trackerNetWatts} W</span>
              </div>
              <div className="p-2 bg-neutral-900 rounded-lg border border-neutral-800">
                <span className="text-[9px] text-neutral-400 block">SERVO DRAW</span>
                <span className="text-sm font-bold text-amber-300 tabular-nums">{telemetry.trackerParasiticWatts} W</span>
                <span className="text-[9px] text-neutral-500 block">PWM + Arduino</span>
              </div>
              <div className="p-2 bg-neutral-900 rounded-lg border border-neutral-800">
                <span className="text-[9px] text-neutral-400 block">LDR A0 / A1</span>
                <span className="text-xs font-bold text-emerald-400 tabular-nums">
                  {telemetry.ldrLeftMv} / {telemetry.ldrRightMv}
                </span>
                <span className="text-[9px] text-neutral-500 block">mV differential</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#0B0F17] text-white p-4 rounded-xl border border-neutral-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-amber-400 font-bold">
              DIURNAL YIELD ENVELOPE (06:00–18:00) · DAILY ADVANTAGE: +{DAILY_BENCHMARK.advantagePct}% NET ({DAILY_BENCHMARK.trackerNetWh} vs {DAILY_BENCHMARK.fixedWh} Wh)
            </span>
            <div className="flex items-center gap-3 text-[10px]">
              <span className="text-slate-400">--- Fixed 25°</span>
              <span className="text-amber-400">━━ SunTrack Gross</span>
              <span className="text-emerald-400">━━ SunTrack Net</span>
            </div>
          </div>
          <canvas
            ref={curveCanvasRef}
            className="w-full h-36 rounded-lg border border-neutral-800/80 block"
            aria-label="Live diurnal power generation curve comparing fixed solar panel against SunTrack active tracker"
          />
        </div>

        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-mono text-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-bold text-neutral-900">SCIENTIFIC TRANSPARENCY NOTICE:</span>
            <span className="text-neutral-700 text-[11px]">
              All power output values shown are illustrative mathematical simulations, not measured experimental lab results. The system has not been physically deployed outdoors.
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-2">
            <h4 className="font-mono text-xs font-bold text-neutral-900 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-emerald-600" />
              <span>CONCEPTUAL ARDUINO CONTROL ARCHITECTURE</span>
            </h4>
            <div className="space-y-1.5 text-xs text-neutral-700 leading-relaxed font-sans">
              <p>
                <strong>1. Dual LDR Light Sensors:</strong> Opposing light-dependent resistors on the panel bracket form a differential voltage divider read on pins <code className="bg-neutral-200 px-1 py-0.5 rounded font-mono text-[11px]">A0</code> &amp; <code className="bg-neutral-200 px-1 py-0.5 rounded font-mono text-[11px]">A1</code>.
              </p>
              <p>
                <strong>2. Hysteresis Deadband:</strong> The servo only actuates when <code className="bg-neutral-200 px-1 py-0.5 rounded font-mono text-[11px]">|V_A0 - V_A1| &gt; 85 mV</code> so passing clouds do not cause wasteful hunting oscillation.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-2">
            <h4 className="font-mono text-xs font-bold text-neutral-900 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-amber-600" />
              <span>HOW A REAL EXPERIMENT TESTS NET EFFICACY</span>
            </h4>
            <div className="space-y-1 text-xs text-neutral-700 leading-relaxed font-sans">
              <p>Empirical validation logs <code className="font-mono text-[11px]">INA219</code> current on both panels simultaneously and subtracts 24-hour servo actuator consumption:</p>
              <p className="font-mono text-[11px] font-bold text-neutral-900 bg-white px-2.5 py-1.5 rounded border border-neutral-200">
                Net Gain = E(tracking) − E(servo/MCU) − E(fixed)
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
