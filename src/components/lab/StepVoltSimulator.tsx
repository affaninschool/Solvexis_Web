import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  AlertTriangle,
  Clock,
  Footprints,
  Lightbulb,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Zap,
} from 'lucide-react';

interface StepVoltSimulatorProps {
  reducedMotion?: boolean;
  isTabHidden?: boolean;
}

type WalkMode = 'manual' | 'walk' | 'rush';

interface Particle {
  x: number;
  y: number;
  t: number;
  polarity: 1 | -1; // +1 compression (D1/D3), -1 rebound (D2/D4)
  phase: 'ac' | 'dc';
}

interface SimSnapshot {
  compression: number; // 0..1 normalized
  deflectionMm: number;
  forceN: number;
  footY: number; // px offset above contact
  footPitchDeg: number; // heel strike -> flat -> toe off
  rawVoltage: number; // signed AC open-circuit V
  rectVoltage: number; // unidirectional DC after Schottky bridge V
  polarity: -1 | 0 | 1;
  capVoltage: number; // 0..5.0V
  capEnergyMj: number;
  totalEnergyMj: number;
  stepCount: number;
  lastStepMj: number;
  stage: number; // 0..6
  ledGlow: number; // 0..1
  rtcGlow: number; // 0..1
  wakeGlow: number; // 0..1
  lastEvent: string;
}

const CAP_MAX_ENERGY_MJ = 12.5; // Illustrative low-ESR storage buffer ceiling (at 5.0 V => C_eff = 1000 uF)
const CAP_MAX_V = 5.0;
const SCHOTTKY_DROP_V = 0.6; // 2x 1N5819 forward voltage drop (~0.3V each)

function buildSpringPath(
  x: number,
  topY: number,
  bottomY: number,
  coils = 6,
  halfWidth = 8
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

export const StepVoltSimulator: React.FC<StepVoltSimulatorProps> = ({
  reducedMotion = false,
  isTabHidden = false,
}) => {
  // User-tunable illustrative simulation parameters
  const [stepForceN, setStepForceN] = useState<number>(680); // ~69 kg adult
  const [discCount, setDiscCount] = useState<number>(12); // PZT-5H ceramic discs per modular tile
  const [walkMode, setWalkMode] = useState<WalkMode>('manual');

  const [snap, setSnap] = useState<SimSnapshot>({
    compression: 0,
    deflectionMm: 0,
    forceN: 0,
    footY: -86,
    footPitchDeg: -16,
    rawVoltage: 0,
    rectVoltage: 0,
    polarity: 0,
    capVoltage: 0.9,
    capEnergyMj: 0.4,
    totalEnergyMj: 0.4,
    stepCount: 0,
    lastStepMj: 0,
    stage: 0,
    ledGlow: 0,
    rtcGlow: 0,
    wakeGlow: 0,
    lastEvent: 'Press the floor tile or start walk mode to trigger a footfall.',
  });

  // Refs for crisp 60fps spring-damper physics & oscilloscope drawing
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const forceParamRef = useRef<number>(stepForceN);
  const discParamRef = useRef<number>(discCount);
  const walkModeRef = useRef<WalkMode>(walkMode);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const tabHiddenRef = useRef<boolean>(isTabHidden);

  const physRef = useRef({
    // Step impulse clock (-1 = idle, 0..0.95s = active gait contact sequence)
    stepClock: -1,
    autoTimer: 0.25,
    // Tile spring-damper state (x = normalized compression 0..1.15)
    x: 0,
    v: 0,
    // Electrical model (illustrative)
    rawV: 0,
    rectV: 0,
    capEnergyMj: 0.4,
    totalEnergyMj: 0.4,
    stepCount: 0,
    lastStepMj: 0,
    stage: 0,
    ledGlow: 0,
    rtcGlow: 0,
    wakeGlow: 0,
    wakeRingT: 0,
    lastEvent: 'Press the floor tile or start walk mode to trigger a footfall.',
    particles: [] as Particle[],
    // Circular history for live dual-trace oscilloscope
    acHistory: new Float32Array(220),
    dcHistory: new Float32Array(220),
    histIdx: 0,
    sampleAccum: 0,
  });

  useEffect(() => {
    forceParamRef.current = stepForceN;
  }, [stepForceN]);

  useEffect(() => {
    discParamRef.current = discCount;
  }, [discCount]);

  useEffect(() => {
    walkModeRef.current = walkMode;
  }, [walkMode]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    tabHiddenRef.current = isTabHidden;
  }, [isTabHidden]);

  // Estimate illustrative recoverable energy per footstep (realistic ~0.25 mJ to ~3.8 mJ scale)
  const computeStepYieldMj = useCallback((forceN: number, discs: number) => {
    const forceNorm = forceN / 680;
    const discNorm = discs / 12;
    const deflectionScale = 0.0028; // ~2.8 mm nominal max travel
    const mechWorkJ = forceN * deflectionScale; // ~1.9 J raw mechanical work at tile
    const effectiveCoupling = 0.00058 * Math.pow(discNorm, 0.72) * (0.85 + 0.15 * forceNorm);
    return Number(Math.max(0.18, Math.min(4.2, mechWorkJ * effectiveCoupling * 1000)).toFixed(2));
  }, []);

  const estimatedYieldMj = computeStepYieldMj(stepForceN, discCount);
  const stepsForLedBulbMin = Math.round(300000 / Math.max(0.1, estimatedYieldMj)); // 5W LED * 60s = 300 J = 300,000 mJ

  const triggerStep = useCallback(() => {
    const p = physRef.current;
    p.stepClock = 0;
    p.stepCount += 1;
    const yieldMj = computeStepYieldMj(forceParamRef.current, discParamRef.current);
    p.lastStepMj = yieldMj;
    p.lastEvent = `Heel strike registered (${forceParamRef.current} N) — ~${yieldMj.toFixed(2)} mJ illustrative yield`;
    if (reducedMotionRef.current) {
      p.capEnergyMj = Math.min(CAP_MAX_ENERGY_MJ, p.capEnergyMj + yieldMj);
      p.totalEnergyMj += yieldMj;
      p.ledGlow = 0.9;
    }
  }, [computeStepYieldMj]);

  const handleTriggerLoad = (kind: 'rtc' | 'led' | 'wake') => {
    const p = physRef.current;
    const cost = kind === 'rtc' ? 0.25 : kind === 'led' ? 1.8 : 4.5;
    if (p.capEnergyMj < cost) {
      p.lastEvent = `Buffer needs ${cost.toFixed(2)} mJ (${p.capEnergyMj.toFixed(2)} mJ stored) — take more steps.`;
      return;
    }
    p.capEnergyMj = Math.max(0, p.capEnergyMj - cost);
    if (kind === 'rtc') {
      p.rtcGlow = 1;
      p.lastEvent = `Discharged ${cost.toFixed(2)} mJ → Maintained DS3231 RTC clock tick.`;
    } else if (kind === 'led') {
      p.ledGlow = 1;
      p.lastEvent = `Discharged ${cost.toFixed(2)} mJ → Fired brief high-efficiency indicator LED pulse.`;
    } else {
      p.wakeGlow = 1;
      p.wakeRingT = 0;
      p.lastEvent = `Discharged ${cost.toFixed(2)} mJ → Sent GPIO wake-up interrupt to sleeping ESP8266.`;
    }
  };

  const handleReset = () => {
    setWalkMode('manual');
    const p = physRef.current;
    p.stepClock = -1;
    p.x = 0;
    p.v = 0;
    p.rawV = 0;
    p.rectV = 0;
    p.capEnergyMj = 0;
    p.totalEnergyMj = 0;
    p.stepCount = 0;
    p.lastStepMj = 0;
    p.stage = 0;
    p.ledGlow = 0;
    p.rtcGlow = 0;
    p.wakeGlow = 0;
    p.particles = [];
    p.acHistory.fill(0);
    p.dcHistory.fill(0);
    p.lastEvent = 'Buffer drained and counters cleared. Press the tile to test again.';
  };

  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();
    let uiAccum = 0;

    // Trigger one crisp welcome demonstration step shortly after mount so users immediately see motion
    const introTimer = window.setTimeout(() => {
      if (!document.hidden && !tabHiddenRef.current && physRef.current.stepCount === 0) {
        triggerStep();
      }
    }, 380);

    const drawScope = () => {
      const canvas = scopeCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 560;
      const cssH = canvas.clientHeight || 116;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#090D12';
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle oscilloscope reticle grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= 10; gx++) {
        const x = (gx / 10) * cssW;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 4; gy++) {
        const y = (gy / 4) * cssH;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();
      }

      // 0V center baseline
      const midY = cssH * 0.56;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(cssW, midY);
      ctx.stroke();
      ctx.setLineDash([]);

      const p = physRef.current;
      const len = p.acHistory.length;
      const vScale = (cssH * 0.42) / 28; // ±28V window

      // Trace 1: Raw Piezo AC open-circuit spike (Cyan)
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < len; i++) {
        const sample = p.acHistory[(p.histIdx + i) % len];
        const x = (i / (len - 1)) * cssW;
        const y = midY - sample * vScale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Trace 2: Rectified DC Output (Amber filled under curve)
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (let i = 0; i < len; i++) {
        const sample = p.dcHistory[(p.histIdx + i) % len];
        const x = (i / (len - 1)) * cssW;
        const y = midY - sample * vScale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.lineTo(cssW, midY);
      ctx.lineTo(0, midY);
      ctx.closePath();
      ctx.fill();

      // Axis voltage markers
      ctx.fillStyle = '#64748B';
      ctx.font = '10px monospace';
      ctx.fillText('+24V', 6, 13);
      ctx.fillText('0V', 6, midY - 3);
      ctx.fillText('-18V', 6, cssH - 6);
    };

    const loop = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.002, (now - lastMs) / 1000));
      lastMs = now;
      const p = physRef.current;

      if (!tabHiddenRef.current && !document.hidden) {
        // Auto-stepping cadence
        if (walkModeRef.current !== 'manual') {
          const interval = walkModeRef.current === 'rush' ? 0.56 : 1.18;
          p.autoTimer -= dt;
          if (p.autoTimer <= 0) {
            triggerStep();
            p.autoTimer = interval;
          }
        }

        // Gait cycle profile & external downward force pulse
        let appliedNormForce = 0;
        let footY = -84;
        let footPitchDeg = -16;
        let currentStage = 0;

        const forceRatio = forceParamRef.current / 680; // 0.51 .. 1.62

        if (p.stepClock >= 0) {
          const t = p.stepClock;
          const speedScale = walkModeRef.current === 'rush' ? 1.55 : 1.0;
          p.stepClock += dt * speedScale;

          if (t < 0.16) {
            // Stage 1: Approach
            const u = t / 0.16;
            const ease = u * u;
            footY = -84 + ease * 82;
            footPitchDeg = -18 + ease * 6;
            currentStage = 1;
          } else if (t < 0.28) {
            // Stage 2: Heel Strike Contact
            const u = (t - 0.16) / 0.12;
            appliedNormForce = Math.sin(u * Math.PI * 0.5) * forceRatio;
            footY = p.x * 26;
            footPitchDeg = -12 * (1 - u);
            currentStage = 2;
          } else if (t < 0.56) {
            // Stage 3: Full Stance & PZT Compression (double-humped biomechanical GRF!)
            const u = (t - 0.28) / 0.28;
            const grf = 0.88 + 0.24 * Math.cos((u - 0.5) * Math.PI * 2);
            appliedNormForce = grf * forceRatio;
            footY = p.x * 26;
            footPitchDeg = u * 8;
            currentStage = u < 0.55 ? 3 : 4;
          } else if (t < 0.72) {
            // Toe-off release (rebound generates negative AC piezoelectric pulse!)
            const u = (t - 0.56) / 0.16;
            appliedNormForce = Math.cos(u * Math.PI * 0.5) * 0.7 * forceRatio;
            footY = p.x * 26 - u * u * 34;
            footPitchDeg = 8 + u * 16;
            currentStage = 5;
          } else if (t < 0.98) {
            const u = (t - 0.72) / 0.26;
            footY = -34 - u * 50;
            footPitchDeg = 24 - u * 40;
            currentStage = p.ledGlow > 0.15 ? 6 : 5;
          } else {
            p.stepClock = -1;
          }
        }

        // Second-order spring-damper solver for realistic aluminum tile flex & rebound
        const stiffness = 210;
        const damping = 18.5;
        const accel = appliedNormForce * 165 - stiffness * p.x - damping * p.v;
        p.v += accel * dt;
        p.x = Math.max(0, Math.min(1.18, p.x + p.v * dt));
        if (p.x === 0 && p.v < 0) p.v *= -0.15;

        // Open-circuit piezoelectric voltage is proportional to strain rate (dv/dt ≈ tile velocity v)
        const discFactor = 0.65 + (discParamRef.current / 24) * 0.85;
        const targetRawV = Math.max(-26, Math.min(27, p.v * 3.15 * discFactor));
        p.rawV += (targetRawV - p.rawV) * Math.min(1, dt * 26);
        const absV = Math.abs(p.rawV);
        p.rectV = absV > SCHOTTKY_DROP_V ? absV - SCHOTTKY_DROP_V : 0;

        // Integrate realistic illustrative micro-energy into capacitor proportional to rectified power
        if (p.rectV > 0.4) {
          const harvestRate = (p.rectV * p.rectV) * 0.0085 * (discParamRef.current / 12);
          const addedMj = harvestRate * dt;
          p.capEnergyMj = Math.min(CAP_MAX_ENERGY_MJ, p.capEnergyMj + addedMj);
          p.totalEnergyMj += addedMj;

          // Emit animated electron flow droplets entering full-bridge rectifier
          if (Math.random() < dt * Math.min(34, p.rectV * 2.1) && p.particles.length < 32) {
            const polarity: 1 | -1 = p.rawV >= 0 ? 1 : -1;
            p.particles.push({ x: 256, y: 184, t: 0, polarity, phase: 'ac' });
          }

          // Subtle micro-flash on board indicator LED during peak charge delivery
          if (p.rectV > 6 && p.ledGlow < 0.48) {
            p.ledGlow = Math.min(0.65, p.ledGlow + dt * 3.2);
          }
        }

        // Advance charge droplets
        for (let i = p.particles.length - 1; i >= 0; i--) {
          const pt = p.particles[i];
          pt.t += dt * 1.85;
          if (pt.t >= 1) {
            if (pt.phase === 'ac') {
              pt.phase = 'dc';
              pt.t = 0;
            } else {
              p.particles.splice(i, 1);
            }
          }
        }

        // Natural glow decay for micro-loads
        p.ledGlow = Math.max(0, p.ledGlow - dt * 1.45);
        p.rtcGlow = Math.max(0, p.rtcGlow - dt * 1.6);
        p.wakeGlow = Math.max(0, p.wakeGlow - dt * 0.95);
        if (p.wakeGlow > 0) p.wakeRingT = (p.wakeRingT + dt * 1.8) % 1;

        // Push samples to circular oscilloscope buffer at steady ~65 Hz
        p.sampleAccum += dt;
        while (p.sampleAccum >= 1 / 65) {
          p.sampleAccum -= 1 / 65;
          p.acHistory[p.histIdx] = p.rawV;
          p.dcHistory[p.histIdx] = p.rectV;
          p.histIdx = (p.histIdx + 1) % p.acHistory.length;
        }

        drawScope();

        // Sync lightweight React snapshot at ~30 fps for buttery SVG articulation without churn
        uiAccum += dt;
        if (uiAccum >= 1 / 30) {
          uiAccum = 0;
          const capV = CAP_MAX_V * Math.sqrt(Math.max(0, p.capEnergyMj) / CAP_MAX_ENERGY_MJ);
          const polarity: -1 | 0 | 1 = p.rawV > 0.7 ? 1 : p.rawV < -0.7 ? -1 : 0;
          if (currentStage === 0 && (p.ledGlow > 0.25 || p.rtcGlow > 0.25 || p.wakeGlow > 0.25)) {
            currentStage = 6;
          } else if (currentStage === 0 && p.rectV > 0.8) {
            currentStage = 4;
          }
          setSnap({
            compression: Math.min(1, p.x),
            deflectionMm: Number((p.x * 3.2).toFixed(2)),
            forceN: Math.round(appliedNormForce * 680),
            footY,
            footPitchDeg,
            rawVoltage: Number(p.rawV.toFixed(1)),
            rectVoltage: Number(p.rectV.toFixed(1)),
            polarity,
            capVoltage: Number(capV.toFixed(2)),
            capEnergyMj: Number(p.capEnergyMj.toFixed(2)),
            totalEnergyMj: Number(p.totalEnergyMj.toFixed(2)),
            stepCount: p.stepCount,
            lastStepMj: p.lastStepMj,
            stage: currentStage,
            ledGlow: p.ledGlow,
            rtcGlow: p.rtcGlow,
            wakeGlow: p.wakeGlow,
            lastEvent: p.lastEvent,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(introTimer);
    };
  }, [triggerStep]);

  // Derived SVG layout geometry from live compression (0..1)
  const travelPx = snap.compression * 24;
  const topPlateY = 148 + travelPx;
  const piezoEdgeY = 178 + travelPx * 0.55;
  const piezoBowY = piezoEdgeY + snap.compression * 13;
  const baseFloorY = 228;
  const capFillRatio = Math.min(1, snap.capEnergyMj / CAP_MAX_ENERGY_MJ);
  const capFillH = Math.round(capFillRatio * 84);
  const posActive = snap.polarity === 1;
  const negActive = snap.polarity === -1;
  const dcActive = snap.rectVoltage > 0.7;

  // Compute particle screen coordinates along real schematic wires
  const renderedParticles = physRef.current.particles.map((pt, idx) => {
    let cx = 290;
    let cy = 152;
    const u = pt.t;
    if (pt.phase === 'ac') {
      if (pt.polarity === 1) {
        // Upper electrode (188, piezoEdgeY-2) -> (290, piezoEdgeY-2) -> (290, 152) -> (368, 152) -> D1 -> (424, 96)
        if (u < 0.32) {
          const k = u / 0.32;
          cx = 188 + (290 - 188) * k;
          cy = piezoEdgeY - 2;
        } else if (u < 0.48) {
          const k = (u - 0.32) / 0.16;
          cx = 290;
          cy = piezoEdgeY - 2 + (152 - (piezoEdgeY - 2)) * k;
        } else if (u < 0.72) {
          const k = (u - 0.48) / 0.24;
          cx = 290 + (368 - 290) * k;
          cy = 152;
        } else {
          const k = (u - 0.72) / 0.28;
          cx = 368 + (424 - 368) * k;
          cy = 152 + (96 - 152) * k;
        }
      } else {
        // Rebound lower electrode (188, piezoEdgeY+6) -> (312, 222) -> (502, 222) -> (502, 152) -> (480, 152) -> D2 -> (424, 96)
        if (u < 0.25) {
          const k = u / 0.25;
          cx = 188 + (312 - 188) * k;
          cy = piezoEdgeY + 6 + (222 - (piezoEdgeY + 6)) * k;
        } else if (u < 0.56) {
          const k = (u - 0.25) / 0.31;
          cx = 312 + (502 - 312) * k;
          cy = 222;
        } else if (u < 0.74) {
          const k = (u - 0.56) / 0.18;
          cx = 502;
          cy = 222 + (152 - 222) * k;
        } else {
          const k = (u - 0.74) / 0.26;
          cx = 480 + (424 - 480) * k;
          cy = 152 + (96 - 152) * k;
        }
      }
    } else {
      // Unidirectional rectified DC bus: (424, 96) -> (612, 96) -> cap anode (612, 114)
      if (u < 0.88) {
        const k = u / 0.88;
        cx = 424 + (612 - 424) * k;
        cy = 96;
      } else {
        const k = (u - 0.88) / 0.12;
        cx = 612;
        cy = 96 + (114 - 96) * k;
      }
    }
    const fill = pt.phase === 'dc' ? '#FBBF24' : pt.polarity === 1 ? '#22D3EE' : '#FB923C';
    return <circle key={idx} cx={cx} cy={cy} r={pt.phase === 'dc' ? 4.2 : 3.6} fill={fill} opacity={0.95} />;
  });

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E2E4E8] p-4 sm:p-6 shadow-xs space-y-5">
        {/* Header & Primary Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-100 pb-4">
          <div className="space-y-1">
            <p className="text-[11px] font-mono font-semibold text-emerald-700 tracking-wide">
              Innovation B · Kinetic Sub-Floor Harvesting · Illustrative Physics Simulation
            </p>
            <h3 className="text-xl sm:text-2xl font-bold font-display text-neutral-900">
              STEPVolt — Piezoelectric Tile &amp; Rectifier Bench
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-2xl leading-relaxed">
              Click directly on the cutaway tile or run pedestrian flow to watch real spring-damper compression flex the PZT-5H ceramic discs, alternate Schottky bridge diodes (D1–D4), and trickle-charge the storage capacitor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              id="stepvolt-step-once-btn"
              onClick={triggerStep}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-mono text-xs font-bold transition-all cursor-pointer shadow-xs"
            >
              <Footprints className="w-4 h-4" />
              <span>Press Tile (Step)</span>
            </button>

            <div className="inline-flex items-center rounded-lg bg-neutral-100 border border-neutral-200 p-0.5 font-mono text-[11px]">
              {(
                [
                  { id: 'manual', label: 'Manual' },
                  { id: 'walk', label: 'Walk' },
                  { id: 'rush', label: 'Rush Hour' },
                ] as { id: WalkMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  id={`stepvolt-mode-${m.id}`}
                  onClick={() => setWalkMode(m.id)}
                  className={`px-2.5 py-1.5 rounded-md font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    walkMode === m.id
                      ? 'bg-[#14171C] text-white shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {m.id !== 'manual' && walkMode === m.id ? (
                    <Pause className="w-3 h-3 text-emerald-400" />
                  ) : m.id !== 'manual' ? (
                    <Play className="w-3 h-3" />
                  ) : null}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <button
              id="stepvolt-reset-btn"
              onClick={handleReset}
              className="p-2.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-700 cursor-pointer transition-colors"
              title="Discharge capacitor and reset step count"
              aria-label="Reset StepVolt simulation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dark Lab Stage */}
        <div className="bg-[#0F131A] text-white rounded-xl border border-neutral-800 p-4 sm:p-5 space-y-4">
          {/* Top Metric Readouts (Clean unboxed typography, tabular numerals) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pb-3 border-b border-neutral-800 font-mono">
            <div>
              <span className="text-[10px] text-slate-400 block">Steps Logged</span>
              <span className="text-lg font-bold tabular-nums text-white">{snap.stepCount}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Tile Deflection</span>
              <span className="text-lg font-bold tabular-nums text-emerald-400">
                {snap.deflectionMm.toFixed(2)} mm
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Piezo AC Instant</span>
              <span
                className={`text-lg font-bold tabular-nums ${
                  snap.rawVoltage > 0.5
                    ? 'text-cyan-300'
                    : snap.rawVoltage < -0.5
                    ? 'text-orange-300'
                    : 'text-slate-300'
                }`}
              >
                {snap.rawVoltage >= 0 ? '+' : ''}
                {snap.rawVoltage.toFixed(1)} V
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Buffer Voltage</span>
              <span className="text-lg font-bold tabular-nums text-amber-300">
                {snap.capVoltage.toFixed(2)} / {CAP_MAX_V.toFixed(1)} V
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-400 block">Stored Energy</span>
              <span className="text-lg font-bold tabular-nums text-emerald-300">
                {snap.capEnergyMj.toFixed(2)} mJ
              </span>
            </div>
          </div>

          {/* Interactive Cutaway Schematic SVG */}
          <div className="relative w-full rounded-lg border border-slate-800 bg-[#080B10] overflow-hidden">
            <svg
              viewBox="0 0 880 288"
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Animated StepVolt piezoelectric floor tile cutaway, Schottky bridge rectifier, supercapacitor buffer, and micro-load indicators"
            >
              <defs>
                {/* Metallic aluminum pressure plate gradient */}
                <linearGradient id="sv-alu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#CBD5E1" />
                  <stop offset="50%" stopColor="#64748B" />
                  <stop offset="100%" stopColor="#334155" />
                </linearGradient>
                {/* Anti-slip rubber tile gradient */}
                <linearGradient id="sv-rubber" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#334155" />
                  <stop offset="100%" stopColor="#0F172A" />
                </linearGradient>
                {/* Sneaker upper gradient */}
                <linearGradient id="sv-shoe" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="65%" stopColor="#047857" />
                  <stop offset="100%" stopColor="#064E3B" />
                </linearGradient>
                {/* PZT Ceramic brass + stress glow */}
                <linearGradient id="sv-brass" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#B45309" />
                  <stop offset="50%" stopColor="#FBBF24" />
                  <stop offset="100%" stopColor="#B45309" />
                </linearGradient>
                <linearGradient id="sv-cap-fill" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#059669" />
                  <stop offset="60%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#FBBF24" />
                </linearGradient>
                <radialGradient id="sv-led-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.95" />
                  <stop offset="45%" stopColor="#10B981" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="sv-stress" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={negActive ? '#FB923C' : '#22D3EE'} stopOpacity="0.85" />
                  <stop offset="100%" stopColor={negActive ? '#FB923C' : '#22D3EE'} stopOpacity="0" />
                </radialGradient>
                {/* Blueprint background dot grid */}
                <pattern id="sv-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <circle cx="1" cy="1" r="0.9" fill="rgba(148,163,184,0.14)" />
                </pattern>
              </defs>

              <rect x="0" y="0" width="880" height="288" fill="url(#sv-grid)" />

              {/* Section column headers inside diagram */}
              <text x="140" y="22" fill="#94A3B8" fontSize="10" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                1. CLICKABLE PZT-5H TILE CUTAWAY
              </text>
              <text x="424" y="22" fill="#94A3B8" fontSize="10" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                2. SCHOTTKY FULL-BRIDGE (1N5819)
              </text>
              <text x="612" y="22" fill="#94A3B8" fontSize="10" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                3. CAPACITOR
              </text>
              <text x="774" y="22" fill="#94A3B8" fontSize="10" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                4. MICRO-LOADS
              </text>

              {/* ================= STAGE 1: REALISTIC FLOOR TILE + SHOE ================= */}
              <g
                onClick={triggerStep}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Press StepVolt piezoelectric floor tile"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerStep();
                  }
                }}
              >
                {/* Invisible hit box for easy clicking */}
                <rect x="28" y="34" width="224" height="236" fill="transparent" />

                {/* Concrete sidewalk base surrounding flush tray */}
                <rect x="20" y="230" width="240" height="36" rx="4" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
                <text x="140" y="252" fill="#94A3B8" fontSize="9.5" textAnchor="middle" fontFamily="monospace">
                  IP65 STEEL TRAY · PLATFORM BASE
                </text>

                {/* Recessed cavity interior */}
                <rect x="44" y="160" width="192" height="70" fill="#0B111A" stroke="#475569" strokeWidth="1.5" />
                {/* Side seal wall flanges */}
                <rect x="34" y="156" width="10" height="74" fill="#475569" />
                <rect x="236" y="156" width="10" height="74" fill="#475569" />

                {/* Twin realistic zigzag helical return springs */}
                <path
                  d={buildSpringPath(68, topPlateY + 18, baseFloorY, 6, 8)}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <path
                  d={buildSpringPath(212, topPlateY + 18, baseFloorY, 6, 8)}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* Rigid outer saddle supports holding brass piezo disc stack edges */}
                <rect x="86" y={piezoEdgeY + 2} width="10" height={baseFloorY - piezoEdgeY - 2} fill="#475569" />
                <rect x="184" y={piezoEdgeY + 2} width="10" height={baseFloorY - piezoEdgeY - 2} fill="#475569" />

                {/* Stress-strain polarization halo beneath deformed PZT ceramic */}
                {snap.compression > 0.06 && (
                  <ellipse
                    cx="140"
                    cy={piezoBowY + 4}
                    rx={48 + snap.compression * 18}
                    ry={14 + snap.compression * 10}
                    fill="url(#sv-stress)"
                    opacity={Math.min(0.95, snap.compression * 1.1)}
                  />
                )}

                {/* Bowed Brass Substrate Plate */}
                <path
                  d={`M 88 ${piezoEdgeY} Q 140 ${piezoBowY + 8} 192 ${piezoEdgeY}`}
                  fill="none"
                  stroke="url(#sv-brass)"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                {/* Bowed PZT-5H Silvered Ceramic Layer */}
                <path
                  d={`M 98 ${piezoEdgeY - 4} Q 140 ${piezoBowY + 3} 182 ${piezoEdgeY - 4}`}
                  fill="none"
                  stroke={posActive ? '#22D3EE' : negActive ? '#FB923C' : '#E2E8F0'}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                {/* Dynamic +/- Dipole Polarization Charges inside flexed disc */}
                {snap.compression > 0.14 && (
                  <g fontFamily="monospace" fontSize="9" fontWeight="bold" textAnchor="middle">
                    <text x="120" y={piezoBowY - 6} fill={posActive ? '#67E8F9' : '#FDBA74'}>
                      {negActive ? '−' : '+'}
                    </text>
                    <text x="140" y={piezoBowY - 4} fill={posActive ? '#67E8F9' : '#FDBA74'}>
                      {negActive ? '−' : '+'}
                    </text>
                    <text x="160" y={piezoBowY - 6} fill={posActive ? '#67E8F9' : '#FDBA74'}>
                      {negActive ? '−' : '+'}
                    </text>
                    <text x="120" y={piezoBowY + 17} fill={posActive ? '#FDBA74' : '#67E8F9'}>
                      {negActive ? '+' : '−'}
                    </text>
                    <text x="140" y={piezoBowY + 19} fill={posActive ? '#FDBA74' : '#67E8F9'}>
                      {negActive ? '+' : '−'}
                    </text>
                    <text x="160" y={piezoBowY + 17} fill={posActive ? '#FDBA74' : '#67E8F9'}>
                      {negActive ? '+' : '−'}
                    </text>
                  </g>
                )}

                <text x="140" y="222" fill="#CBD5E1" fontSize="8" textAnchor="middle" fontFamily="monospace">
                  {discCount}× PZT-5H CERAMIC ARRAY
                </text>

                {/* Central Elastomer Force Concentrator Plunger under Top Plate */}
                <rect
                  x="130"
                  y={topPlateY + 18}
                  width="20"
                  height={Math.max(8, piezoBowY - 6 - (topPlateY + 18))}
                  rx="2"
                  fill="#0EA5E9"
                  opacity="0.9"
                />

                {/* Aluminum Structural Load-Spreader Plate */}
                <rect x="46" y={topPlateY + 10} width="188" height="9" rx="2" fill="url(#sv-alu)" />

                {/* Top Anti-Slip EPDM Rubber Modular Tile */}
                <rect
                  x="40"
                  y={topPlateY}
                  width="200"
                  height="11"
                  rx="3"
                  fill="url(#sv-rubber)"
                  stroke={snap.compression > 0.1 ? '#34D399' : '#475569'}
                  strokeWidth="1.4"
                />
                {/* Embossed surface traction ribs */}
                {[-76, -52, -28, -4, 20, 44, 68].map((rx) => (
                  <rect
                    key={rx}
                    x={140 + rx}
                    y={topPlateY - 2}
                    width="12"
                    height="2.5"
                    rx="1"
                    fill="#64748B"
                  />
                ))}
                {/* Glowing cyan-emerald status rim LED */}
                <rect
                  x="44"
                  y={topPlateY + 8.5}
                  width="192"
                  height="2.4"
                  rx="1"
                  fill={snap.compression > 0.08 ? '#34D399' : '#0F766E'}
                  opacity={0.45 + snap.compression * 0.55}
                />

                {/* Downward Force Vector Arrows during active heel-strike / stance */}
                {snap.forceN > 40 && (
                  <g opacity={Math.min(1, snap.forceN / 450)}>
                    {[96, 140, 184].map((fx) => (
                      <g key={fx}>
                        <line
                          x1={fx}
                          y1={topPlateY - 46}
                          x2={fx}
                          y2={topPlateY - 12}
                          stroke="#FBBF24"
                          strokeWidth="2.5"
                        />
                        <polygon
                          points={`${fx - 5},${topPlateY - 14} ${fx + 5},${topPlateY - 14} ${fx},${topPlateY - 5}`}
                          fill="#FBBF24"
                        />
                      </g>
                    ))}
                    <text
                      x="140"
                      y={topPlateY - 52}
                      fill="#FDE68A"
                      fontSize="10"
                      fontWeight="bold"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      ↓ {snap.forceN} N
                    </text>
                  </g>
                )}

                {/* Articulated Stylized Commuter Sneaker with Heel-Strike Pitch */}
                <g transform={`translate(140, ${144 + snap.footY}) rotate(${snap.footPitchDeg})`}>
                  {/* Lower trouser/ankle */}
                  <rect x="-42" y="-76" width="32" height="44" rx="5" fill="#334155" stroke="#475569" strokeWidth="1" />
                  <rect x="-40" y="-36" width="28" height="14" fill="#F1F5F9" />
                  {/* Shoe upper */}
                  <path
                    d="M -46 -26 L -8 -26 C 8 -26 24 -12 52 -9 C 62 -8 66 -2 64 4 L -48 4 C -54 4 -55 -14 -46 -26 Z"
                    fill="url(#sv-shoe)"
                    stroke="#34D399"
                    strokeWidth="1.2"
                  />
                  {/* Laces & accent stripe */}
                  <path d="M -28 -8 L 12 -8 L 28 -1" fill="none" stroke="#FBBF24" strokeWidth="2.6" strokeLinecap="round" />
                  <line x1="-2" y1="-21" x2="4" y2="-16" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" />
                  <line x1="7" y1="-17" x2="13" y2="-12" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" />
                  {/* Cushioned midsole */}
                  <rect x="-51" y="0" width="116" height="7" rx="3" fill="#E2E8F0" />
                  {/* Tread outsole */}
                  <rect x="-50" y="6" width="114" height="3.5" rx="1.5" fill="#0F172A" />
                </g>
              </g>

              {/* ================= AC ELECTRODE LEADS TO BRIDGE ================= */}
              <path
                d={`M 188 ${piezoEdgeY - 2} L 290 ${piezoEdgeY - 2} L 290 152 L 368 152`}
                fill="none"
                stroke={posActive ? '#22D3EE' : negActive ? '#FB923C' : '#334155'}
                strokeWidth={posActive || negActive ? 2.8 : 1.6}
              />
              <path
                d={`M 188 ${piezoEdgeY + 6} L 312 ${piezoEdgeY + 6} L 312 222 L 502 222 L 502 152 L 480 152`}
                fill="none"
                stroke={negActive ? '#FB923C' : posActive ? '#0891B2' : '#334155'}
                strokeWidth={posActive || negActive ? 2.4 : 1.5}
              />
              <text x="302" y="138" fill="#67E8F9" fontSize="8.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                {posActive ? 'AC +PEAK' : negActive ? 'AC −REBOUND' : 'RAW AC'}
              </text>

              {/* ================= STAGE 2: SCHOTTKY FULL-BRIDGE DIAMOND ================= */}
              <g>
                <rect x="342" y="64" width="164" height="174" rx="10" fill="#0F172A" stroke="#1E293B" strokeWidth="1.5" />

                {/* D1: Left (368,152) -> Top (424,96) [Active on + compression] */}
                <line
                  x1="368"
                  y1="152"
                  x2="424"
                  y2="96"
                  stroke={posActive ? '#22D3EE' : '#475569'}
                  strokeWidth={posActive ? 3.2 : 1.8}
                />
                <polygon
                  points="391,129 403,117 399,131"
                  fill={posActive ? '#22D3EE' : '#64748B'}
                />
                <text x="377" y="114" fill={posActive ? '#67E8F9' : '#64748B'} fontSize="9" fontFamily="monospace" fontWeight="bold">
                  D1
                </text>

                {/* D2: Right (480,152) -> Top (424,96) [Active on - rebound] */}
                <line
                  x1="480"
                  y1="152"
                  x2="424"
                  y2="96"
                  stroke={negActive ? '#FB923C' : '#475569'}
                  strokeWidth={negActive ? 3.2 : 1.8}
                />
                <polygon
                  points="457,129 445,117 449,131"
                  fill={negActive ? '#FB923C' : '#64748B'}
                />
                <text x="459" y="114" fill={negActive ? '#FDBA74' : '#64748B'} fontSize="9" fontFamily="monospace" fontWeight="bold">
                  D2
                </text>

                {/* D4: Bottom (424,208) -> Left (368,152) [Return on - rebound] */}
                <line
                  x1="424"
                  y1="208"
                  x2="368"
                  y2="152"
                  stroke={negActive ? '#FB923C' : '#475569'}
                  strokeWidth={negActive ? 3.0 : 1.8}
                />
                <text x="375" y="196" fill={negActive ? '#FDBA74' : '#64748B'} fontSize="9" fontFamily="monospace" fontWeight="bold">
                  D4
                </text>

                {/* D3: Bottom (424,208) -> Right (480,152) [Return on + compression] */}
                <line
                  x1="424"
                  y1="208"
                  x2="480"
                  y2="152"
                  stroke={posActive ? '#22D3EE' : '#475569'}
                  strokeWidth={posActive ? 3.0 : 1.8}
                />
                <text x="458" y="196" fill={posActive ? '#67E8F9' : '#64748B'} fontSize="9" fontFamily="monospace" fontWeight="bold">
                  D3
                </text>

                {/* Diamond terminals */}
                <circle cx="368" cy="152" r="4.5" fill={posActive ? '#22D3EE' : '#94A3B8'} />
                <circle cx="480" cy="152" r="4.5" fill={negActive ? '#FB923C' : '#94A3B8'} />
                <circle cx="424" cy="96" r="5" fill={dcActive ? '#FBBF24' : '#94A3B8'} />
                <circle cx="424" cy="208" r="4.5" fill="#64748B" />

                <text x="424" y="84" fill="#FBBF24" fontSize="9" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  +DC OUT ({snap.rectVoltage.toFixed(1)}V)
                </text>
                <text x="424" y="156" fill="#CBD5E1" fontSize="8.5" textAnchor="middle" fontFamily="monospace">
                  {posActive ? 'D1 + D3 ON' : negActive ? 'D2 + D4 ON' : 'IDLE'}
                </text>
                <text x="424" y="230" fill="#64748B" fontSize="8" textAnchor="middle" fontFamily="monospace">
                  −GND REF (Vf ≈ 0.6V)
                </text>
              </g>

              {/* ================= RECTIFIED DC BUS TO CAPACITOR ================= */}
              <path
                d="M 424 96 L 612 96 L 612 114"
                fill="none"
                stroke={dcActive ? '#FBBF24' : '#475569'}
                strokeWidth={dcActive ? 3.2 : 1.8}
              />
              <path d="M 424 208 L 760 208" fill="none" stroke="#334155" strokeWidth="1.6" />

              {/* Animated Charge Droplets */}
              {renderedParticles}

              {/* ================= STAGE 3: CUTAWAY CAPACITOR BUFFER ================= */}
              <g>
                <rect x="572" y="114" width="80" height="106" rx="10" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
                <rect x="582" y="108" width="60" height="8" rx="2" fill="#94A3B8" />
                {/* Inner charge glass column */}
                <rect x="582" y="124" width="60" height="86" rx="5" fill="#020617" stroke="#1E293B" />
                {capFillH > 0 && (
                  <rect
                    x="584"
                    y={208 - capFillH}
                    width="56"
                    height={capFillH}
                    rx="4"
                    fill="url(#sv-cap-fill)"
                  />
                )}
                <text x="612" y="162" fill="#FFFFFF" fontSize="13" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                  {snap.capVoltage.toFixed(2)}V
                </text>
                <text x="612" y="177" fill="#D1FAE5" fontSize="8.5" textAnchor="middle" fontFamily="monospace">
                  {snap.capEnergyMj.toFixed(2)} mJ
                </text>
                <text x="612" y="236" fill="#94A3B8" fontSize="8.5" textAnchor="middle" fontFamily="monospace">
                  1000 µF LOW-ESR
                </text>
              </g>

              {/* ================= STAGE 4: MICRO-LOAD OUTPUTS ================= */}
              <path d="M 652 132 L 722 132" fill="none" stroke={snap.ledGlow > 0.05 ? '#34D399' : '#334155'} strokeWidth="2" />
              <path d="M 652 96 L 690 96 L 690 80 L 722 80" fill="none" stroke={snap.rtcGlow > 0.05 ? '#38BDF8' : '#334155'} strokeWidth="1.6" />
              <path d="M 652 178 L 722 178" fill="none" stroke={snap.wakeGlow > 0.05 ? '#FBBF24' : '#334155'} strokeWidth="1.8" />

              {/* Load A: RTC Backup */}
              <g transform="translate(722, 62)">
                <rect
                  width="126"
                  height="36"
                  rx="6"
                  fill={snap.rtcGlow > 0.05 ? '#0C4A6E' : '#111827'}
                  stroke={snap.rtcGlow > 0.05 ? '#38BDF8' : '#334155'}
                  strokeWidth="1.5"
                />
                <text x="12" y="16" fill="#E2E8F0" fontSize="9" fontFamily="monospace" fontWeight="bold">
                  RTC CLOCK TICK
                </text>
                <text x="12" y="28" fill="#7DD3FC" fontSize="8" fontFamily="monospace">
                  0.25 mJ · {snap.rtcGlow > 0.05 ? 'SYNCED' : 'STANDBY'}
                </text>
              </g>

              {/* Load B: High-Efficiency Indicator LED */}
              <g transform="translate(722, 112)">
                <rect
                  width="126"
                  height="42"
                  rx="6"
                  fill="#111827"
                  stroke={snap.ledGlow > 0.1 ? '#34D399' : '#334155'}
                  strokeWidth="1.5"
                />
                {snap.ledGlow > 0.02 && (
                  <circle cx="22" cy="21" r={12 + snap.ledGlow * 18} fill="url(#sv-led-glow)" opacity={snap.ledGlow} />
                )}
                <circle
                  cx="22"
                  cy="21"
                  r="8"
                  fill={snap.ledGlow > 0.12 ? '#34D399' : '#1F2937'}
                  stroke={snap.ledGlow > 0.12 ? '#A7F3D0' : '#475569'}
                  strokeWidth="1.5"
                />
                <text x="38" y="18" fill="#E2E8F0" fontSize="9" fontFamily="monospace" fontWeight="bold">
                  MICRO-LED
                </text>
                <text x="38" y="31" fill="#6EE7B7" fontSize="8" fontFamily="monospace">
                  1.80 mJ PULSE
                </text>
              </g>

              {/* Load C: ESP8266 Wake Interrupt */}
              <g transform="translate(722, 162)">
                <rect
                  width="126"
                  height="38"
                  rx="6"
                  fill={snap.wakeGlow > 0.05 ? '#451A03' : '#111827'}
                  stroke={snap.wakeGlow > 0.05 ? '#FBBF24' : '#334155'}
                  strokeWidth="1.5"
                />
                {snap.wakeGlow > 0.05 && (
                  <circle
                    cx="108"
                    cy="19"
                    r={5 + physRef.current.wakeRingT * 14}
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth="1.5"
                    opacity={1 - physRef.current.wakeRingT}
                  />
                )}
                <text x="12" y="16" fill="#E2E8F0" fontSize="9" fontFamily="monospace" fontWeight="bold">
                  ESP8266 WAKE
                </text>
                <text x="12" y="29" fill="#FDE68A" fontSize="8" fontFamily="monospace">
                  4.50 mJ · {snap.wakeGlow > 0.05 ? 'IRQ SENT!' : 'DEEP SLEEP'}
                </text>
              </g>

              {/* Micro-hint at bottom */}
              <text x="140" y="279" fill="#6EE7B7" fontSize="8.5" textAnchor="middle" fontFamily="monospace">
                Tip: Click directly on the tile above to stomp
              </text>
              <text x="612" y="279" fill="#94A3B8" fontSize="8.5" textAnchor="middle" fontFamily="monospace">
                {snap.lastEvent}
              </text>
            </svg>
          </div>

          {/* Live Dual-Trace Oscilloscope + Micro-Load Test Buttons */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 bg-[#090D12] rounded-lg border border-slate-800 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                <span className="font-bold text-slate-200">Live Voltage Oscilloscope (Simulated)</span>
                <div className="flex items-center gap-3">
                  <span className="text-cyan-300 font-semibold">— Raw Piezo AC (±V)</span>
                  <span className="text-amber-300 font-semibold">— Rectified DC (|V|−0.6V)</span>
                </div>
              </div>
              <canvas
                ref={scopeCanvasRef}
                className="w-full h-[112px] rounded border border-slate-800/80 block"
                aria-label="Live oscilloscope trace showing AC piezo voltage spike and rectified DC pulse"
              />
            </div>

            <div className="lg:col-span-4 bg-[#090D12] rounded-lg border border-slate-800 p-3 flex flex-col justify-between gap-2.5">
              <div>
                <span className="text-[10px] font-mono font-bold text-slate-200 block">
                  Test Stored Energy on Micro-Loads
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  Cumulative harvested: {snap.totalEnergyMj.toFixed(2)} mJ
                </span>
              </div>
              <div className="space-y-1.5 font-mono text-[11px]">
                <button
                  onClick={() => handleTriggerLoad('rtc')}
                  disabled={snap.capEnergyMj < 0.25}
                  className="w-full px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-sky-300 font-semibold flex items-center justify-between cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Pulse RTC Clock</span>
                  </span>
                  <span className="tabular-nums">0.25 mJ</span>
                </button>
                <button
                  onClick={() => handleTriggerLoad('led')}
                  disabled={snap.capEnergyMj < 1.8}
                  className="w-full px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-emerald-300 font-semibold flex items-center justify-between cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Flash Indicator LED</span>
                  </span>
                  <span className="tabular-nums">1.80 mJ</span>
                </button>
                <button
                  onClick={() => handleTriggerLoad('wake')}
                  disabled={snap.capEnergyMj < 4.5}
                  className="w-full px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-amber-300 font-semibold flex items-center justify-between cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5" />
                    <span>ESP8266 Wake IRQ</span>
                  </span>
                  <span className="tabular-nums">4.50 mJ</span>
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Parameter Sliders */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-neutral-800 font-mono text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="sv-force-slider" className="text-slate-300 font-semibold">
                  Footstep Force
                </label>
                <span className="text-emerald-300 font-bold tabular-nums">{stepForceN} N</span>
              </div>
              <input
                id="sv-force-slider"
                type="range"
                min={350}
                max={1100}
                step={10}
                value={stepForceN}
                onChange={(e) => setStepForceN(Number(e.target.value))}
                aria-valuetext={`${stepForceN} Newtons downward step force`}
                className="w-full accent-emerald-500 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Child (350 N)</span>
                <span>Adult (680 N)</span>
                <span>Jog (1100 N)</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="sv-discs-slider" className="text-slate-300 font-semibold">
                  PZT-5H Discs / Tile
                </label>
                <span className="text-amber-300 font-bold tabular-nums">{discCount} discs</span>
              </div>
              <input
                id="sv-discs-slider"
                type="range"
                min={4}
                max={24}
                step={2}
                value={discCount}
                onChange={(e) => setDiscCount(Number(e.target.value))}
                aria-valuetext={`${discCount} piezoelectric ceramic discs per floor tile`}
                className="w-full accent-amber-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>4 (Bench test)</span>
                <span>12 (Tile)</span>
                <span>24 (Dense array)</span>
              </div>
            </div>

            <div className="rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 flex flex-col justify-center space-y-0.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 inline-flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>Est. Yield / Step</span>
                </span>
                <span className="font-bold text-white tabular-nums">~{estimatedYieldMj.toFixed(2)} mJ</span>
              </div>
              <div className="text-[10px] text-slate-400 leading-snug tabular-nums">
                Perspective: lighting one 5 W bulb for 1 min (300 J) would take roughly{' '}
                <strong className="text-amber-300">{stepsForLedBulbMin.toLocaleString()}</strong> steps.
              </div>
            </div>
          </div>

          {/* 6-Stage Active Pipeline Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs font-mono">
            {[
              { num: 1, title: 'Approach', desc: 'Shoe aligns above EPDM tile' },
              { num: 2, title: 'Heel Strike', desc: `Exerts ~${stepForceN} N downward load` },
              { num: 3, title: 'PZT Strain', desc: 'Dipoles separate under bow' },
              { num: 4, title: 'AC→DC Bridge', desc: 'D1–D3 / D2–D4 alternate' },
              { num: 5, title: 'Buffering', desc: 'Low-ESR cap stores mJ pulse' },
              { num: 6, title: 'Micro-Load', desc: 'RTC, LED, or wake IRQ' },
            ].map((st) => {
              const active = snap.stage === st.num;
              return (
                <div
                  key={st.num}
                  className={`p-2 rounded-lg border transition-colors ${
                    active
                      ? 'bg-emerald-950/90 border-emerald-400 text-white'
                      : 'bg-neutral-900/80 border-neutral-800 text-neutral-400'
                  }`}
                >
                  <span className={`text-[10px] font-bold block ${active ? 'text-emerald-300' : 'text-neutral-500'}`}>
                    0{st.num}. {st.title}
                  </span>
                  <span className="text-[10px] text-neutral-400 leading-tight block mt-0.5">{st.desc}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Realistic Engineering Disclosure */}
        <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-2 text-xs leading-relaxed text-neutral-700 font-sans">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-neutral-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Engineering Reality Check: Scale of Piezoelectric Harvesting</span>
          </div>
          <p>
            Piezoelectric discs produce brief, high-voltage, micro-ampere AC pulses on both compression and spring rebound. Under real pedestrian loads, a single step typically yields <strong>tenths of a milli-joule to a few milli-joules (mJ)</strong>—useful for RTC backup or sleep wake-up interrupts, <strong>not</strong> for powering floodlights or cellular routers independently.
          </p>
        </div>
      </div>
    </div>
  );
};
