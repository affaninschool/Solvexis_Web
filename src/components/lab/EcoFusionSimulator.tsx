import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Footprints,
  Pause,
  Play,
  Sun,
  Zap,
} from 'lucide-react';

interface EcoFusionSimulatorProps {
  reducedMotion?: boolean;
  isTabHidden?: boolean;
}

type PathwayFilter = 'all' | 'suntrack' | 'stepvolt' | 'roadvolt' | 'brakeback';

interface EcoSnap {
  cyclePhase: number; // 0..1 repeating ~10s ecosystem cycle
  busX: number;
  wheelDeg: number;
  sunAngleDeg: number;
  walkerX: number;
  stepPulse: number; // 0..1
  roadPulse: number; // 0..1
  brakePulse: number; // 0..1
  sunWatts: number;
  piezoMj: number;
  roadWhPulse: number;
  brakeKj: number;
}

export const EcoFusionSimulator: React.FC<EcoFusionSimulatorProps> = ({
  reducedMotion = false,
  isTabHidden = false,
}) => {
  const [selectedPathway, setSelectedPathway] = useState<PathwayFilter>('all');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [snap, setSnap] = useState<EcoSnap>({
    cyclePhase: 0.25,
    busX: 520,
    wheelDeg: 0,
    sunAngleDeg: -16,
    walkerX: 165,
    stepPulse: 0.5,
    roadPulse: 0.2,
    brakePulse: 0.8,
    sunWatts: 10.6,
    piezoMj: 0.85,
    roadWhPulse: 0.14,
    brakeKj: 92,
  });

  const sparkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef<boolean>(isPlaying);
  const reducedRef = useRef<boolean>(reducedMotion);
  const hiddenRef = useRef<boolean>(isTabHidden);
  const phaseRef = useRef<number>(0.15);
  const histSolar = useRef<number[]>(new Array(110).fill(9.5));
  const histPiezo = useRef<number[]>(new Array(110).fill(0.2));
  const histRoad = useRef<number[]>(new Array(110).fill(0.1));
  const histBrake = useRef<number[]>(new Array(110).fill(15));

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    hiddenRef.current = isTabHidden;
  }, [isTabHidden]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      if (!hiddenRef.current) {
        if (playingRef.current && !reducedRef.current) {
          phaseRef.current = (phaseRef.current + dt * 0.11) % 1;
        }
        const ph = phaseRef.current;

        // Bus trajectory across 800px canvas:
        // 0.00..0.48: smoothly approaches & brakes onto station Bay (760 -> 510)
        // 0.48..0.68: docks at shelter, passengers step across StepVolt floor
        // 0.68..1.00: pulls out leftwards (510 -> -140)
        let busX = 510;
        let brakePulse = 0;
        if (ph < 0.48) {
          const t = ph / 0.48;
          // Deceleration curve
          const ease = 1 - Math.pow(1 - t, 2.2);
          busX = 780 - ease * 270;
          brakePulse = Math.sin(Math.min(1, Math.max(0, (t - 0.18) / 0.72)) * Math.PI);
        } else if (ph < 0.68) {
          busX = 510;
          brakePulse = 0.05;
        } else {
          const t = (ph - 0.68) / 0.32;
          const ease = Math.pow(t, 1.7);
          busX = 510 - ease * 670;
          brakePulse = 0;
        }

        // RoadVolt strip at x = 415
        const distToRoad = Math.abs(busX + 60 - 415);
        const roadPulse = Math.max(0, 1 - distToRoad / 65);

        // Commuter walking on platform across StepVolt tiles [115..265]
        const walkerX = 115 + ((Math.sin(ph * Math.PI * 2 - 0.4) + 1) / 2) * 145;
        const stepPulse = Math.abs(Math.sin(ph * Math.PI * 12));

        // Sun gently sweeping sky
        const sunAngleDeg = Math.sin(ph * Math.PI * 2) * 24;
        const sunWatts = Number((10.2 + Math.cos((sunAngleDeg * Math.PI) / 180) * 1.4).toFixed(1));
        const piezoMj = Number((stepPulse * 1.45).toFixed(2));
        const roadWhPulse = Number((roadPulse * 2.4).toFixed(2));
        const brakeKj = Number((brakePulse * 145).toFixed(0));

        uiTimer += dt;
        if (uiTimer >= 0.033) {
          uiTimer = 0;
          histSolar.current.push(sunWatts);
          if (histSolar.current.length > 110) histSolar.current.shift();
          histPiezo.current.push(piezoMj);
          if (histPiezo.current.length > 110) histPiezo.current.shift();
          histRoad.current.push(roadWhPulse);
          if (histRoad.current.length > 110) histRoad.current.shift();
          histBrake.current.push(brakeKj);
          if (histBrake.current.length > 110) histBrake.current.shift();

          setSnap({
            cyclePhase: ph,
            busX,
            wheelDeg: (ph * 360 * 14) % 360,
            sunAngleDeg,
            walkerX,
            stepPulse,
            roadPulse,
            brakePulse,
            sunWatts,
            piezoMj,
            roadWhPulse,
            brakeKj,
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Multi-Rail Sparkline Canvas (shows distinct scales cleanly separated)
  useEffect(() => {
    const canvas = sparkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 88;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#0B0F17';
    ctx.fillRect(0, 0, w, h);

    const drawNormalized = (data: number[], maxVal: number, color: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      data.forEach((v, idx) => {
        const x = 8 + (idx / (data.length - 1)) * (w - 16);
        const y = h - 14 - (Math.min(1, v / maxVal) * (h - 28));
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    };

    drawNormalized(histSolar.current, 13, '#F59E0B', selectedPathway === 'all' || selectedPathway === 'suntrack' ? 1 : 0.2);
    drawNormalized(histPiezo.current, 1.8, '#10B981', selectedPathway === 'all' || selectedPathway === 'stepvolt' ? 1 : 0.2);
    drawNormalized(histRoad.current, 2.8, '#FB923C', selectedPathway === 'all' || selectedPathway === 'roadvolt' ? 1 : 0.2);
    drawNormalized(histBrake.current, 160, '#38BDF8', selectedPathway === 'all' || selectedPathway === 'brakeback' ? 1 : 0.2);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.fillText('NORMALIZED TELEMETRY ENVELOPE (EACH SOURCE ON DISCRETE CONDITIONED BUS)', 10, 12);
    ctx.restore();
  }, [snap, selectedPathway]);

  const dimIf = (target: PathwayFilter) =>
    selectedPathway === 'all' || selectedPathway === target ? 1 : 0.22;

  const flowPhase = (snap.cyclePhase * 6) % 1;
  const walkerLegOffset = Math.sin(snap.cyclePhase * Math.PI * 24) * 5;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E2E4E8] p-4 sm:p-6 shadow-xs space-y-5">
        {/* Header & Pathway Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <div>
            <span className="text-[10px] font-mono font-bold text-neutral-900 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-300 uppercase">
              INNOVATION E · UNIFIED SYSTEM OVERVIEW
            </span>
            <h3 className="text-xl font-bold font-display text-neutral-900 mt-1">
              EcoFusion — Holistic Transport Energy System Map
            </h3>
            <p className="text-xs text-neutral-600 max-w-2xl">
              Live conceptual ecosystem illustrating four discrete conditioning rails: Solar MPPT (W), Piezo RTC buffer (mJ), RoadVolt wayside dynamo (Wh), and vehicle-isolated BrakeBack traction regen (kJ).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold cursor-pointer mr-1"
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
            </button>
            {[
              { id: 'all', label: 'ALL PATHWAYS' },
              { id: 'suntrack', label: '1. SUNTRACK' },
              { id: 'stepvolt', label: '2. STEPVOLT' },
              { id: 'roadvolt', label: '3. ROADVOLT' },
              { id: 'brakeback', label: '4. BRAKEBACK' },
            ].map((btn) => (
              <button
                key={btn.id}
                onClick={() => setSelectedPathway(btn.id as PathwayFilter)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                  selectedPathway === btn.id
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Animated Ecosystem Map */}
        <div className="bg-[#14171C] text-white p-4 sm:p-5 rounded-xl border border-neutral-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono border-b border-neutral-800 pb-2">
            <span className="text-amber-400 font-bold">ECOFUSION INTEGRATED CONCEPTUAL INFRASTRUCTURE</span>
            <span className="text-neutral-400 text-[11px]">
              {selectedPathway === 'all' && 'SHOWING COMPLETE MULTI-VECTOR ARCHITECTURE'}
              {selectedPathway === 'suntrack' && 'ISOLATING RAIL 1: SUNTRACK SOLAR MPPT (WATT SCALE)'}
              {selectedPathway === 'stepvolt' && 'ISOLATING RAIL 2: STEPVOLT PIEZO SUPERCAP (MILLIJOULE SCALE)'}
              {selectedPathway === 'roadvolt' && 'ISOLATING RAIL 3: ROADVOLT WAYSIDE DYNAMO (WATT-HOUR PULSE)'}
              {selectedPathway === 'brakeback' && 'ISOLATING RAIL 4: BRAKEBACK TRACTION BATTERY (VEHICLE-ONLY KJ)'}
            </span>
          </div>

          <div className="h-72 w-full relative bg-[#090D16] rounded-lg border border-neutral-800 overflow-hidden">
            <svg viewBox="0 0 800 280" className="w-full h-full">
              <defs>
                <linearGradient id="ecoSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0F172A" />
                  <stop offset="100%" stopColor="#090D16" />
                </linearGradient>
              </defs>
              <rect width="800" height="202" fill="url(#ecoSky)" />

              {/* Moving Sun */}
              <g transform={`translate(${(150 + snap.sunAngleDeg * 2.2).toFixed(1)}, 48)`} opacity={dimIf('suntrack')}>
                <circle r="24" fill="#F59E0B" opacity="0.22" />
                <circle r="13" fill="#FDE047" />
              </g>

              {/* Road Surface & Sub-surface Vault */}
              <rect x="0" y="202" width="800" height="78" fill="#1E293B" />
              <line x1="0" y1="202" x2="800" y2="202" stroke="#64748B" strokeWidth="2.5" />
              <line x1="0" y1="244" x2="800" y2="244" stroke="#FBBF24" strokeWidth="2" strokeDasharray="16 18" opacity="0.45" />

              {/* STATION SHELTER CORE */}
              <rect x="78" y="138" width="224" height="64" rx="4" fill="#111827" stroke="#334155" strokeWidth="1.5" />
              <rect x="98" y="138" width="8" height="64" fill="#475569" />
              <rect x="274" y="138" width="8" height="64" fill="#475569" />
              {/* Shelter E-Paper PID Box */}
              <rect x="116" y="148" width="66" height="26" rx="2" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
              <text x="149" y="160" fill="#7DD3FC" fontSize="6.8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                BUS 24A
              </text>
              <text x="149" y="169" fill="#10B981" fontSize="6" textAnchor="middle" fontFamily="monospace">
                {snap.busX < 540 && snap.busX > 460 ? 'DOCKED BAY 1' : 'APPROACHING'}
              </text>
              {/* Shelter Roof Canopy */}
              <rect x="68" y="128" width="244" height="12" rx="3" fill="#334155" />

              {/* --- 1. SUNTRACK SOLAR + MPPT RAIL --- */}
              <g opacity={dimIf('suntrack')} className="transition-opacity duration-200">
                <line
                  x1={(150 + snap.sunAngleDeg * 2.2).toFixed(1)}
                  y1="61"
                  x2="195"
                  y2="112"
                  stroke="#F59E0B"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                />
                <g transform={`translate(195, 114) rotate(${(snap.sunAngleDeg * 0.65).toFixed(1)})`}>
                  <rect x="-48" y="-4" width="96" height="8" rx="2" fill="#1E3A8A" stroke="#FBBF24" strokeWidth="1.6" />
                  <line x1="-24" y1="-4" x2="-24" y2="4" stroke="#93C5FD" />
                  <line x1="0" y1="-4" x2="0" y2="4" stroke="#93C5FD" />
                  <line x1="24" y1="-4" x2="24" y2="4" stroke="#93C5FD" />
                </g>
                {/* Cable to Station LiFePO4 */}
                <path d="M 195 128 L 195 212" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
                {!reducedMotion && (
                  <circle cx="195" cy={(128 + flowPhase * 84).toFixed(1)} r="3" fill="#FDE047" />
                )}
                <text x="195" y="96" fill="#FBBF24" fontSize="8.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  1. SUNTRACK ({snap.sunWatts} W)
                </text>
              </g>

              {/* --- 2. STEPVOLT PIEZO FLOOR + COMMUTER --- */}
              <g opacity={dimIf('stepvolt')} className="transition-opacity duration-200">
                <rect
                  x="115"
                  y="196"
                  width="150"
                  height="6"
                  rx="1.5"
                  fill={snap.stepPulse > 0.65 ? '#34D399' : '#059669'}
                  stroke="#6EE7B7"
                  strokeWidth="1"
                />
                {/* Walking Commuter */}
                <g transform={`translate(${snap.walkerX.toFixed(1)}, 174)`}>
                  <circle cx="0" cy="-12" r="4.5" fill="#E2E8F0" />
                  <line x1="0" y1="-7" x2="0" y2="9" stroke="#CBD5E1" strokeWidth="2.8" />
                  <line x1="0" y1="9" x2={walkerLegOffset.toFixed(1)} y2="22" stroke="#94A3B8" strokeWidth="2.2" />
                  <line x1="0" y1="9" x2={(-walkerLegOffset).toFixed(1)} y2="22" stroke="#94A3B8" strokeWidth="2.2" />
                </g>
                {/* Micro-Joule Supercap Line */}
                <path d="M 145 202 L 145 224 L 160 224" fill="none" stroke="#10B981" strokeWidth="2" />
                {!reducedMotion && (
                  <circle cx={(145 + flowPhase * 15).toFixed(1)} cy="224" r="2.5" fill="#6EE7B7" />
                )}
                <text x="232" y="188" fill="#34D399" fontSize="8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  2. STEPVOLT ({snap.piezoMj} mJ)
                </text>
              </g>

              {/* --- 3. ROADVOLT WAYSIDE BUFFER --- */}
              <g opacity={dimIf('roadvolt')} className="transition-opacity duration-200">
                <path
                  d={`M 378 202 Q 415 ${(188 + snap.roadPulse * 11).toFixed(1)} 452 202 Z`}
                  fill="#D97706"
                  stroke="#F59E0B"
                  strokeWidth="2"
                />
                <path d="M 415 204 L 415 232 L 236 232 L 236 224" fill="none" stroke="#FB923C" strokeWidth="2" />
                {!reducedMotion && snap.roadPulse > 0.08 && (
                  <circle cx={(415 - flowPhase * 179).toFixed(1)} cy="232" r="3" fill="#FDBA74" />
                )}
                <text x="415" y="176" fill="#FB923C" fontSize="8.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  3. ROADVOLT ({snap.roadWhPulse} Wh)
                </text>
              </g>

              {/* Central Discrete Conditioning Hub (Station Battery) */}
              <g transform="translate(158, 210)">
                <rect width="78" height="30" rx="4" fill="#064E3B" stroke="#10B981" strokeWidth="1.5" />
                <text x="39" y="13" fill="#ECFDF5" fontSize="7" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  ISOLATED MPPT
                </text>
                <text x="39" y="23" fill="#6EE7B7" fontSize="6.5" textAnchor="middle" fontFamily="monospace">
                  12.8V LiFePO4
                </text>
              </g>

              {/* --- 4. TRANSIT BUS + VEHICLE-ISOLATED BRAKEBACK --- */}
              <g opacity={dimIf('brakeback')} className="transition-opacity duration-200">
                <g transform={`translate(${snap.busX.toFixed(1)}, 142)`}>
                  <rect x="0" y="0" width="154" height="54" rx="6" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="1.6" />
                  <rect x="4" y="4" width="146" height="5.5" rx="2" fill="#F59E0B" />
                  {[16, 46, 76, 106].map((wx) => (
                    <rect key={wx} x={wx} y="13" width="24" height="16" rx="2" fill="#93C5FD" opacity="0.82" />
                  ))}

                  {/* Regen Kinetic Glow Aura (Strictly On-Board Traction Loop!) */}
                  {snap.brakePulse > 0.12 && (
                    <>
                      <circle cx="118" cy="54" r={(16 + snap.brakePulse * 8).toFixed(1)} fill="#38BDF8" opacity={(snap.brakePulse * 0.35).toFixed(2)} />
                      <path
                        d="M 118 54 L 118 39 L 70 39"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="2.4"
                      />
                      <rect x="40" y="33" width="32" height="12" rx="2" fill="#0369A1" stroke="#7DD3FC" strokeWidth="1" />
                      <text x="56" y="41.5" fill="#E0F2FE" fontSize="5.8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                        EV PACK
                      </text>
                    </>
                  )}

                  {/* Spinning Wheels */}
                  {[34, 118].map((wx) => (
                    <g key={wx} transform={`translate(${wx}, 54)`}>
                      <circle r="11" fill="#0F172A" stroke="#475569" strokeWidth="2.5" />
                      <g transform={`rotate(${snap.wheelDeg.toFixed(1)})`}>
                        <line x1="-7" y1="0" x2="7" y2="0" stroke="#94A3B8" strokeWidth="1.4" />
                        <line x1="0" y1="-7" x2="0" y2="7" stroke="#94A3B8" strokeWidth="1.4" />
                      </g>
                    </g>
                  ))}

                  <text x="77" y="46" fill="#FFFFFF" fontSize="7.2" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                    BUS 24A · BRAKEBACK ({snap.brakeKj} kJ)
                  </text>
                </g>

                {/* Explicit Isolation Barrier Callout */}
                <rect x="520" y="216" width="254" height="22" rx="4" fill="#0C4A6E" opacity="0.85" stroke="#38BDF8" strokeWidth="1" />
                <text x="647" y="230" fill="#BAE6FD" fontSize="7" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  VEHICLE-ONLY LOOP (ISOLATED FROM STATION GRID)
                </text>
              </g>
            </svg>
          </div>

          {/* Live Multi-Rail Telemetry Sparkline */}
          <canvas
            ref={sparkCanvasRef}
            className="w-full h-22 rounded-lg border border-neutral-800 block"
            aria-label="Live normalized energy telemetry envelope across EcoFusion rails"
          />

          {/* Realism Matrix Table: Different Scales, Efficiencies & Roles */}
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-wider">
                SYSTEM REALISM MATRIX: ENERGY SCALES &amp; BOUNDARIES
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className="text-emerald-400 font-bold">mJ = 10⁻³ J</span>
                <span className="text-neutral-600">·</span>
                <span className="text-amber-400 font-bold">W = 10¹ J/s</span>
                <span className="text-neutral-600">·</span>
                <span className="text-sky-400 font-bold">kJ = 10³ J</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px] border border-neutral-800 rounded-lg overflow-hidden">
                <thead className="bg-neutral-900 text-neutral-400 border-b border-neutral-800">
                  <tr>
                    <th className="p-2.5">INNOVATION</th>
                    <th className="p-2.5">ENERGY MECHANISM</th>
                    <th className="p-2.5">SCALE (mJ vs W vs kJ)</th>
                    <th className="p-2.5">ROLE IN SOLVEXIS SMART STATION</th>
                    <th className="p-2.5">PRIMARY CHALLENGE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800 text-neutral-300">
                  <tr className={selectedPathway === 'suntrack' ? 'bg-amber-950/40 text-amber-300' : ''}>
                    <td className="p-2.5 font-bold text-amber-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>SunTrack</span>
                      </span>
                    </td>
                    <td className="p-2.5">Photovoltaic Optical Tracking</td>
                    <td className="p-2.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold">
                        <Sun className="w-3 h-3" />
                        <span>W · 10–50 Watts</span>
                      </span>
                    </td>
                    <td className="p-2.5">Station logic &amp; PID screen</td>
                    <td className="p-2.5 text-neutral-400">Parasitic motor draw &amp; wind loads</td>
                  </tr>
                  <tr className={selectedPathway === 'stepvolt' ? 'bg-emerald-950/40 text-emerald-300' : ''}>
                    <td className="p-2.5 font-bold text-emerald-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Footprints className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>StepVolt</span>
                      </span>
                    </td>
                    <td className="p-2.5">PZT Ceramic Piezoelectric</td>
                    <td className="p-2.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold">
                        <Footprints className="w-3 h-3" />
                        <span>mJ · 0.1–2 mJ / step</span>
                      </span>
                    </td>
                    <td className="p-2.5">RTC timer &amp; wake-up interrupt</td>
                    <td className="p-2.5 text-neutral-400">Highly intermittent, ultra-low power</td>
                  </tr>
                  <tr className={selectedPathway === 'roadvolt' ? 'bg-amber-950/40 text-amber-300' : ''}>
                    <td className="p-2.5 font-bold text-orange-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span>RoadVolt</span>
                      </span>
                    </td>
                    <td className="p-2.5">Rack-and-Pinion Dynamo</td>
                    <td className="p-2.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/20 border border-orange-500/40 text-orange-300 font-bold">
                        <Zap className="w-3 h-3" />
                        <span>Wh · 1–5 Wh / vehicle</span>
                      </span>
                    </td>
                    <td className="p-2.5">Shelter perimeter night lights</td>
                    <td className="p-2.5 text-neutral-400">Road durability &amp; water sealing</td>
                  </tr>
                  <tr className={selectedPathway === 'brakeback' ? 'bg-sky-950/40 text-sky-300' : ''}>
                    <td className="p-2.5 font-bold text-sky-400">
                      <span className="inline-flex items-center gap-1.5">
                        <BatteryCharging className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>BrakeBack</span>
                      </span>
                    </td>
                    <td className="p-2.5">Vehicle Regenerative Inverter</td>
                    <td className="p-2.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold">
                        <BatteryCharging className="w-3 h-3" />
                        <span>kJ · 50–200 kJ / stop</span>
                      </span>
                    </td>
                    <td className="p-2.5">Vehicle traction battery</td>
                    <td className="p-2.5 text-neutral-400">Vehicle-level; not station hardware</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* CRITICAL SCIENTIFIC REALITY DISCLAIMER */}
        <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-2 text-xs text-neutral-700 leading-relaxed font-sans">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-neutral-900">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>SCIENTIFIC HONESTY: NO UNJUSTIFIED ADDITIVE CLAIMS</span>
          </div>
          <p>
            <strong>The EcoFusion overview is a conceptual systems framework, not an existing operational power grid.</strong>
          </p>
          <p>
            In electrical engineering, disparate energy sources with vast scale discrepancies (micro-joules from footsteps vs tens of watts from solar panels vs kilo-joules from moving buses) <strong>cannot be casually added together</strong> without discrete power conditioning stages, separate MPPT charge controllers, galvanic isolation, and careful accounting for conversion and storage thermodynamic losses.
          </p>
          <div className="font-mono text-[11px] text-neutral-500 pt-1 border-t border-neutral-200">
            Solvexis Smart Station documents each engineering pathway with rigorous realism, distinguishing working electronics from conceptual research innovations.
          </div>
        </div>
      </div>
    </div>
  );
};
