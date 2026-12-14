import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  BatteryCharging,
  Flame,
  Gauge,
  GitCompare,
  Info,
  Layers,
  Octagon,
  Play,
  RotateCcw,
} from 'lucide-react';

interface BrakeBackSimulatorProps {
  reducedMotion?: boolean;
  isTabHidden?: boolean;
}

type ViewMode = 'xray' | 'compare';
type DrivePhase = 'cruising' | 'braking' | 'stopped';

interface Scenario {
  id: string;
  label: string;
  speedKmh: number;
  massTons: number;
  gradePct: number;
  regenPct: number;
}

const SCENARIOS: Scenario[] = [
  { id: 'city', label: 'City Stop (45)', speedKmh: 45, massTons: 11.5, gradePct: 0, regenPct: 85 },
  { id: 'express', label: 'Express (72)', speedKmh: 72, massTons: 13.0, gradePct: 0, regenPct: 85 },
  { id: 'hill', label: 'Hill Descent (−5%)', speedKmh: 55, massTons: 12.5, gradePct: -5, regenPct: 90 },
  { id: 'friction', label: 'Friction Only (0%)', speedKmh: 55, massTons: 11.5, gradePct: 0, regenPct: 0 },
];

// Physical & illustrative EV powertrain constants
const GRAVITY = 9.81;
const WHEEL_RADIUS_M = 0.48;
const C_RR = 0.008; // bus tire rolling resistance
const AIR_RHO_CDA = 0.5 * 1.225 * 0.65 * 7.2; // 0.5 * rho * Cd * A
const ETA_MOTOR = 0.86;
const ETA_INVERTER = 0.95;
const ETA_BATTERY = 0.92;
const ETA_REGEN_CHAIN = ETA_MOTOR * ETA_INVERTER * ETA_BATTERY; // ~0.7516
const MAX_REGEN_POWER_KW = 210;
const BASE_DECEL_MPS2 = 1.95; // smooth passenger-safe transit stop (~0.20g)
const AMBIENT_TEMP_C = 38;
const BATTERY_CAP_KWH = 240; // illustrative city e-bus pack

interface TelemetrySnapshot {
  phase: DrivePhase;
  speedKmh: number;
  distanceM: number;
  wheelAngleDeg: number;
  rotorAngleDeg: number;
  pitchDeg: number;
  roadOffset: number;
  stationScreenX: number;
  powerKw: number; // positive = drive draw, negative = regen capture
  regenKw: number;
  frictionKw: number;
  initialEkKj: number;
  potentialKj: number;
  remainingEkKj: number;
  recoveredKj: number;
  frictionHeatKj: number;
  lossesKj: number;
  evRotorTempC: number;
  convRotorTempC: number;
  convHeatKj: number;
  convLossesKj: number;
  regenFadeFactor: number; // fades to 0 under 8 km/h
  flowPhase: number;
  socPct: number;
  sessionRecoveredKj: number;
  stopsCompleted: number;
}

function getRotorColor(tempC: number): string {
  if (tempC < 75) return '#64748B';
  if (tempC < 130) return '#D97706';
  if (tempC < 210) return '#EA580C';
  return '#EF4444';
}

export const BrakeBackSimulator: React.FC<BrakeBackSimulatorProps> = ({
  reducedMotion = false,
  isTabHidden = false,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('xray');
  const [initSpeedKmh, setInitSpeedKmh] = useState<number>(45);
  const [massTons, setMassTons] = useState<number>(11.5);
  const [gradePct, setGradePct] = useState<number>(0);
  const [regenPct, setRegenPct] = useState<number>(85);
  const [activeScenario, setActiveScenario] = useState<string>('city');
  const [manualBraking, setManualBraking] = useState<boolean>(false);

  const initSpeedRef = useRef(initSpeedKmh);
  const massKgRef = useRef(massTons * 1000);
  const gradeRef = useRef(gradePct / 100);
  const regenFracRef = useRef(regenPct / 100);
  const manualBrakeRef = useRef(false);
  const reducedMotionRef = useRef(reducedMotion);
  const tabHiddenRef = useRef(isTabHidden);
  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const initialEkFormulaKj = Number(
    ((0.5 * (massTons * 1000) * Math.pow(initSpeedKmh / 3.6, 2)) / 1000).toFixed(1)
  );

  const physRef = useRef({
    phase: 'cruising' as DrivePhase,
    autoBraking: false,
    speedMs: 45 / 3.6,
    distanceM: 0,
    plannedStopDistM: 42,
    wheelAngleDeg: 0,
    rotorAngleDeg: 0,
    pitchDeg: 0,
    roadOffset: 0,
    flowPhase: 0,
    initialEkKj: initialEkFormulaKj,
    potentialKj: 0,
    recoveredKj: 0,
    frictionHeatKj: 0,
    lossesKj: 0,
    evRotorTempC: AMBIENT_TEMP_C,
    convRotorTempC: AMBIENT_TEMP_C,
    convHeatKj: 0,
    convLossesKj: 0,
    sessionRecoveredKj: 0,
    stopsCompleted: 0,
    powerKw: 32,
    regenKw: 0,
    frictionKw: 0,
    regenFadeFactor: 1,
    speedHist: new Float32Array(200),
    regenHist: new Float32Array(200),
    heatHist: new Float32Array(200),
    histIdx: 0,
    sampleAccum: 0,
    countedThisStop: false,
  });

  const [snap, setSnap] = useState<TelemetrySnapshot>({
    phase: 'cruising',
    speedKmh: 45,
    distanceM: 0,
    wheelAngleDeg: 0,
    rotorAngleDeg: 0,
    pitchDeg: 0,
    roadOffset: 0,
    stationScreenX: 760,
    powerKw: 32,
    regenKw: 0,
    frictionKw: 0,
    initialEkKj: initialEkFormulaKj,
    potentialKj: 0,
    remainingEkKj: initialEkFormulaKj,
    recoveredKj: 0,
    frictionHeatKj: 0,
    lossesKj: 0,
    evRotorTempC: AMBIENT_TEMP_C,
    convRotorTempC: AMBIENT_TEMP_C,
    convHeatKj: 0,
    convLossesKj: 0,
    regenFadeFactor: 1,
    flowPhase: 0,
    socPct: 68.0,
    sessionRecoveredKj: 0,
    stopsCompleted: 0,
  });

  const resetToCruise = useCallback(
    (spdKmh: number, mTons: number, keepSession = true) => {
      const p = physRef.current;
      const vMs = spdKmh / 3.6;
      const ekKj = (0.5 * mTons * 1000 * vMs * vMs) / 1000;
      p.phase = 'cruising';
      p.autoBraking = false;
      p.speedMs = vMs;
      p.distanceM = 0;
      p.plannedStopDistM = Math.max(16, (vMs * vMs) / (2 * BASE_DECEL_MPS2));
      p.pitchDeg = 0;
      p.initialEkKj = ekKj;
      p.potentialKj = 0;
      p.recoveredKj = 0;
      p.frictionHeatKj = 0;
      p.lossesKj = 0;
      p.convHeatKj = 0;
      p.convLossesKj = 0;
      p.evRotorTempC = AMBIENT_TEMP_C;
      p.convRotorTempC = AMBIENT_TEMP_C;
      p.regenKw = 0;
      p.frictionKw = 0;
      p.countedThisStop = false;
      p.speedHist.fill(spdKmh);
      p.regenHist.fill(0);
      p.heatHist.fill(0);
      if (!keepSession) {
        p.sessionRecoveredKj = 0;
        p.stopsCompleted = 0;
      }
      setManualBraking(false);
      manualBrakeRef.current = false;
    },
    []
  );

  useEffect(() => {
    initSpeedRef.current = initSpeedKmh;
    if (physRef.current.phase !== 'braking') {
      resetToCruise(initSpeedKmh, massTons, true);
    }
  }, [initSpeedKmh, massTons, resetToCruise]);

  useEffect(() => {
    massKgRef.current = massTons * 1000;
  }, [massTons]);

  useEffect(() => {
    gradeRef.current = gradePct / 100;
  }, [gradePct]);

  useEffect(() => {
    regenFracRef.current = regenPct / 100;
  }, [regenPct]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    tabHiddenRef.current = isTabHidden;
  }, [isTabHidden]);

  const applyScenario = (sc: Scenario) => {
    setActiveScenario(sc.id);
    setInitSpeedKmh(sc.speedKmh);
    setMassTons(sc.massTons);
    setGradePct(sc.gradePct);
    setRegenPct(sc.regenPct);
    initSpeedRef.current = sc.speedKmh;
    massKgRef.current = sc.massTons * 1000;
    gradeRef.current = sc.gradePct / 100;
    regenFracRef.current = sc.regenPct / 100;
    resetToCruise(sc.speedKmh, sc.massTons, true);
  };

  const handleRunAutoStop = () => {
    const p = physRef.current;
    if (p.phase === 'stopped' || p.speedMs < 1.5) {
      resetToCruise(initSpeedRef.current, massKgRef.current / 1000, true);
    }
    const vMs = p.speedMs;
    p.initialEkKj = (0.5 * massKgRef.current * vMs * vMs) / 1000;
    p.distanceM = 0;
    p.potentialKj = 0;
    p.recoveredKj = 0;
    p.frictionHeatKj = 0;
    p.lossesKj = 0;
    p.convHeatKj = 0;
    p.convLossesKj = 0;
    p.evRotorTempC = AMBIENT_TEMP_C;
    p.convRotorTempC = AMBIENT_TEMP_C;
    p.plannedStopDistM = Math.max(16, (vMs * vMs) / (2 * BASE_DECEL_MPS2));
    p.countedThisStop = false;
    p.autoBraking = true;
    p.phase = 'braking';
  };

  const setPedalHeld = (held: boolean) => {
    const p = physRef.current;
    if (held && (p.phase === 'stopped' || p.speedMs < 0.8)) {
      resetToCruise(initSpeedRef.current, massKgRef.current / 1000, true);
    }
    if (held && p.phase === 'cruising') {
      p.distanceM = 0;
      p.initialEkKj = (0.5 * massKgRef.current * p.speedMs * p.speedMs) / 1000;
      p.plannedStopDistM = Math.max(16, (p.speedMs * p.speedMs) / (2 * BASE_DECEL_MPS2));
    }
    p.autoBraking = false;
    manualBrakeRef.current = held;
    setManualBraking(held);
  };

  useEffect(() => {
    // Seed flat cruising history initially
    physRef.current.speedHist.fill(initSpeedRef.current);

    let rafId = 0;
    let lastMs = performance.now();
    let uiAccum = 0;

    const drawChart = () => {
      const canvas = chartCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 560;
      const cssH = canvas.clientHeight || 118;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#080C12';
      ctx.fillRect(0, 0, cssW, cssH);

      // Grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (i / 4) * cssH;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();
      }
      for (let i = 1; i < 10; i++) {
        const x = (i / 10) * cssW;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
        ctx.stroke();
      }

      const p = physRef.current;
      const n = p.speedHist.length;
      const padTop = 12;
      const padBot = 10;
      const plotH = cssH - padTop - padBot;

      // Regen Power filled emerald area (0..220 kW)
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const val = p.regenHist[(p.histIdx + i) % n];
        const x = (i / (n - 1)) * cssW;
        const y = padTop + plotH * (1 - Math.min(1, val / 230));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.lineTo(cssW, padTop + plotH);
      ctx.lineTo(0, padTop + plotH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
      ctx.fill();

      // Friction Heat Power rose dashed line (0..380 kW scaled similarly to 230 for clear visibility)
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const val = p.heatHist[(p.histIdx + i) % n];
        const x = (i / (n - 1)) * cssW;
        const y = padTop + plotH * (1 - Math.min(1, val / 340));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Speed sky-blue curve (0..85 km/h)
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const val = p.speedHist[(p.histIdx + i) % n];
        const x = (i / (n - 1)) * cssW;
        const y = padTop + plotH * (1 - Math.min(1, val / 85));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = '10px monospace';
      ctx.fillText('85 km/h | 230 kW', 6, 12);
      ctx.fillText('0', 6, cssH - 4);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.002, (now - lastMs) / 1000));
      lastMs = now;
      const p = physRef.current;

      if (!tabHiddenRef.current && !document.hidden) {
        const m = massKgRef.current;
        const grade = gradeRef.current; // -0.06 downhill to +0.04 uphill
        const regenSetting = regenFracRef.current;
        const isBrakeCmd = p.autoBraking || manualBrakeRef.current;

        const fRoll = m * GRAVITY * C_RR;
        const fAero = AIR_RHO_CDA * p.speedMs * p.speedMs;
        const fGrade = m * GRAVITY * grade; // positive resists motion (uphill); negative accelerates (downhill)

        let targetPitch = 0;
        let regenFade = 1;

        if (isBrakeCmd && p.speedMs > 0.05) {
          p.phase = 'braking';
          const desiredDecel = BASE_DECEL_MPS2;
          const totalRetardForce = Math.max(0, m * desiredDecel);
          const dragAndGradeResist = fRoll + fAero + Math.max(0, fGrade);
          const downhillPush = Math.max(0, -fGrade);
          const wheelBrakeForceNeeded = Math.max(0, totalRetardForce - dragAndGradeResist + downhillPush);

          const speedKmh = p.speedMs * 3.6;
          // Authentic low-speed regen blending fade below 8 km/h
          regenFade = speedKmh >= 8 ? 1 : Math.max(0, (speedKmh - 1.5) / 6.5);

          const requestedMechBrakeKw = (wheelBrakeForceNeeded * p.speedMs) / 1000;
          const maxMechRegenKw = MAX_REGEN_POWER_KW / ETA_REGEN_CHAIN;
          const mechToRegenKw = Math.min(requestedMechBrakeKw * regenSetting * regenFade, maxMechRegenKw);
          const elecRecoveredKw = mechToRegenKw * ETA_REGEN_CHAIN;
          const drivetrainLossKw = mechToRegenKw * (1 - ETA_REGEN_CHAIN);
          const frictionHeatKw = Math.max(0, requestedMechBrakeKw - mechToRegenKw);
          const passiveLossKw = ((fRoll + fAero) * p.speedMs) / 1000;

          // Energy conservation integration (kJ = kW * s)
          p.recoveredKj += elecRecoveredKw * dt;
          p.frictionHeatKj += frictionHeatKw * dt;
          p.lossesKj += (drivetrainLossKw + passiveLossKw) * dt;
          if (downhillPush > 0) {
            p.potentialKj += (downhillPush * p.speedMs * dt) / 1000;
          }

          // Parallel conventional friction bus (0% regen) under identical stop kinematics
          p.convHeatKj += requestedMechBrakeKw * dt;
          p.convLossesKj += passiveLossKw * dt;

          // Lumped thermal rotor heat model (4 steel ventilated discs, illustrative thermal capacity)
          const rotorHeatCapKjPerC = 5.4;
          p.evRotorTempC += (frictionHeatKw * dt) / rotorHeatCapKjPerC;
          p.convRotorTempC += (requestedMechBrakeKw * dt) / rotorHeatCapKjPerC;

          // Update kinematics
          const prevV = p.speedMs;
          p.speedMs = Math.max(0, p.speedMs - desiredDecel * dt);
          const ds = 0.5 * (prevV + p.speedMs) * dt;
          p.distanceM += ds;

          p.regenKw = elecRecoveredKw;
          p.frictionKw = frictionHeatKw;
          p.powerKw = -elecRecoveredKw;
          targetPitch = 2.6 * (desiredDecel / 2.2); // realistic nose dive!

          if (p.speedMs <= 0.05) {
            p.speedMs = 0;
            p.phase = 'stopped';
            p.autoBraking = false;
            p.regenKw = 0;
            p.frictionKw = 0;
            p.powerKw = 0;
            if (!p.countedThisStop) {
              p.countedThisStop = true;
              p.sessionRecoveredKj += p.recoveredKj;
              p.stopsCompleted += 1;
            }
          }
        } else if (p.phase === 'stopped') {
          p.regenKw = 0;
          p.frictionKw = 0;
          p.powerKw = 0;
          targetPitch = 0;
          // Gentle convective cooling while parked
          p.evRotorTempC += (AMBIENT_TEMP_C - p.evRotorTempC) * dt * 0.22;
          p.convRotorTempC += (AMBIENT_TEMP_C - p.convRotorTempC) * dt * 0.14;
        } else {
          // Steady cruising at selected speed (or smoothly resuming after releasing manual pedal)
          p.phase = 'cruising';
          const targetV = initSpeedRef.current / 3.6;
          p.speedMs += (targetV - p.speedMs) * Math.min(1, dt * 1.4);
          const cruiseForce = Math.max(0, fRoll + fAero + fGrade);
          const cruiseKw = Math.min(160, (cruiseForce * p.speedMs) / (1000 * ETA_MOTOR * ETA_INVERTER));
          p.powerKw = cruiseKw;
          p.regenKw = 0;
          p.frictionKw = 0;
          targetPitch = p.speedMs < targetV - 0.5 ? -1.4 : 0;
          p.evRotorTempC += (AMBIENT_TEMP_C - p.evRotorTempC) * dt * 0.35;
          p.convRotorTempC += (AMBIENT_TEMP_C - p.convRotorTempC) * dt * 0.35;
        }

        p.regenFadeFactor = regenFade;
        const speedFactor = reducedMotionRef.current ? 0.25 : 1;
        p.pitchDeg += (targetPitch - p.pitchDeg) * Math.min(1, dt * 7.5);
        const wheelDeltaDeg = ((p.speedMs * dt) / WHEEL_RADIUS_M) * (180 / Math.PI) * speedFactor;
        p.wheelAngleDeg = (p.wheelAngleDeg + wheelDeltaDeg) % 360;
        p.rotorAngleDeg = (p.rotorAngleDeg + wheelDeltaDeg * 3.8) % 360; // geared reduction ratio
        p.roadOffset = (p.roadOffset + p.speedMs * dt * 24 * speedFactor) % 100;

        // Animated HV busbar charge wave phase
        const flowSpeed =
          p.phase === 'braking'
            ? -(0.6 + (p.regenKw / 200) * 3.4)
            : p.phase === 'cruising'
            ? 0.6 + (p.powerKw / 140) * 1.8
            : 0;
        p.flowPhase = (p.flowPhase + flowSpeed * dt * speedFactor + 10) % 1;

        // Station marker glides cleanly to right alongside the bus front bumper at stop!
        let stationScreenX = 820;
        if (p.phase === 'cruising') {
          stationScreenX = 860 - ((p.roadOffset * 8.6) % 1060);
        } else {
          const progress = Math.min(1, p.distanceM / Math.max(12, p.plannedStopDistM));
          stationScreenX = 790 - progress * 258; // stops cleanly right at x = 532 next to front door
        }

        // Push telemetry history (~35 Hz)
        p.sampleAccum += dt;
        while (p.sampleAccum >= 1 / 35) {
          p.sampleAccum -= 1 / 35;
          p.speedHist[p.histIdx] = p.speedMs * 3.6;
          p.regenHist[p.histIdx] = p.regenKw;
          p.heatHist[p.histIdx] = p.frictionKw;
          p.histIdx = (p.histIdx + 1) % p.speedHist.length;
        }

        drawChart();

        uiAccum += dt;
        if (uiAccum >= 1 / 30) {
          uiAccum = 0;
          const remEkKj = (0.5 * m * p.speedMs * p.speedMs) / 1000;
          const socDeltaPct = (p.sessionRecoveredKj / (BATTERY_CAP_KWH * 3600)) * 100 * 10; // scaled label note if needed -> actually keep exact real pack % with 3 decimals!
          const exactSocPct = 68.0 + ((p.sessionRecoveredKj + (p.countedThisStop ? 0 : p.recoveredKj)) / (BATTERY_CAP_KWH * 3600)) * 100;
          void socDeltaPct;

          setSnap({
            phase: p.phase,
            speedKmh: Number((p.speedMs * 3.6).toFixed(1)),
            distanceM: Number(p.distanceM.toFixed(1)),
            wheelAngleDeg: p.wheelAngleDeg,
            rotorAngleDeg: p.rotorAngleDeg,
            pitchDeg: p.pitchDeg,
            roadOffset: p.roadOffset,
            stationScreenX,
            powerKw: Math.round(p.powerKw),
            regenKw: Math.round(p.regenKw),
            frictionKw: Math.round(p.frictionKw),
            initialEkKj: Number(p.initialEkKj.toFixed(1)),
            potentialKj: Number(p.potentialKj.toFixed(1)),
            remainingEkKj: Number(remEkKj.toFixed(1)),
            recoveredKj: Number(p.recoveredKj.toFixed(1)),
            frictionHeatKj: Number(p.frictionHeatKj.toFixed(1)),
            lossesKj: Number(p.lossesKj.toFixed(1)),
            evRotorTempC: Math.round(p.evRotorTempC),
            convRotorTempC: Math.round(p.convRotorTempC),
            convHeatKj: Number(p.convHeatKj.toFixed(1)),
            convLossesKj: Number(p.convLossesKj.toFixed(1)),
            regenFadeFactor: p.regenFadeFactor,
            flowPhase: p.flowPhase,
            socPct: Number(exactSocPct.toFixed(3)),
            sessionRecoveredKj: Number(p.sessionRecoveredKj.toFixed(1)),
            stopsCompleted: p.stopsCompleted,
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Energy conservation totals for stacked horizontal bar
  const totalBudgetKj = Math.max(
    1,
    snap.remainingEkKj + snap.recoveredKj + snap.frictionHeatKj + snap.lossesKj
  );
  const pctRemaining = (snap.remainingEkKj / totalBudgetKj) * 100;
  const pctRecovered = (snap.recoveredKj / totalBudgetKj) * 100;
  const pctFriction = (snap.frictionHeatKj / totalBudgetKj) * 100;
  const pctLosses = Math.max(0, 100 - pctRemaining - pctRecovered - pctFriction);

  const dissipatedKj = snap.recoveredKj + snap.frictionHeatKj + snap.lossesKj;
  const captureRatioPct = dissipatedKj > 5 ? Math.round((snap.recoveredKj / dissipatedKj) * 100) : 0;

  // Semicircle Power Dial needle angle (-90° = -220 kW Regen, 0° = 0 kW, +90° = +160 kW Drive)
  const dialNorm =
    snap.powerKw < 0
      ? Math.max(-1, snap.powerKw / 220)
      : Math.min(1, snap.powerKw / 160);
  const dialAngleDeg = dialNorm * 82;

  const evRotorColor = getRotorColor(snap.evRotorTempC);
  const convRotorColor = getRotorColor(snap.convRotorTempC);
  const evHeatIntensity = Math.min(1, Math.max(0, (snap.evRotorTempC - 60) / 190));
  const convHeatIntensity = Math.min(1, Math.max(0, (snap.convRotorTempC - 60) / 190));

  const dailyKwhIllustrative = ((snap.recoveredKj > 10 ? snap.recoveredKj : initialEkFormulaKj * 0.62 * (regenPct / 100)) * 380) / 3600;
  const gradeTiltDeg = -gradePct * 0.55; // negative grade visually slopes downward left->right

  const renderWheel = (cx: number, cy: number, rotorCol: string, heatAmt: number, brakeLit: boolean) => (
    <g transform={`translate(${cx}, ${cy})`}>
      {/* Radial thermal brake disc heat glow */}
      {heatAmt > 0.08 && (
        <circle
          cx="0"
          cy="0"
          r={24 + heatAmt * 12}
          fill={rotorCol}
          opacity={heatAmt * 0.42}
        />
      )}
      {/* Rising thermal shimmer waves when hot */}
      {heatAmt > 0.18 && (
        <g opacity={heatAmt * 0.8} stroke="#FB923C" strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d={`M -10 -22 Q ${-14 + Math.sin(snap.flowPhase * 12) * 3} -30 -8 -38`} />
          <path d={`M 2 -24 Q ${6 - Math.sin(snap.flowPhase * 12) * 3} -33 0 -42`} />
          <path d={`M 13 -21 Q ${9 + Math.sin(snap.flowPhase * 12) * 3} -29 14 -36`} />
        </g>
      )}
      {/* Rubber tire */}
      <circle cx="0" cy="0" r="22" fill="#0B0F17" stroke="#334155" strokeWidth="3.5" />
      {/* Ventilated steel brake disc rotor inside rim */}
      <circle cx="0" cy="0" r="14.5" fill={rotorCol} opacity={0.35 + heatAmt * 0.6} stroke={rotorCol} strokeWidth="2" />
      {/* Rotating 5-spoke alloy wheel */}
      <g transform={`rotate(${snap.wheelAngleDeg})`}>
        {[0, 72, 144, 216, 288].map((a) => (
          <line
            key={a}
            x1="0"
            y1="0"
            x2={Math.cos((a * Math.PI) / 180) * 14.5}
            y2={Math.sin((a * Math.PI) / 180) * 14.5}
            stroke="#CBD5E1"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ))}
        <circle cx="0" cy="0" r="4.5" fill="#F59E0B" />
      </g>
      {/* Hydraulic caliper clamping right side of disc */}
      <path
        d="M 11 -9 A 14 14 0 0 1 11 9"
        fill="none"
        stroke={brakeLit && heatAmt > 0.05 ? '#F43F5E' : '#475569'}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
    </g>
  );

  // Busbar flowing electron positions between Battery (192) -> Inverter (266) -> Motor (346)
  const busbarDots = [0, 0.2, 0.4, 0.6, 0.8].map((offset) => {
    const u = (snap.flowPhase + offset) % 1;
    return {
      dcX: 168 + u * 66,
      acX: 288 + u * 54,
    };
  });

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E2E4E8] p-4 sm:p-6 shadow-xs space-y-5">
        {/* Header & Action Controls */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-neutral-100 pb-4">
          <div className="space-y-1">
            <p className="text-[11px] font-mono font-semibold text-sky-700 tracking-wide">
              Innovation D · Vehicle-Level Powertrain Harvesting · E = ½mv² Physics Model
            </p>
            <h3 className="text-xl sm:text-2xl font-bold font-display text-neutral-900">
              BrakeBack — Regenerative Braking &amp; Thermal Lab
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-2xl leading-relaxed">
              Run an automated stop or hold the brake pedal manually to adjust the split between electromagnetic generator recovery and hydraulic disc-brake heat in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              id="brakeback-auto-stop-btn"
              onClick={handleRunAutoStop}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-mono text-xs font-bold cursor-pointer shadow-xs transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{snap.phase === 'stopped' ? 'Replay Auto Stop' : 'Run Auto Stop'}</span>
            </button>

            <button
              id="brakeback-pedal-btn"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setPedalHeld(true);
              }}
              onPointerUp={() => setPedalHeld(false)}
              onPointerCancel={() => setPedalHeld(false)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setPedalHeld(true);
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  setPedalHeld(false);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg font-mono text-xs font-bold border cursor-pointer select-none transition-all ${
                manualBraking
                  ? 'bg-rose-600 text-white border-rose-500 scale-[0.97]'
                  : 'bg-[#14171C] hover:bg-neutral-800 text-white border-neutral-700'
              }`}
            >
              <Octagon className="w-3.5 h-3.5 text-rose-400" />
              <span>{manualBraking ? 'Braking...' : 'Hold Brake Pedal'}</span>
            </button>

            <button
              id="brakeback-reset-btn"
              onClick={() => resetToCruise(initSpeedKmh, massTons, false)}
              className="p-2.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-700 cursor-pointer transition-colors"
              title="Reset bus and session totals"
              aria-label="Reset BrakeBack simulation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scenario Presets + View Switch */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Braking scenarios">
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                id={`brakeback-scenario-${sc.id}`}
                onClick={() => applyScenario(sc)}
                className={`px-2.5 py-1.5 rounded-md font-semibold border cursor-pointer transition-colors ${
                  activeScenario === sc.id
                    ? 'bg-[#14171C] text-white border-[#14171C]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg bg-neutral-100 border border-neutral-200 p-0.5">
            <button
              id="brakeback-view-xray"
              onClick={() => setViewMode('xray')}
              className={`px-3 py-1 rounded-md font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'xray' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-sky-600" />
              <span>X-Ray Powertrain</span>
            </button>
            <button
              id="brakeback-view-compare"
              onClick={() => setViewMode('compare')}
              className={`px-3 py-1 rounded-md font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'compare' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5 text-emerald-600" />
              <span>vs Friction Bus</span>
            </button>
          </div>
        </div>

        {/* Main Interactive Dark Engineering Stage */}
        <div className="bg-[#0D1118] text-white rounded-xl border border-neutral-800 p-4 sm:p-5 space-y-4">
          {/* Primary Numeric Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pb-3 border-b border-neutral-800 font-mono">
            <div>
              <span className="text-[10px] text-slate-400 block">Bus Velocity</span>
              <span className="text-lg font-bold tabular-nums text-sky-300">{snap.speedKmh.toFixed(1)} km/h</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">
                {snap.powerKw < 0 ? 'Regen Capture' : 'Traction Draw'}
              </span>
              <span
                className={`text-lg font-bold tabular-nums ${
                  snap.powerKw < 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {snap.powerKw < 0 ? `${snap.powerKw} kW` : `+${snap.powerKw} kW`}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Recovered (Stop)</span>
              <span className="text-lg font-bold tabular-nums text-emerald-300">
                {snap.recoveredKj.toFixed(1)} kJ
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Rotor Temp (EV)</span>
              <span
                className={`text-lg font-bold tabular-nums ${
                  snap.evRotorTempC > 150
                    ? 'text-rose-400'
                    : snap.evRotorTempC > 85
                    ? 'text-amber-300'
                    : 'text-slate-200'
                }`}
              >
                {snap.evRotorTempC}°C
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-400 block">Net Capture</span>
              <span className="text-lg font-bold tabular-nums text-white">
                {captureRatioPct}% <span className="text-[11px] font-normal text-slate-400">({snap.distanceM} m)</span>
              </span>
            </div>
          </div>

          {/* VIEW 1: X-RAY POWERTRAIN SCENE */}
          {viewMode === 'xray' ? (
            <div className="relative rounded-lg border border-slate-800 bg-[#070B11] overflow-hidden">
              <svg
                viewBox="0 0 880 296"
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Animated cutaway X-ray electric transit bus showing bidirectional inverter, spinning motor-generator, HV battery charging, and glowing disc brake rotors"
              >
                <defs>
                  <linearGradient id="bb-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0B1324" />
                    <stop offset="70%" stopColor="#13223A" />
                    <stop offset="100%" stopColor="#1E293B" />
                  </linearGradient>
                  <linearGradient id="bb-shell" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1E293B" />
                    <stop offset="100%" stopColor="#0B1220" />
                  </linearGradient>
                  <linearGradient id="bb-batt" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#34D399" />
                  </linearGradient>
                  <linearGradient id="bb-headlight" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.48" />
                    <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
                  </linearGradient>
                </defs>

                <rect x="0" y="0" width="880" height="296" fill="url(#bb-sky)" />

                {/* Distant slow parallax urban skyline */}
                <g opacity="0.35">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => {
                    const bx = ((i * 110 - snap.roadOffset * 1.1) % 1160 + 1160) % 1160 - 120;
                    const bh = 42 + ((i * 29) % 58);
                    return (
                      <rect
                        key={i}
                        x={bx}
                        y={216 - bh}
                        width={64 + (i % 3) * 14}
                        height={bh}
                        rx="2"
                        fill="#1E3A5F"
                      />
                    );
                  })}
                </g>

                {/* Tilted road plane group matching road gradient (%) */}
                <g transform={`translate(440, 218) rotate(${gradeTiltDeg}) translate(-440, -218)`}>
                  {/* Asphalt highway */}
                  <rect x="-80" y="216" width="1040" height="110" fill="#1E293B" />
                  <line x1="-80" y1="216" x2="960" y2="216" stroke="#475569" strokeWidth="2.5" />
                  {/* Moving lane dashes */}
                  {Array.from({ length: 12 }).map((_, i) => {
                    const dx = ((i * 100 - snap.roadOffset * 1) % 1100 + 1100) % 1100 - 120;
                    return <rect key={i} x={dx} y="250" width="48" height="5" rx="2" fill="#FBBF24" opacity="0.65" />;
                  })}

                  {/* Streetlights scrolling past */}
                  {[0, 1, 2].map((i) => {
                    const lx = ((i * 340 - snap.roadOffset * 3.4) % 1020 + 1020) % 1020 - 80;
                    return (
                      <g key={i} opacity="0.45">
                        <line x1={lx} y1="216" x2={lx} y2="112" stroke="#64748B" strokeWidth="3" />
                        <line x1={lx} y1="112" x2={lx + 24} y2="112" stroke="#64748B" strokeWidth="2.5" />
                        <circle cx={lx + 24} cy="115" r="4" fill="#FDE68A" />
                      </g>
                    );
                  })}

                  {/* Approaching Solvexis Smart Station Stop Bay Shelter */}
                  <g transform={`translate(${snap.stationScreenX}, 118)`}>
                    <rect x="0" y="14" width="118" height="7" rx="2" fill="#0F172A" stroke="#34D399" strokeWidth="1.2" />
                    <rect x="16" y="8" width="84" height="5" rx="1" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="0.8" />
                    <rect x="12" y="21" width="5" height="77" fill="#64748B" />
                    <rect x="102" y="21" width="5" height="77" fill="#64748B" />
                    <rect x="26" y="40" width="66" height="32" rx="3" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
                    <text x="59" y="54" fill="#34D399" fontSize="7" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      SOLVEXIS
                    </text>
                    <text x="59" y="65" fill="#FBBF24" fontSize="6" fontFamily="monospace" textAnchor="middle">
                      SMART STATION
                    </text>
                    {/* Curb yellow stop bar */}
                    <rect x="-12" y="96" width="136" height="4" fill="#FBBF24" />
                  </g>

                  {/* ================= X-RAY ELECTRIC TRANSIT BUS ================= */}
                  <g transform="translate(88, 66)">
                    {/* Ground shadow */}
                    <ellipse cx="212" cy="150" rx="205" ry="9" fill="#020617" opacity="0.65" />

                    {/* Pitching sprung chassis body (dives slightly forward when braking) */}
                    <g transform={`translate(212, 128) rotate(${snap.pitchDeg}) translate(-212, -128)`}>
                      {/* Headlight beam cone */}
                      <polygon points="416,104 548,78 548,148 416,120" fill="url(#bb-headlight)" />

                      {/* Main sculpted aluminum/composite bus silhouette */}
                      <path
                        d="M 18 14 L 386 14 C 406 14 416 28 418 52 L 420 118 C 420 126 414 132 406 132 L 16 132 C 9 132 4 126 4 118 L 6 28 C 6 20 12 14 18 14 Z"
                        fill="url(#bb-shell)"
                        stroke={snap.phase === 'braking' && snap.regenKw > 5 ? '#10B981' : '#38BDF8'}
                        strokeWidth="2.2"
                      />

                      {/* Roof EV thermal pod */}
                      <rect x="112" y="4" width="190" height="10" rx="4" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />

                      {/* Teal & amber exterior accent stripe */}
                      <rect x="6" y="48" width="411" height="4.5" fill="#F59E0B" opacity="0.85" />
                      {/* Tinted passenger glazing band */}
                      <rect x="18" y="21" width="334" height="24" rx="4" fill="#0F172A" stroke="#334155" strokeWidth="1" />
                      <path d="M 360 21 L 404 24 C 409 25 411 32 411 45 L 360 45 Z" fill="#0EA5E9" opacity="0.28" stroke="#38BDF8" strokeWidth="1" />
                      <text x="186" y="37" fill="#CBD5E1" fontSize="9" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                        BUS 24A · HIGH-VOLTAGE POWERTRAIN CUTAWAY ({massTons.toFixed(1)} t)
                      </text>

                      {/* Glowing rear brake light + flare */}
                      {snap.phase === 'braking' && (
                        <ellipse cx="3" cy="96" rx="18" ry="20" fill="#EF4444" opacity="0.48" />
                      )}
                      <rect
                        x="2"
                        y="82"
                        width="5"
                        height="28"
                        rx="2"
                        fill={snap.phase === 'braking' ? '#FF2E4C' : '#991B1B'}
                      />
                      {/* Front LED headlamp */}
                      <rect x="414" y="102" width="6" height="15" rx="2" fill="#FEF08A" />

                      {/* ------- HV POWERTRAIN MODULE 1: LiFePO4 TRACTION BATTERY ------- */}
                      <g transform="translate(28, 62)">
                        <rect
                          width="140"
                          height="56"
                          rx="6"
                          fill="#09111E"
                          stroke={snap.regenKw > 5 ? '#34D399' : '#3B82F6'}
                          strokeWidth="1.8"
                        />
                        <text x="10" y="14" fill="#E2E8F0" fontSize="8.2" fontFamily="monospace" fontWeight="bold">
                          HV LiFePO₄ PACK
                        </text>
                        <text
                          x="130"
                          y="14"
                          fill={snap.regenKw > 5 ? '#34D399' : '#7DD3FC'}
                          fontSize="7.6"
                          fontFamily="monospace"
                          fontWeight="bold"
                          textAnchor="end"
                        >
                          {snap.regenKw > 5 ? 'CHARGING ▲' : snap.phase === 'cruising' ? 'SUPPLY ▼' : 'HOLD'}
                        </text>
                        {/* 8 cell segments */}
                        {Array.from({ length: 8 }).map((_, ci) => {
                          const lit = ci < 6 || (snap.regenKw > 15 && ci === 6);
                          return (
                            <rect
                              key={ci}
                              x={10 + ci * 15.2}
                              y="22"
                              width="12"
                              height="19"
                              rx="2"
                              fill={lit ? (snap.regenKw > 5 ? 'url(#bb-batt)' : '#2563EB') : '#1E293B'}
                            />
                          );
                        })}
                        <text x="70" y="51" fill="#94A3B8" fontSize="7.8" fontFamily="monospace" textAnchor="middle">
                          SoC {snap.socPct.toFixed(3)}% · +{snap.recoveredKj.toFixed(0)} kJ
                        </text>
                      </g>

                      {/* ------- DC HIGH-VOLTAGE BUSBAR ------- */}
                      <line
                        x1="168"
                        y1="84"
                        x2="234"
                        y2="84"
                        stroke={snap.regenKw > 5 ? '#10B981' : snap.phase === 'cruising' ? '#38BDF8' : '#475569'}
                        strokeWidth="4.5"
                      />
                      <line
                        x1="168"
                        y1="96"
                        x2="234"
                        y2="96"
                        stroke={snap.regenKw > 5 ? '#059669' : '#334155'}
                        strokeWidth="3"
                      />
                      <text
                        x="201"
                        y="75"
                        fill={snap.regenKw > 5 ? '#6EE7B7' : '#7DD3FC'}
                        fontSize="7.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {snap.regenKw > 5 ? '◀ 650V DC' : snap.phase === 'cruising' ? '650V DC ▶' : '650V BUS'}
                      </text>

                      {/* ------- HV POWERTRAIN MODULE 2: BIDIRECTIONAL SiC INVERTER ------- */}
                      <g transform="translate(234, 65)">
                        <rect
                          width="54"
                          height="50"
                          rx="5"
                          fill="#111827"
                          stroke={snap.phase === 'braking' ? '#FBBF24' : '#64748B'}
                          strokeWidth="1.6"
                        />
                        <text x="27" y="15" fill="#FDE68A" fontSize="7.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                          INVERTER
                        </text>
                        <text x="27" y="27" fill="#CBD5E1" fontSize="6.6" fontFamily="monospace" textAnchor="middle">
                          {snap.regenKw > 5 ? 'AC ➔ DC' : 'DC ➔ AC'}
                        </text>
                        {/* 3-phase IGBT switching bar glyph */}
                        <rect x="11" y="34" width="8" height="8" rx="1" fill={snap.regenKw > 5 ? '#34D399' : '#38BDF8'} opacity={0.45 + Math.abs(Math.sin(snap.flowPhase * 12)) * 0.55} />
                        <rect x="23" y="34" width="8" height="8" rx="1" fill={snap.regenKw > 5 ? '#34D399' : '#38BDF8'} opacity={0.45 + Math.abs(Math.sin(snap.flowPhase * 12 + 2.1)) * 0.55} />
                        <rect x="35" y="34" width="8" height="8" rx="1" fill={snap.regenKw > 5 ? '#34D399' : '#38BDF8'} opacity={0.45 + Math.abs(Math.sin(snap.flowPhase * 12 + 4.2)) * 0.55} />
                      </g>

                      {/* ------- 3-PHASE AC CABLES ------- */}
                      {[82, 90, 98].map((py, idx) => (
                        <line
                          key={idx}
                          x1="288"
                          y1={py}
                          x2="342"
                          y2={py}
                          stroke={snap.regenKw > 5 ? '#34D399' : snap.phase === 'cruising' ? '#38BDF8' : '#475569'}
                          strokeWidth="2.4"
                        />
                      ))}

                      {/* Animated electron charge droplets streaming along HV cables */}
                      {(snap.phase === 'cruising' || snap.regenKw > 4) &&
                        busbarDots.map((d, idx) => (
                          <g key={idx}>
                            <circle
                              cx={d.dcX}
                              cy="84"
                              r="3.2"
                              fill={snap.regenKw > 4 ? '#A7F3D0' : '#BAE6FD'}
                            />
                            <circle
                              cx={d.acX}
                              cy={idx % 2 === 0 ? 82 : 98}
                              r="2.6"
                              fill={snap.regenKw > 4 ? '#FDE68A' : '#7DD3FC'}
                            />
                          </g>
                        ))}

                      {/* ------- HV POWERTRAIN MODULE 3: SPINNING MOTOR / GENERATOR ------- */}
                      <g transform="translate(366, 90)">
                        <circle
                          cx="0"
                          cy="0"
                          r="26"
                          fill="#09131B"
                          stroke={snap.regenKw > 5 ? '#10B981' : '#38BDF8'}
                          strokeWidth="2.2"
                        />
                        {/* Copper stator coil ring */}
                        <circle
                          cx="0"
                          cy="0"
                          r="19"
                          fill="none"
                          stroke="#D97706"
                          strokeWidth="4.5"
                          strokeDasharray="6 4"
                        />
                        {/* Spinning permanent-magnet rotor */}
                        <g transform={`rotate(${snap.rotorAngleDeg})`}>
                          <circle cx="0" cy="0" r="12.5" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
                          <rect x="-11" y="-2.4" width="22" height="4.8" rx="1" fill={snap.regenKw > 5 ? '#34D399' : '#38BDF8'} />
                          <rect x="-2.4" y="-11" width="4.8" height="22" rx="1" fill="#F59E0B" />
                          <circle cx="0" cy="0" r="3.5" fill="#F8FAFC" />
                        </g>
                        <text
                          x="0"
                          y="-31"
                          fill={snap.regenKw > 5 ? '#6EE7B7' : '#93C5FD'}
                          fontSize="7.4"
                          fontFamily="monospace"
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          {snap.regenKw > 5 ? 'GENERATOR' : 'TRACTION MOTOR'}
                        </text>
                      </g>

                      {/* Mechanical axle drive shaft down to front/drive axle wheel */}
                      <line x1="348" y1="112" x2="334" y2="128" stroke="#94A3B8" strokeWidth="3.5" />

                      {/* Low-speed regen fade banner inside cutaway when under 8 km/h during braking */}
                      {snap.phase === 'braking' && snap.speedKmh < 8 && snap.speedKmh > 0.2 && (
                        <g transform="translate(122, 120)">
                          <rect x="0" y="-10" width="188" height="14" rx="3" fill="#450A0A" stroke="#FB7185" strokeWidth="0.9" />
                          <text x="94" y="0" fill="#FECDD3" fontSize="7" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                            &lt;8 km/h: FRICTION BLEND-IN TO HOLD STOP
                          </text>
                        </g>
                      )}
                    </g>

                    {/* Articulated wheels grounded flush on highway plane */}
                    {renderWheel(88, 128, evRotorColor, evHeatIntensity, snap.phase === 'braking')}
                    {renderWheel(334, 128, evRotorColor, evHeatIntensity, snap.phase === 'braking')}
                  </g>
                </g>

                {/* Compact Semicircle Power / Regen Dial (Top-Right HUD inside SVG) */}
                <g transform="translate(778, 88)">
                  <rect x="-84" y="-72" width="168" height="96" rx="10" fill="rgba(9,13,20,0.88)" stroke="#334155" strokeWidth="1.2" />
                  {/* Left half arc = Regen Emerald */}
                  <path d="M -54 0 A 54 54 0 0 1 0 -54" fill="none" stroke="#10B981" strokeWidth="7" strokeLinecap="round" opacity="0.85" />
                  {/* Right half arc = Drive Sky/Amber */}
                  <path d="M 0 -54 A 54 54 0 0 1 54 0" fill="none" stroke="#38BDF8" strokeWidth="7" strokeLinecap="round" opacity="0.8" />
                  {/* Rotating indicator needle */}
                  <g transform={`rotate(${dialAngleDeg})`}>
                    <line x1="0" y1="2" x2="0" y2="-46" stroke="#F8FAFC" strokeWidth="2.6" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="4.5" fill={snap.powerKw < 0 ? '#34D399' : '#FBBF24'} />
                  </g>
                  <text x="-52" y="14" fill="#6EE7B7" fontSize="7.2" fontFamily="monospace" textAnchor="middle">
                    REGEN
                  </text>
                  <text x="52" y="14" fill="#7DD3FC" fontSize="7.2" fontFamily="monospace" textAnchor="middle">
                    DRIVE
                  </text>
                  <text x="0" y="-12" fill="#FFFFFF" fontSize="11.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {snap.powerKw < 0 ? `${snap.powerKw}` : `+${snap.powerKw}`} kW
                  </text>
                </g>

                {/* Grade & Phase tag top-left inside SVG */}
                <g transform="translate(16, 16)">
                  <rect width="248" height="26" rx="6" fill="rgba(9,13,20,0.86)" stroke="#334155" strokeWidth="1" />
                  <text x="12" y="16.5" fill="#E2E8F0" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                    MODE: {snap.phase.toUpperCase()} · GRADE: {gradePct > 0 ? `+${gradePct}` : gradePct}%
                  </text>
                </g>
              </svg>
            </div>
          ) : (
            /* VIEW 2: HEAD-TO-HEAD COMPARISON VS CONVENTIONAL FRICTION BUS */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Lane A: BrakeBack EV Bus */}
              <div className="rounded-lg border border-emerald-500/50 bg-[#081210] p-4 space-y-3">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="font-bold text-emerald-300 inline-flex items-center gap-1.5">
                    <BatteryCharging className="w-4 h-4" />
                    <span>BrakeBack Regen EV Bus ({regenPct}%)</span>
                  </span>
                  <span className="text-emerald-200 tabular-nums">{snap.evRotorTempC}°C rotors</span>
                </div>
                <svg viewBox="0 0 380 124" className="w-full h-auto rounded bg-[#070B11] border border-slate-800">
                  <rect x="0" y="96" width="380" height="28" fill="#1E293B" />
                  <g transform="translate(48, 12)">
                    <rect x="0" y="18" width="250" height="66" rx="10" fill="#0F2922" stroke="#10B981" strokeWidth="2" />
                    <rect x="20" y="34" width="84" height="32" rx="4" fill="#052E16" stroke="#34D399" strokeWidth="1.5" />
                    <text x="62" y="54" fill="#6EE7B7" fontSize="9" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      +{snap.recoveredKj.toFixed(0)} kJ
                    </text>
                    <path
                      d="M 188 50 L 110 50"
                      stroke={snap.regenKw > 5 ? '#34D399' : '#334155'}
                      strokeWidth="3.5"
                      strokeDasharray="6 4"
                    />
                    <text x="148" y="42" fill="#A7F3D0" fontSize="7.5" fontFamily="monospace" textAnchor="middle">
                      {snap.regenKw > 5 ? `◀ ${snap.regenKw} kW` : 'REGEN PATH'}
                    </text>
                    <g transform="translate(52, 82) scale(0.76)">
                      {renderWheel(0, 0, evRotorColor, evHeatIntensity, snap.phase === 'braking')}
                    </g>
                    <g transform="translate(198, 82) scale(0.76)">
                      {renderWheel(0, 0, evRotorColor, evHeatIntensity, snap.phase === 'braking')}
                    </g>
                  </g>
                </svg>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Recaptured to Battery</span>
                    <strong className="text-emerald-300 text-base tabular-nums">{snap.recoveredKj.toFixed(1)} kJ</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Wasted Rotor Heat</span>
                    <strong className="text-amber-300 text-base tabular-nums">{snap.frictionHeatKj.toFixed(1)} kJ</strong>
                  </div>
                </div>
              </div>

              {/* Lane B: Conventional Friction Bus */}
              <div className="rounded-lg border border-rose-500/40 bg-[#140A0D] p-4 space-y-3">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="font-bold text-rose-300 inline-flex items-center gap-1.5">
                    <Flame className="w-4 h-4" />
                    <span>Conventional Friction Bus (0%)</span>
                  </span>
                  <span className="text-rose-200 tabular-nums">{snap.convRotorTempC}°C rotors</span>
                </div>
                <svg viewBox="0 0 380 124" className="w-full h-auto rounded bg-[#070B11] border border-slate-800">
                  <rect x="0" y="96" width="380" height="28" fill="#1E293B" />
                  <g transform="translate(48, 12)">
                    <rect x="0" y="18" width="250" height="66" rx="10" fill="#1F1318" stroke="#F43F5E" strokeWidth="1.8" />
                    <text x="125" y="48" fill="#FDA4AF" fontSize="9" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      NO ENERGY RECOVERY PATH
                    </text>
                    <text x="125" y="63" fill="#FB923C" fontSize="8" fontFamily="monospace" textAnchor="middle">
                      100% BRAKE WORK → HEAT + PAD DUST
                    </text>
                    <g transform="translate(52, 82) scale(0.76)">
                      {renderWheel(0, 0, convRotorColor, convHeatIntensity, snap.phase === 'braking')}
                    </g>
                    <g transform="translate(198, 82) scale(0.76)">
                      {renderWheel(0, 0, convRotorColor, convHeatIntensity, snap.phase === 'braking')}
                    </g>
                  </g>
                </svg>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Recaptured to Battery</span>
                    <strong className="text-slate-400 text-base tabular-nums">0.0 kJ</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Wasted Rotor Heat</span>
                    <strong className="text-rose-400 text-base tabular-nums">{snap.convHeatKj.toFixed(1)} kJ</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Live Energy Conservation Stacked Bar (100% accounted for) */}
          <div className="space-y-1.5 font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <span className="font-bold text-slate-200">
                Real-Time Energy Conservation ({totalBudgetKj.toFixed(0)} kJ total budget)
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                <span className="text-sky-300">Kinetic: {snap.remainingEkKj.toFixed(0)} kJ</span>
                <span className="text-emerald-300">Recovered: {snap.recoveredKj.toFixed(0)} kJ</span>
                <span className="text-rose-300">Brake Heat: {snap.frictionHeatKj.toFixed(0)} kJ</span>
                <span className="text-amber-300">Losses: {snap.lossesKj.toFixed(0)} kJ</span>
              </div>
            </div>
            <div className="w-full h-3.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden flex">
              <div className="h-full bg-sky-500 transition-[width] duration-75" style={{ width: `${pctRemaining}%` }} />
              <div className="h-full bg-emerald-500 transition-[width] duration-75" style={{ width: `${pctRecovered}%` }} />
              <div className="h-full bg-rose-500 transition-[width] duration-75" style={{ width: `${pctFriction}%` }} />
              <div className="h-full bg-amber-500/80 transition-[width] duration-75" style={{ width: `${pctLosses}%` }} />
            </div>
          </div>

          {/* Live Multi-Channel Telemetry Graph + Sliders */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch pt-1">
            <div className="lg:col-span-6 bg-[#080C12] rounded-lg border border-slate-800 p-3 flex flex-col justify-between space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                <span className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-sky-400" />
                  <span>Velocity vs Braking Power Trace</span>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="text-sky-300">— km/h</span>
                  <span className="text-emerald-400">■ Regen kW</span>
                  <span className="text-rose-400">┄ Heat kW</span>
                </div>
              </div>
              <canvas
                ref={chartCanvasRef}
                className="w-full h-[118px] rounded border border-slate-800/80 block"
                aria-label="Live graph of bus speed, regenerative electrical recovery power, and friction brake thermal power"
              />
              <div className="text-[10px] font-mono text-slate-400 flex flex-wrap justify-between gap-2 tabular-nums">
                <span>
                  E<sub>k</sub> = ½ × {Math.round(massTons * 1000).toLocaleString()} kg × {(initSpeedKmh / 3.6).toFixed(1)}² m/s ={' '}
                  <strong className="text-white">{initialEkFormulaKj.toLocaleString()} kJ</strong>
                </span>
                <span>η chain: 86%×95%×92% ≈ 75%</span>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#080C12] rounded-lg border border-slate-800 p-3.5 font-mono text-xs">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <label htmlFor="bb-speed-slider" className="text-slate-300 font-semibold">
                    Initial Speed
                  </label>
                  <span className="text-sky-300 font-bold tabular-nums">{initSpeedKmh} km/h</span>
                </div>
                <input
                  id="bb-speed-slider"
                  type="range"
                  min={20}
                  max={80}
                  step={1}
                  value={initSpeedKmh}
                  onChange={(e) => {
                    setActiveScenario('custom');
                    setInitSpeedKmh(Number(e.target.value));
                  }}
                  aria-valuetext={`${initSpeedKmh} kilometers per hour`}
                  className="w-full accent-sky-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <label htmlFor="bb-mass-slider" className="text-slate-300 font-semibold">
                    Bus Mass
                  </label>
                  <span className="text-white font-bold tabular-nums">{massTons.toFixed(1)} t</span>
                </div>
                <input
                  id="bb-mass-slider"
                  type="range"
                  min={6}
                  max={16}
                  step={0.5}
                  value={massTons}
                  onChange={(e) => {
                    setActiveScenario('custom');
                    setMassTons(Number(e.target.value));
                  }}
                  aria-valuetext={`${massTons} metric tonnes gross bus mass`}
                  className="w-full accent-slate-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 rounded"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <label htmlFor="bb-regen-slider" className="text-slate-300 font-semibold">
                    Regen Blend
                  </label>
                  <span className="text-emerald-300 font-bold tabular-nums">{regenPct}%</span>
                </div>
                <input
                  id="bb-regen-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={regenPct}
                  onChange={(e) => {
                    setActiveScenario('custom');
                    setRegenPct(Number(e.target.value));
                  }}
                  aria-valuetext={`${regenPct} percent regenerative brake torque allocation`}
                  className="w-full accent-emerald-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <label htmlFor="bb-grade-slider" className="text-slate-300 font-semibold">
                    Road Slope
                  </label>
                  <span className="text-amber-300 font-bold tabular-nums">
                    {gradePct > 0 ? `+${gradePct}% up` : gradePct < 0 ? `${gradePct}% down` : '0% flat'}
                  </span>
                </div>
                <input
                  id="bb-grade-slider"
                  type="range"
                  min={-6}
                  max={4}
                  step={1}
                  value={gradePct}
                  onChange={(e) => {
                    setActiveScenario('custom');
                    setGradePct(Number(e.target.value));
                  }}
                  aria-valuetext={`${gradePct} percent road gradient`}
                  className="w-full accent-amber-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                />
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 tabular-nums">
                <span>
                  Session total ({snap.stopsCompleted} {snap.stopsCompleted === 1 ? 'stop' : 'stops'}):{' '}
                  <strong className="text-emerald-300">{snap.sessionRecoveredKj.toFixed(1)} kJ</strong>
                </span>
                <span>
                  Illustrative 380 stops/day:{' '}
                  <strong className="text-white">~{dailyKwhIllustrative.toFixed(1)} kWh/bus</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mandatory Hardware Scope Clarification */}
        <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-1.5 text-xs text-neutral-700 leading-relaxed font-sans">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-neutral-900">
            <Info className="w-4 h-4 text-sky-600 shrink-0" />
            <span>Powertrain Boundary &amp; RFID Clarification (Illustrative Simulation)</span>
          </div>
          <p>
            <strong>Vehicle-Level Concept:</strong> BrakeBack models regenerative deceleration onboard an electric transit bus—it is <strong>not built into the stationary Solvexis Smart Station bus shelter</strong>, and the working ESP8266/MFRC522 RFID prototype handles only bus identification and timetable broadcast.
          </p>
        </div>
      </div>
    </div>
  );
};
