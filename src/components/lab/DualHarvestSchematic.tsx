import React, { useEffect, useRef, useState } from 'react';

interface DualHarvestSchematicProps {
  solarPct: number;
  stepsPct: number;
  solarWatts: number;
  piezoWatts: number;
  netWatts: number;
  isTabHidden?: boolean;
}

export const DualHarvestSchematic: React.FC<DualHarvestSchematicProps> = ({
  solarPct,
  stepsPct,
  solarWatts,
  piezoWatts,
  netWatts,
  isTabHidden = false,
}) => {
  const [phase, setPhase] = useState(0);
  const phaseRef = useRef(0);
  const hiddenRef = useRef(isTabHidden);

  useEffect(() => {
    hiddenRef.current = isTabHidden;
  }, [isTabHidden]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    let rafId = 0;
    let last = performance.now();
    let uiAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      if (!hiddenRef.current) {
        phaseRef.current = (phaseRef.current + dt * 0.9) % 1;
        uiAccum += dt;
        if (uiAccum >= 0.033) {
          uiAccum = 0;
          setPhase(phaseRef.current);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const sunAlpha = (0.18 + (solarPct / 100) * 0.82).toFixed(2);
  const walkerX = 76 + ((Math.sin(phase * Math.PI * 2) + 1) / 2) * 86;
  const walkerSwing = Math.sin(phase * Math.PI * 10) * 5;
  const tileGlow = stepsPct > 0 ? Math.abs(Math.sin(phase * Math.PI * 5)) : 0;

  return (
    <div className="bg-[#0B0F17] rounded-xl border border-neutral-800 p-3 text-white space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-neutral-400">
        <span className="text-amber-400 font-bold">LIVE DUAL-HARVEST SCHEMATIC (RESPONDS TO SLIDERS)</span>
        <span className={netWatts >= 0 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
          {netWatts >= 0 ? `SURPLUS +${netWatts} W` : `BUFFER ASSIST ${netWatts} W`}
        </span>
      </div>

      <svg viewBox="0 0 640 124" className="w-full h-28 select-none">
        {/* Sun & Solar Rays */}
        <circle cx="52" cy="24" r="18" fill="#F59E0B" opacity={(Number(sunAlpha) * 0.25).toFixed(2)} />
        <circle cx="52" cy="24" r="10" fill="#FDE047" opacity={sunAlpha} />
        {solarPct > 3 &&
          [0, 0.5].map((off) => {
            const p = (phase + off) % 1;
            const px = 62 + p * 66;
            const py = 28 + p * 12;
            return <circle key={off} cx={px.toFixed(1)} cy={py.toFixed(1)} r="2.5" fill="#FDE047" opacity={sunAlpha} />;
          })}

        {/* Solar Panel Block */}
        <g transform="translate(120, 26)">
          <rect width="84" height="32" rx="4" fill="#1E3A8A" stroke="#F59E0B" strokeWidth="1.5" />
          <text x="42" y="15" fill="#FDE047" fontSize="8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            PV {solarWatts} W
          </text>
          <text x="42" y="25" fill="#93C5FD" fontSize="6.5" textAnchor="middle" fontFamily="monospace">
            {solarPct}% SUN
          </text>
        </g>

        {/* Piezo Walkway + Walking Commuter */}
        <g>
          <rect
            x="70"
            y="96"
            width="134"
            height="10"
            rx="2"
            fill={tileGlow > 0.5 && stepsPct > 5 ? '#10B981' : '#065F46'}
            stroke="#34D399"
            strokeWidth="1.2"
          />
          {stepsPct > 3 && (
            <g transform={`translate(${walkerX.toFixed(1)}, 78)`}>
              <circle cx="0" cy="-6" r="3.5" fill="#E2E8F0" />
              <line x1="0" y1="-2" x2="0" y2="10" stroke="#CBD5E1" strokeWidth="2.2" />
              <line x1="0" y1="10" x2={walkerSwing.toFixed(1)} y2="18" stroke="#94A3B8" strokeWidth="1.8" />
              <line x1="0" y1="10" x2={(-walkerSwing).toFixed(1)} y2="18" stroke="#94A3B8" strokeWidth="1.8" />
            </g>
          )}
          <text x="137" y="118" fill="#6EE7B7" fontSize="7" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            PIEZO MODEL {piezoWatts} W ({stepsPct}% TRAFFIC)
          </text>
        </g>

        {/* Energy Conduits into LiFePO4 Hub */}
        <path d="M 204 42 L 296 42 L 296 54" fill="none" stroke={solarPct > 0 ? '#F59E0B' : '#334155'} strokeWidth="2" />
        <path d="M 204 101 L 296 101 L 296 86" fill="none" stroke={stepsPct > 0 ? '#10B981' : '#334155'} strokeWidth="2" />
        {solarPct > 0 && (
          <circle cx={(204 + phase * 92).toFixed(1)} cy="42" r="2.8" fill="#FDE047" />
        )}
        {stepsPct > 0 && (
          <circle cx={(204 + phase * 92).toFixed(1)} cy="101" r="2.8" fill="#6EE7B7" />
        )}

        {/* Conditioning & Battery Buffer */}
        <g transform="translate(256, 54)">
          <rect width="124" height="34" rx="5" fill="#064E3B" stroke="#10B981" strokeWidth="1.5" />
          <text x="62" y="15" fill="#ECFDF5" fontSize="8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            12.8V LiFePO4 MPPT
          </text>
          <text x="62" y="26" fill="#6EE7B7" fontSize="7" textAnchor="middle" fontFamily="monospace">
            IN: {(solarWatts + piezoWatts).toFixed(1)} W TOTAL
          </text>
        </g>

        {/* Bus Bar to Station Electronics Load */}
        <path d="M 380 71 L 468 71" fill="none" stroke="#38BDF8" strokeWidth="2.2" />
        <circle cx={(380 + phase * 88).toFixed(1)} cy="71" r="2.8" fill="#7DD3FC" />

        {/* Station Core Load (4.2 W) */}
        <g transform="translate(468, 42)">
          <rect width="148" height="58" rx="6" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.5" />
          <text x="74" y="18" fill="#FFFFFF" fontSize="8.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            STATION CORE LOAD
          </text>
          <text x="74" y="31" fill="#7DD3FC" fontSize="7.5" textAnchor="middle" fontFamily="monospace">
            ESP8266 + RFID + PID
          </text>
          <text x="74" y="46" fill="#34D399" fontSize="8.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            4.2 W DRAW ({netWatts >= 0 ? 'NET +' : 'DEF '}{netWatts} W)
          </text>
        </g>
      </svg>
    </div>
  );
};
