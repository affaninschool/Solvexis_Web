import React, { useEffect, useRef, useState } from 'react';
import {
  Bus,
  Car,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { computeRoadVoltAxlePass } from '../../utils/labPhysics';

interface RoadVoltSimulatorProps {
  reducedMotion?: boolean;
  isTabHidden?: boolean;
}

type VehiclePresetId = 'ev-car' | 'bus-24a' | 'truck';

interface VehiclePreset {
  id: VehiclePresetId;
  label: string;
  massTons: number;
  axles: number;
  wheelOffsetFront: number;
  wheelOffsetRear: number;
  color: string;
  accent: string;
}

const VEHICLES: VehiclePreset[] = [
  {
    id: 'ev-car',
    label: 'City EV (1.8 t)',
    massTons: 1.8,
    axles: 2,
    wheelOffsetFront: 34,
    wheelOffsetRear: -34,
    color: '#0F172A',
    accent: '#38BDF8',
  },
  {
    id: 'bus-24a',
    label: 'Transit Bus 24A (11.5 t)',
    massTons: 11.5,
    axles: 2,
    wheelOffsetFront: 52,
    wheelOffsetRear: -48,
    color: '#1E3A8A',
    accent: '#F59E0B',
  },
  {
    id: 'truck',
    label: 'Heavy Freight (18.0 t)',
    massTons: 18.0,
    axles: 3,
    wheelOffsetFront: 56,
    wheelOffsetRear: -54,
    color: '#374151',
    accent: '#F97316',
  },
];

function buildSpringPath(
  x: number,
  topY: number,
  bottomY: number,
  coils = 6,
  halfWidth = 6.5
): string {
  const height = Math.max(8, bottomY - topY);
  const seg = height / (coils * 2 + 2);
  let d = `M ${x} ${topY} L ${x} ${topY + seg}`;
  for (let i = 0; i < coils * 2; i++) {
    const dir = i % 2 === 0 ? -1 : 1;
    const ny = topY + seg * (i + 1.5);
    d += ` L ${x + dir * halfWidth} ${ny.toFixed(1)}`;
  }
  d += ` L ${x} ${bottomY - seg} L ${x} ${bottomY}`;
  return d;
}

interface RoadSnap {
  vehicleX: number;
  wheelAngleDeg: number;
  rampCompression: number;
  deflectionMm: number;
  flywheelDeg: number;
  flywheelRpm: number;
  dynamoVolts: number;
  dynamoWatts: number;
  bufferWh: number;
  passCount: number;
  bodyPitchDeg: number;
  statusLabel: string;
  cableGlow: number;
  particlePhase: number;
}

export const RoadVoltSimulator: React.FC<RoadVoltSimulatorProps> = ({
  reducedMotion = false,
  isTabHidden = false,
}) => {
  const [vehicleId, setVehicleId] = useState<VehiclePresetId>('bus-24a');
  const [speedKmh, setSpeedKmh] = useState<number>(28);
  const [autoFlow, setAutoFlow] = useState<boolean>(true);
  const [snap, setSnap] = useState<RoadSnap>({
    vehicleX: -120,
    wheelAngleDeg: 0,
    rampCompression: 0,
    deflectionMm: 0,
    flywheelDeg: 0,
    flywheelRpm: 0,
    dynamoVolts: 0,
    dynamoWatts: 0,
    bufferWh: 1.42,
    passCount: 0,
    bodyPitchDeg: 0,
    statusLabel: 'STANDBY — READY FOR VEHICLE',
    cableGlow: 0,
    particlePhase: 0,
  });

  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vehicleRef = useRef<VehiclePreset>(VEHICLES[1]);
  const speedRef = useRef<number>(speedKmh);
  const autoRef = useRef<boolean>(autoFlow);
  const reducedRef = useRef<boolean>(reducedMotion);
  const hiddenRef = useRef<boolean>(isTabHidden);

  const physRef = useRef({
    active: true,
    vehicleX: 110,
    wheelAngleDeg: 0,
    rampComp: 0,
    rampVel: 0,
    flywheelDeg: 0,
    flywheelOmega: 0,
    bufferWh: 1.42,
    passCount: 0,
    countedThisPass: false,
    autoWaitTimer: 0.4,
    particlePhase: 0,
    cableGlow: 0,
    historyDefl: new Array(150).fill(0) as number[],
    historyWatts: new Array(150).fill(0) as number[],
    scopeTimer: 0,
  });

  useEffect(() => {
    vehicleRef.current = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[1];
  }, [vehicleId]);

  useEffect(() => {
    speedRef.current = speedKmh;
  }, [speedKmh]);

  useEffect(() => {
    autoRef.current = autoFlow;
  }, [autoFlow]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    hiddenRef.current = isTabHidden;
  }, [isTabHidden]);

  const triggerPass = () => {
    const p = physRef.current;
    p.active = true;
    p.vehicleX = -110;
    p.countedThisPass = false;
  };

  const resetSim = () => {
    const p = physRef.current;
    p.active = false;
    p.vehicleX = -120;
    p.rampComp = 0;
    p.rampVel = 0;
    p.flywheelOmega = 0;
    p.bufferWh = 1.42;
    p.passCount = 0;
    p.countedThisPass = false;
    p.cableGlow = 0;
    p.historyDefl.fill(0);
    p.historyWatts.fill(0);
    setAutoFlow(false);
  };

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      if (!hiddenRef.current) {
        const p = physRef.current;
        const veh = vehicleRef.current;
        const passSpec = computeRoadVoltAxlePass(veh.massTons, veh.axles, speedRef.current, 16);

        const RAMP_CENTER = 350;
        const RAMP_HALF = 44;

        if (!p.active && autoRef.current && !reducedRef.current) {
          p.autoWaitTimer -= dt;
          if (p.autoWaitTimer <= 0) {
            p.active = true;
            p.vehicleX = -115;
            p.countedThisPass = false;
          }
        }

        let targetComp = 0;
        let pitchDeg = 0;
        if (p.active) {
          const pxPerSec = (speedRef.current / 28) * 235 * (reducedRef.current ? 0.5 : 1);
          p.vehicleX += pxPerSec * dt;
          p.wheelAngleDeg = (p.wheelAngleDeg + (pxPerSec * dt) / 0.22) % 360;

          const frontWorldX = p.vehicleX + veh.wheelOffsetFront;
          const rearWorldX = p.vehicleX + veh.wheelOffsetRear;
          const midWorldX = veh.axles >= 3 ? p.vehicleX - 18 : -9999;

          const axleStrike = (ax: number) => {
            const d = Math.abs(ax - RAMP_CENTER);
            if (d > RAMP_HALF) return 0;
            return Math.cos((d / RAMP_HALF) * (Math.PI / 2));
          };

          const frontStrike = axleStrike(frontWorldX);
          const midStrike = veh.axles >= 3 ? axleStrike(midWorldX) : 0;
          const rearStrike = axleStrike(rearWorldX);
          targetComp = Math.min(1, Math.max(frontStrike, midStrike, rearStrike));
          pitchDeg = (rearStrike - frontStrike) * 1.9;

          if (p.vehicleX > 815) {
            p.active = false;
            p.autoWaitTimer = 0.7;
          }
        }

        const springK = 145;
        const damperC = 19;
        const accel = (targetComp - p.rampComp) * springK - p.rampVel * damperC;
        const prevComp = p.rampComp;
        p.rampVel += accel * dt;
        p.rampComp = Math.max(0, Math.min(1.05, p.rampComp + p.rampVel * dt));

        const downwardVel = Math.max(0, p.rampComp - prevComp) / dt;
        if (downwardVel > 0.08) {
          const massGain = Math.sqrt(veh.massTons / 11.5);
          p.flywheelOmega = Math.min(58, p.flywheelOmega + downwardVel * 4.2 * massGain);
        }

        p.flywheelOmega = Math.max(0, p.flywheelOmega - p.flywheelOmega * 1.15 * dt);
        p.flywheelDeg = (p.flywheelDeg + ((p.flywheelOmega * 180) / Math.PI) * dt) % 360;

        const omegaNorm = Math.min(1, p.flywheelOmega / 34);
        const instWatts = Number((passSpec.peakDynamoWatts * omegaNorm).toFixed(1));
        const instVolts = Number((passSpec.peakDynamoVolts * Math.sqrt(omegaNorm)).toFixed(1));

        if (p.active && !p.countedThisPass && p.vehicleX > RAMP_CENTER + 95) {
          p.countedThisPass = true;
          p.passCount += 1;
          p.bufferWh = Number((p.bufferWh + passSpec.electricalYieldWh).toFixed(4));
        }

        p.cableGlow = Math.max(0, Math.min(1, omegaNorm * 1.1));
        if (omegaNorm > 0.04 && !reducedRef.current) {
          p.particlePhase = (p.particlePhase + dt * (0.4 + omegaNorm * 1.4)) % 1;
        }

        p.scopeTimer += dt;
        if (p.scopeTimer >= 0.033) {
          p.scopeTimer = 0;
          p.historyDefl.push(p.rampComp * 16);
          if (p.historyDefl.length > 150) p.historyDefl.shift();
          p.historyWatts.push(instWatts);
          if (p.historyWatts.length > 150) p.historyWatts.shift();
        }

        uiTimer += dt;
        if (uiTimer >= 0.033) {
          uiTimer = 0;
          let statusLabel = 'STANDBY — READY FOR VEHICLE';
          if (p.rampComp > 0.25) {
            statusLabel = 'AXLE STROKE: RACK DEPRESSING -> CLUTCH ENGAGED';
          } else if (p.flywheelOmega > 6) {
            statusLabel = 'FLYWHEEL COASTDOWN: BLDC CHARGING BUFFER';
          } else if (p.active) {
            statusLabel = `${veh.label.toUpperCase()} APPROACHING AT ${speedRef.current} KM/H`;
          }

          setSnap({
            vehicleX: p.vehicleX,
            wheelAngleDeg: p.wheelAngleDeg,
            rampCompression: p.rampComp,
            deflectionMm: Number((p.rampComp * 16).toFixed(1)),
            flywheelDeg: p.flywheelDeg,
            flywheelRpm: Math.round(((p.flywheelOmega * 60) / (Math.PI * 2)) * 8),
            dynamoVolts: instVolts,
            dynamoWatts: instWatts,
            bufferWh: p.bufferWh,
            passCount: p.passCount,
            bodyPitchDeg: pitchDeg,
            statusLabel,
            cableGlow: p.cableGlow,
            particlePhase: p.particlePhase,
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const canvas = scopeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 115;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#0B0F17';
    ctx.fillRect(0, 0, w, h);

    const padL = 36;
    const padR = 12;
    const padT = 14;
    const padB = 18;
    const pw = Math.max(40, w - padL - padR);
    const ph = Math.max(30, h - padT - padB);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 3; g++) {
      const y = padT + (ph * g) / 3;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + pw, y);
      ctx.stroke();
    }

    const defl = physRef.current.historyDefl;
    const watts = physRef.current.historyWatts;
    const maxW = 120;

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    defl.forEach((v, i) => {
      const x = padL + (i / (defl.length - 1)) * pw;
      const y = padT + ph - (Math.min(18, v) / 18) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    watts.forEach((v, i) => {
      const x = padL + (i / (watts.length - 1)) * pw;
      const y = padT + ph - (Math.min(maxW, v) / maxW) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.fillText('16mm', 4, padT + 6);
    ctx.fillText('0', 20, padT + ph);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('— AXLE DEFLECTION (mm)', padL + 6, h - 5);
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('— BLDC POWER (W)', padL + 165, h - 5);

    ctx.restore();
  }, [snap]);

  const activeVehicle = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[1];
  const passStats = computeRoadVoltAxlePass(activeVehicle.massTons, activeVehicle.axles, speedKmh, 16);

  const rampPeakY = 143 + snap.rampCompression * 17;
  const rackDropY = snap.rampCompression * 16;

  const renderWheel = (cx: number, cy: number, r = 13) => (
    <g transform={`translate(${cx}, ${cy})`}>
      <circle r={r} fill="#0F172A" stroke="#334155" strokeWidth="2.5" />
      <circle r={r - 4.5} fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
      <g transform={`rotate(${snap.wheelAngleDeg.toFixed(1)})`}>
        {[0, 72, 144, 216, 288].map((deg) => (
          <line
            key={deg}
            x1="0"
            y1="0"
            x2={(Math.cos((deg * Math.PI) / 180) * (r - 5)).toFixed(1)}
            y2={(Math.sin((deg * Math.PI) / 180) * (r - 5)).toFixed(1)}
            stroke="#CBD5E1"
            strokeWidth="1.4"
          />
        ))}
        <circle r="2.5" fill="#F59E0B" />
      </g>
    </g>
  );

  const getCablePoint = (t: number) => {
    const p = ((t % 1) + 1) % 1;
    if (p < 0.38) {
      return { x: 402 + (p / 0.38) * 86, y: 203 };
    }
    if (p < 0.76) {
      return { x: 488, y: 203 - ((p - 0.38) / 0.38) * 85 };
    }
    return { x: 488 + ((p - 0.76) / 0.24) * 52, y: 118 };
  };

  const roadStripeOffset = (snap.vehicleX * 0.1) % 40;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E2E4E8] p-4 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <div>
            <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 uppercase">
              INNOVATION C · VEHICULAR MECHANICAL ROADWAY RECOVERY
            </span>
            <h3 className="text-xl font-bold font-display text-neutral-900 mt-1">
              ROADVolt — Speed-Breaker Flywheel &amp; Dynamo Lab
            </h3>
            <p className="text-xs text-neutral-600 max-w-2xl">
              60fps rack-and-pinion suspension simulation: watch heavy vehicle axles compress the hinged speed-breaker plate, spin up the one-way inertia flywheel, and charge the station perimeter buffer.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={triggerPass}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-neutral-950 font-mono text-xs font-bold transition-all cursor-pointer shadow-xs"
            >
              <Bus className="w-4 h-4" />
              <span>SIMULATE PASS</span>
            </button>

            <button
              onClick={() => setAutoFlow(!autoFlow)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-md font-mono text-xs font-bold transition-all cursor-pointer border ${
                autoFlow
                  ? 'bg-neutral-900 text-amber-400 border-neutral-800'
                  : 'bg-neutral-100 text-neutral-700 border-neutral-300 hover:bg-neutral-200'
              }`}
            >
              {autoFlow ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoFlow ? 'AUTO FLOW: ON' : 'AUTO FLOW: OFF'}</span>
            </button>

            <button
              onClick={resetSim}
              className="p-2 rounded-md bg-neutral-100 hover:bg-neutral-200 text-neutral-700 cursor-pointer"
              title="Reset Simulation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-neutral-500 mr-1">VEHICLE CLASS:</span>
            {VEHICLES.map((v) => {
              const Icon = v.id === 'ev-car' ? Car : v.id === 'bus-24a' ? Bus : Truck;
              const isSel = v.id === vehicleId;
              return (
                <button
                  key={v.id}
                  onClick={() => setVehicleId(v.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                    isSel
                      ? 'bg-neutral-900 text-amber-400 border-neutral-900 font-bold'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 min-w-[210px]">
            <Gauge className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="text-[10px] font-bold text-neutral-600">SPEED:</span>
            <input
              type="range"
              min="15"
              max="42"
              step="1"
              value={speedKmh}
              onChange={(e) => setSpeedKmh(Number(e.target.value))}
              aria-label="Vehicle crossing speed in km per hour"
              className="w-24 accent-amber-500 cursor-pointer"
            />
            <span className="px-2 py-0.5 rounded bg-neutral-900 text-amber-400 font-bold tabular-nums">
              {speedKmh} km/h
            </span>
          </div>
        </div>

        <div className="bg-[#14171C] text-white p-4 sm:p-5 rounded-xl border border-neutral-800 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono border-b border-neutral-800 pb-2">
            <span className="text-amber-400 font-bold">ROADVOLT KINEMATIC &amp; FLYWHEEL STAGE</span>
            <span className="text-neutral-300 text-[11px]">{snap.statusLabel}</span>
          </div>

          <div className="h-64 w-full relative bg-[#0B0F17] rounded-lg border border-neutral-800 overflow-hidden">
            <svg viewBox="0 0 700 245" className="w-full h-full">
              <rect x="0" y="0" width="700" height="162" fill="#0B1120" />
              <rect x="28" y="88" width="44" height="74" fill="#111827" />
              <rect x="82" y="64" width="52" height="98" fill="#131C2E" />
              <rect x="148" y="96" width="38" height="66" fill="#111827" />
              <rect x="210" y="72" width="60" height="90" fill="#131C2E" />
              {[180, 488].map((lx) => (
                <g key={lx}>
                  <rect x={lx - 2} y="68" width="4" height="94" fill="#334155" />
                  <rect x={lx - 8} y="66" width="16" height="5" rx="2" fill="#475569" />
                  <circle
                    cx={lx}
                    cy="76"
                    r={16 + snap.cableGlow * 12}
                    fill="#FBBF24"
                    opacity={(0.08 + snap.cableGlow * 0.25).toFixed(2)}
                  />
                </g>
              ))}

              <rect x="0" y="162" width="700" height="83" fill="#1E293B" />
              <line x1="0" y1="162" x2="700" y2="162" stroke="#64748B" strokeWidth="2.5" />
              <line
                x1={-roadStripeOffset}
                y1="205"
                x2="740"
                y2="205"
                stroke="#FBBF24"
                strokeWidth="2"
                strokeDasharray="16 18"
                opacity="0.45"
              />

              <rect x="284" y="162" width="132" height="68" rx="3" fill="#090D16" stroke="#334155" strokeWidth="1.5" />
              <text x="292" y="224" fill="#475569" fontSize="6.5" fontFamily="monospace">
                SUBSURFACE VAULT (IP68)
              </text>

              <path d={buildSpringPath(305, rampPeakY + 8, 214, 6, 5.5)} fill="none" stroke="#94A3B8" strokeWidth="1.8" />
              <path d={buildSpringPath(395, rampPeakY + 8, 214, 6, 5.5)} fill="none" stroke="#94A3B8" strokeWidth="1.8" />

              <rect x="337" y={rampPeakY + 6} width="6" height={34 - rackDropY * 0.15} fill="#E2E8F0" rx="1" />

              <g transform="translate(362, 198)">
                <g transform={`rotate(${(snap.flywheelDeg * 2).toFixed(1)})`}>
                  <circle r="9" fill="#334155" stroke="#94A3B8" strokeWidth="1.5" />
                  {[0, 60, 120, 180, 240, 300].map((a) => (
                    <line
                      key={a}
                      x1="0"
                      y1="0"
                      x2={(Math.cos((a * Math.PI) / 180) * 10.5).toFixed(1)}
                      y2={(Math.sin((a * Math.PI) / 180) * 10.5).toFixed(1)}
                      stroke="#CBD5E1"
                      strokeWidth="2"
                    />
                  ))}
                </g>

                <g transform={`translate(22, 0) rotate(${snap.flywheelDeg.toFixed(1)})`}>
                  <circle
                    r="15"
                    fill="#1F2937"
                    stroke={snap.flywheelRpm > 40 ? '#F59E0B' : '#64748B'}
                    strokeWidth="3.5"
                  />
                  {[0, 90, 180, 270].map((a) => (
                    <line
                      key={a}
                      x1="0"
                      y1="0"
                      x2={(Math.cos((a * Math.PI) / 180) * 13).toFixed(1)}
                      y2={(Math.sin((a * Math.PI) / 180) * 13).toFixed(1)}
                      stroke="#FBBF24"
                      strokeWidth="2"
                    />
                  ))}
                  <circle r="3.5" fill="#FDE047" />
                </g>

                <rect
                  x="39"
                  y="-9"
                  width="18"
                  height="18"
                  rx="2.5"
                  fill="#0F172A"
                  stroke={snap.dynamoWatts > 2 ? '#F59E0B' : '#475569'}
                  strokeWidth="1.5"
                />
                <text x="48" y="3" fill="#FBBF24" fontSize="5.8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  BLDC
                </text>
              </g>

              <path d={`M 294 162 Q 350 ${rampPeakY.toFixed(1)} 406 162 Z`} fill="#D97706" stroke="#FBBF24" strokeWidth="2.5" />
              <text x="350" y="159" fill="#FEF3C7" fontSize="6.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                {snap.deflectionMm.toFixed(1)} mm
              </text>

              <path
                d="M 402 203 L 488 203 L 488 118 L 540 118"
                fill="none"
                stroke={snap.cableGlow > 0.15 ? '#F59E0B' : '#334155'}
                strokeWidth={snap.cableGlow > 0.15 ? 3 : 1.5}
              />
              {!reducedMotion && snap.dynamoWatts > 1.2 && (
                <>
                  {[0, 0.25, 0.5, 0.75].map((off) => {
                    const pt = getCablePoint(snap.particlePhase + off);
                    return <circle key={off} cx={pt.x.toFixed(1)} cy={pt.y.toFixed(1)} r="3" fill="#FDE047" />;
                  })}
                </>
              )}

              <g transform="translate(540, 82)">
                <rect
                  width="136"
                  height="72"
                  rx="7"
                  fill="#0F172A"
                  stroke={snap.cableGlow > 0.15 ? '#10B981' : '#334155'}
                  strokeWidth="1.8"
                />
                <text x="68" y="21" fill="#F59E0B" fontSize="9.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  WAYSIDE BUFFER
                </text>
                <text x="68" y="34" fill="#94A3B8" fontSize="7" textAnchor="middle" fontFamily="monospace">
                  12V LiFePO4 BANK
                </text>
                <text x="68" y="51" fill="#10B981" fontSize="11.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  {snap.bufferWh.toFixed(3)} Wh
                </text>
                <text x="68" y="63" fill="#64748B" fontSize="6.8" textAnchor="middle" fontFamily="monospace">
                  {snap.passCount} PASSES LOGGED
                </text>
              </g>

              <g
                transform={`translate(${snap.vehicleX.toFixed(1)}, ${(102 + snap.rampCompression * 3.5).toFixed(
                  1
                )}) rotate(${snap.bodyPitchDeg.toFixed(2)})`}
              >
                {activeVehicle.id === 'ev-car' && (
                  <g>
                    <path
                      d="M -52 46 L -48 26 L -24 14 L 18 14 L 46 28 L 54 46 Z"
                      fill={activeVehicle.color}
                      stroke={activeVehicle.accent}
                      strokeWidth="1.6"
                    />
                    <path d="M -20 17 L 15 17 L 34 27 L -26 27 Z" fill="#93C5FD" opacity="0.82" />
                    <ellipse cx="52" cy="36" rx="3" ry="2.2" fill="#FEF08A" />
                  </g>
                )}

                {activeVehicle.id === 'bus-24a' && (
                  <g>
                    <rect
                      x="-80"
                      y="-4"
                      width="160"
                      height="52"
                      rx="6"
                      fill={activeVehicle.color}
                      stroke="#60A5FA"
                      strokeWidth="1.5"
                    />
                    <rect x="-76" y="0" width="152" height="5.5" rx="2" fill="#F59E0B" />
                    {[-66, -34, -2, 30].map((wx) => (
                      <rect key={wx} x={wx} y="9" width="26" height="17" rx="2" fill="#93C5FD" opacity="0.82" />
                    ))}
                    <path d="M 60 9 L 76 9 L 76 26 L 60 26 Z" fill="#BFDBFE" opacity="0.9" />
                    <text x="-8" y="40" fill="#FFFFFF" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      SOLVEXIS BUS 24A
                    </text>
                    <ellipse cx="78" cy="39" rx="3" ry="2.5" fill="#FEF08A" />
                  </g>
                )}

                {activeVehicle.id === 'truck' && (
                  <g>
                    <rect x="-86" y="-6" width="118" height="54" rx="3" fill="#334155" stroke="#94A3B8" strokeWidth="1.4" />
                    <path d="M 35 6 L 76 6 L 84 22 L 84 48 L 35 48 Z" fill="#1E293B" stroke="#F97316" strokeWidth="1.5" />
                    <rect x="44" y="12" width="28" height="15" rx="2" fill="#93C5FD" opacity="0.85" />
                    <text x="-27" y="26" fill="#FDBA74" fontSize="7.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      18T FREIGHT AXLE
                    </text>
                  </g>
                )}

                {renderWheel(activeVehicle.wheelOffsetFront, 48, 12.5)}
                {activeVehicle.axles >= 3 && renderWheel(-18, 48, 12.5)}
                {renderWheel(activeVehicle.wheelOffsetRear, 48, 12.5)}
              </g>
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
              <span className="text-[9px] text-neutral-400 block">AXLE DEFLECTION</span>
              <span className="text-lg font-bold text-sky-400 tabular-nums">{snap.deflectionMm} mm</span>
              <span className="text-[9px] text-neutral-500 block">Axle Load: {(passStats.axleLoadN / 1000).toFixed(1)} kN</span>
            </div>
            <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
              <span className="text-[9px] text-neutral-400 block">INERTIA FLYWHEEL</span>
              <span className="text-lg font-bold text-amber-400 tabular-nums">{snap.flywheelRpm} RPM</span>
              <span className="text-[9px] text-neutral-500 block">One-way sprag clutch</span>
            </div>
            <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
              <span className="text-[9px] text-neutral-400 block">INSTANT BLDC OUTPUT</span>
              <span className="text-lg font-bold text-emerald-400 tabular-nums">{snap.dynamoWatts} W</span>
              <span className="text-[9px] text-neutral-500 block">{snap.dynamoVolts} V peak rectified</span>
            </div>
            <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
              <span className="text-[9px] text-neutral-400 block">YIELD PER PASS</span>
              <span className="text-lg font-bold text-white tabular-nums">{passStats.electricalYieldJ} J</span>
              <span className="text-[9px] text-neutral-500 block">{passStats.electricalYieldWh} Wh (26% eff)</span>
            </div>
          </div>

          <canvas
            ref={scopeCanvasRef}
            className="w-full h-28 rounded-lg border border-neutral-800/80 block"
            aria-label="Live RoadVolt mechanical deflection and BLDC generator power oscilloscope"
          />

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded bg-neutral-900 border border-neutral-800">
              <span className="text-amber-400 font-bold block text-[10px]">1. VEHICLE LOAD</span>
              <span className="text-white block font-bold">Axle Impulse</span>
              <span className="text-[10px] text-neutral-400 block mt-0.5">{passStats.mechWorkJ} J gross mechanical work</span>
            </div>
            <div className="p-2.5 rounded bg-neutral-900 border border-neutral-800">
              <span className="text-amber-400 font-bold block text-[10px]">2. CLUTCH &amp; GEARBOX</span>
              <span className="text-white block font-bold">Rack + Flywheel</span>
              <span className="text-[10px] text-neutral-400 block mt-0.5">Converts pulse stroke into spin</span>
            </div>
            <div className="p-2.5 rounded bg-neutral-900 border border-neutral-800">
              <span className="text-amber-400 font-bold block text-[10px]">3. GENERATOR</span>
              <span className="text-white block font-bold">BLDC Rectifier</span>
              <span className="text-[10px] text-neutral-400 block mt-0.5">Peak ~{passStats.peakDynamoWatts} W coastal tail</span>
            </div>
            <div className="p-2.5 rounded bg-neutral-900 border border-neutral-800">
              <span className="text-amber-400 font-bold block text-[10px]">4. WAYSIDE BUFFER</span>
              <span className="text-white block font-bold">Perimeter Lights</span>
              <span className="text-[10px] text-neutral-400 block mt-0.5">Trickle supplement (~1–5 Wh)</span>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-2 text-xs text-neutral-700 leading-relaxed font-sans">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-neutral-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>EXPLICIT ENGINEERING EVALUATION &amp; PUBLIC ROAD DISCLAIMER</span>
          </div>
          <p>
            <strong>Conceptual Model Only:</strong> Solvexis Smart Station does NOT recommend or advocate modifying existing public asphalt roads without extensive structural studies.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="p-2.5 rounded bg-white border border-neutral-200 space-y-1">
              <strong className="text-neutral-900 block font-mono text-[11px]">ROAD-SAFETY &amp; VEHICLE COMFORT:</strong>
              <p className="text-[11px]">
                Mechanical road installations must never compromise emergency vehicle braking distance, motorcycle balance, or cause severe shock loads to passenger vehicle suspension systems.
              </p>
            </div>
            <div className="p-2.5 rounded bg-white border border-neutral-200 space-y-1">
              <strong className="text-neutral-900 block font-mono text-[11px]">DURABILITY &amp; WATERPROOFING:</strong>
              <p className="text-[11px]">
                Sub-surface mechanical installations suffer extreme wear, road grit abrasion, and monsoon water pooling. Hermetic sealing and regular mechanical maintenance represent critical lifecycle hurdles.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
