import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { BusData } from '../../types';

interface BusTrackingArenaProps {
  simState: 'idle' | 'approaching' | 'detecting' | 'processing' | 'arrived' | 'rejected';
  selectedBus: BusData;
  isUnknownTagTest: boolean;
  rfidPacket: string | null;
  onSimulateArrival: () => void;
  onResetSimulation: () => void;
  isTabHidden?: boolean;
}

export const BusTrackingArena: React.FC<BusTrackingArenaProps> = ({
  simState,
  selectedBus,
  isUnknownTagTest,
  rfidPacket,
  onSimulateArrival,
  onResetSimulation,
  isTabHidden = false,
}) => {
  const [busX, setBusX] = useState<number>(85);
  const [wheelDeg, setWheelDeg] = useState<number>(0);
  const [pitchDeg, setPitchDeg] = useState<number>(0);
  const [tickCount, setTickCount] = useState<number>(0);

  const traceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const simStateRef = useRef(simState);
  const hiddenRef = useRef(isTabHidden);
  const busXRef = useRef<number>(85);
  const wheelRef = useRef<number>(0);
  const pitchRef = useRef<number>(0);
  const rssiHistory = useRef<number[]>(new Array(120).fill(0));
  const spiHistory = useRef<number[]>(new Array(120).fill(0));

  useEffect(() => {
    simStateRef.current = simState;
  }, [simState]);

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
        const st = simStateRef.current;
        const targetX =
          st === 'idle'
            ? 88
            : st === 'approaching'
            ? 248
            : 365; // Parked squarely beside MFRC522 interrogation pylon (x=462)

        const dx = targetX - busXRef.current;
        const stepX = dx * Math.min(1, dt * (st === 'idle' ? 9 : 4.6));
        busXRef.current += stepX;
        wheelRef.current = (wheelRef.current + stepX * 3.4) % 360;

        // Braking suspension nose dip right as bus decelerates into bay
        const targetPitch = Math.abs(dx) > 6 && st !== 'idle' ? 1.65 : 0;
        pitchRef.current += (targetPitch - pitchRef.current) * Math.min(1, dt * 8);

        uiTimer += dt;
        if (uiTimer >= 0.033) {
          uiTimer = 0;

          // Update RF Carrier RSSI + SPI Clock Burst history
          const proximity = Math.max(0, 1 - Math.abs(busXRef.current - 365) / 210);
          const rfActive = st === 'detecting' || st === 'processing' || st === 'arrived' || st === 'rejected';
          const rssiVal = rfActive
            ? 0.65 + proximity * 0.32 + Math.sin(now * 0.025) * 0.05
            : proximity * 0.45;
          const spiVal =
            st === 'detecting' || st === 'processing'
              ? ((Math.floor(now / 45) % 2 === 0) ? 0.92 : 0.12)
              : st === 'arrived' || st === 'rejected'
              ? 0.28
              : 0.04;

          rssiHistory.current.push(rssiVal);
          if (rssiHistory.current.length > 120) rssiHistory.current.shift();
          spiHistory.current.push(spiVal);
          if (spiHistory.current.length > 120) spiHistory.current.shift();

          setBusX(busXRef.current);
          setWheelDeg(wheelRef.current);
          setPitchDeg(pitchRef.current);
          setTickCount((t) => (t + 1) % 10000);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Draw crisp mini 13.56 MHz RF RSSI + SPI Clock Logic Analyzer
  useEffect(() => {
    const canvas = traceCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 560;
    const h = canvas.clientHeight || 58;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, w, h);

    const drawTrace = (arr: number[], color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      arr.forEach((v, idx) => {
        const x = 6 + (idx / (arr.length - 1)) * (w - 12);
        const y = h - 10 - v * (h - 22);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };

    drawTrace(rssiHistory.current, isUnknownTagTest && simState === 'rejected' ? '#FB7185' : '#F59E0B');
    drawTrace(spiHistory.current, '#34D399');

    ctx.fillStyle = '#94A3B8';
    ctx.font = '8.5px "JetBrains Mono", monospace';
    ctx.fillText('13.56 MHz CARRIER LOCK (AMBER)  |  MFRC522->ESP8266 SPI CLOCK BURST (EMERALD)', 8, 10);
    ctx.restore();
  }, [tickCount, simState, isUnknownTagTest]);

  const rfPulse = (tickCount * 0.08) % 1;
  const spiPulse = (tickCount * 0.15) % 1;
  const isReading = simState === 'detecting' || simState === 'processing';
  const isDenied = simState === 'rejected';
  const isDocked = simState === 'arrived';

  return (
    <div className="lg:col-span-7 bg-[#14171C] rounded-xl border border-neutral-800 p-3.5 text-white space-y-2.5 shadow-md">
      {/* Stage Header + Docked Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isDocked ? 'bg-emerald-400' : isDenied ? 'bg-rose-400' : 'bg-amber-400'}`} />
          <span className="text-xs font-mono font-bold text-amber-400">
            BAY 01 • MFRC522 RF ZONE
          </span>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
              isDocked
                ? 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                : isDenied
                ? 'bg-rose-950 text-rose-400 border border-rose-700'
                : 'bg-neutral-900 text-neutral-400'
            }`}
          >
            {simState.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            id="lab-bus-arrive-btn"
            onClick={onSimulateArrival}
            disabled={simState === 'approaching' || simState === 'detecting' || simState === 'processing'}
            className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 font-mono text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer shadow-md shadow-amber-500/20 transition-all active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>SIMULATE APPROACH</span>
          </button>

          <button
            id="lab-bus-reset-btn"
            onClick={onResetSimulation}
            className="flex items-center gap-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-mono text-xs px-2.5 py-1.5 rounded-lg cursor-pointer transition-all"
            title="Reset Simulation"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET</span>
          </button>
        </div>
      </div>

      {/* Animated SVG Bay 01 Roadway & RFID Interrogation Zone */}
      <div className="relative h-48 border border-neutral-800 rounded-lg bg-[#090D16] overflow-hidden">
        <svg viewBox="0 0 600 176" className="w-full h-full">
          {/* Station Backdrop Canopy */}
          <rect x="330" y="24" width="235" height="98" rx="4" fill="#111827" stroke="#1E293B" strokeWidth="1.2" />
          <rect x="320" y="20" width="255" height="9" rx="2" fill="#334155" />
          <text x="448" y="42" fill="#64748B" fontSize="7" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            SOLVEXIS SMART SHELTER · BAY 01
          </text>

          {/* Asphalt Roadway */}
          <rect x="0" y="122" width="600" height="54" fill="#1E293B" />
          <line x1="0" y1="122" x2="600" y2="122" stroke="#64748B" strokeWidth="2" />
          <line x1="0" y1="149" x2="600" y2="149" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="14 14" opacity="0.4" />

          {/* Expanding 13.56 MHz Electromagnetic Field Rings from Pylon */}
          {[0, 0.33, 0.66].map((offset) => {
            const p = (rfPulse + offset) % 1;
            const r = 14 + p * 52;
            const alpha = (isReading ? 0.72 : 0.25) * (1 - p);
            return (
              <circle
                key={offset}
                cx="468"
                cy="92"
                r={r.toFixed(1)}
                fill="none"
                stroke={isDenied ? '#FB7185' : isDocked ? '#10B981' : '#F59E0B'}
                strokeWidth={isReading ? '1.8' : '1.1'}
                opacity={alpha.toFixed(2)}
              />
            );
          })}

          {/* RFID Reader Pylon + SPI Link to ESP8266 Enclosure */}
          <rect x="462" y="64" width="12" height="58" fill="#475569" />
          <rect
            x="452"
            y="72"
            width="32"
            height="28"
            rx="4"
            fill={isDocked ? '#064E3B' : isDenied ? '#4C0519' : '#451A03'}
            stroke={isDocked ? '#34D399' : isDenied ? '#FB7185' : '#FBBF24'}
            strokeWidth="1.6"
          />
          <text x="468" y="88" fill="#FFFFFF" fontSize="6" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            RC522
          </text>

          {/* SPI 4-Wire Data Bus -> ESP8266 Node */}
          <path d="M 484 86 L 522 86 L 522 66" fill="none" stroke={isReading || isDocked ? '#34D399' : '#334155'} strokeWidth="2" />
          {(isReading || isDocked) && (
            <circle cx={(484 + spiPulse * 38).toFixed(1)} cy="86" r="2.6" fill="#6EE7B7" />
          )}

          {/* ESP8266 MCU Box & Piezo Buzzer Acoustic Waves */}
          <rect x="498" y="42" width="52" height="24" rx="3" fill="#0F172A" stroke={isDocked ? '#34D399' : isDenied ? '#FB7185' : '#60A5FA'} strokeWidth="1.4" />
          <text x="524" y="57" fill="#DBEAFE" fontSize="6.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            ESP8266
          </text>
          {(isDocked || isDenied) && (
            <path
              d="M 554 47 Q 563 54 554 61"
              fill="none"
              stroke={isDenied ? '#FB7185' : '#34D399'}
              strokeWidth="1.6"
            />
          )}

          {/* Smooth Approaching Transit Bus with Suspension Braking Pitch */}
          <g transform={`translate(${busX.toFixed(1)}, 70) rotate(${pitchDeg.toFixed(2)})`}>
            {/* Headlight Beam */}
            <polygon points="74,34 118,24 118,46" fill="#FEF08A" opacity="0.14" />

            {/* Chassis */}
            <rect
              x="-74"
              y="0"
              width="148"
              height="48"
              rx="6"
              fill={isUnknownTagTest ? '#4C0519' : '#1E3A8A'}
              stroke={isUnknownTagTest ? '#FB7185' : '#60A5FA'}
              strokeWidth="1.5"
            />
            <rect x="-70" y="4" width="140" height="5" rx="2" fill={isUnknownTagTest ? '#F43F5E' : '#F59E0B'} />

            {/* Windows */}
            {[-62, -32, -2, 28].map((wx) => (
              <rect key={wx} x={wx} y="12" width="24" height="16" rx="2" fill="#93C5FD" opacity="0.82" />
            ))}
            <path d="M 56 12 L 71 12 L 71 28 L 56 28 Z" fill="#BFDBFE" opacity="0.9" />

            {/* Active Transponder Tag on Nose Bumper */}
            <rect
              x="61"
              y="32"
              width="12"
              height="8"
              rx="1.5"
              fill={isDenied ? '#F43F5E' : '#FBBF24'}
              stroke="#FFFFFF"
              strokeWidth="0.8"
            />
            <text x="-4" y="40" fill="#FFFFFF" fontSize="8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
              {isUnknownTagTest ? 'UNREGISTERED TOKEN' : `${selectedBus.code} · ${selectedBus.name}`}
            </text>

            {/* Spinning 5-spoke wheels */}
            {[-44, 44].map((wx) => (
              <g key={wx} transform={`translate(${wx}, 49)`}>
                <circle r="11" fill="#0F172A" stroke="#475569" strokeWidth="2.5" />
                <g transform={`rotate(${wheelDeg.toFixed(1)})`}>
                  <line x1="-6.5" y1="0" x2="6.5" y2="0" stroke="#CBD5E1" strokeWidth="1.4" />
                  <line x1="0" y1="-6.5" x2="0" y2="6.5" stroke="#CBD5E1" strokeWidth="1.4" />
                </g>
                <circle r="2.2" fill="#F59E0B" />
              </g>
            ))}
          </g>
        </svg>
      </div>

      {/* Live RF RSSI & SPI Logic Analyzer Canvas */}
      <canvas
        ref={traceCanvasRef}
        className="w-full h-14 rounded-lg border border-neutral-800 block"
        aria-label="Live 13.56 MHz RF carrier and MFRC522 SPI clock trace"
      />

      {/* Telemetry Packet & Route Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
        <div
          className={`p-2 rounded border flex items-center justify-between ${
            isDenied ? 'bg-rose-950/60 border-rose-800 text-rose-200' : 'bg-neutral-900 border-neutral-800 text-neutral-300'
          }`}
        >
          <div>
            <span className="text-[9px] text-neutral-500 block">SCANNED UID:</span>
            <span className={`font-bold ${isDenied ? 'text-rose-400' : 'text-amber-400'}`}>
              {rfidPacket || 'Awaiting tag...'}
            </span>
          </div>
          <span
            className={`text-[9px] px-2 py-0.5 rounded font-bold ${
              isDocked ? 'bg-emerald-950 text-emerald-400' : isDenied ? 'bg-rose-950 text-rose-400' : 'text-neutral-500'
            }`}
          >
            {isDocked ? 'VERIFIED ✓' : isDenied ? 'DENIED ✗' : 'IDLE'}
          </span>
        </div>

        <div className="p-2 rounded bg-neutral-900 border border-neutral-800 text-neutral-400 flex items-center justify-between">
          <div>
            <span className="text-[9px] text-neutral-500 block">ACTIVE ITINERARY:</span>
            <span className="text-white font-semibold truncate block max-w-[190px]">
              {!isUnknownTagTest && selectedBus.stops ? selectedBus.stops.join(' ➔ ') : 'Security Test Target'}
            </span>
          </div>
          <span className="text-[9px] text-amber-400">STOP 2</span>
        </div>
      </div>
    </div>
  );
};
