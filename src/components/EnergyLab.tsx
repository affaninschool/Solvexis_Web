/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState, useEffect } from 'react';
import {
  Sun,
  Footprints,
  Zap,
  ShieldCheck,
  Sparkles,
  BatteryCharging,
  Layers,
  Activity,
} from 'lucide-react';
import { SunTrackSimulator } from './lab/SunTrackSimulator';

const StepVoltSimulator = lazy(() =>
  import('./lab/StepVoltSimulator').then((m) => ({ default: m.StepVoltSimulator }))
);
const RoadVoltSimulator = lazy(() =>
  import('./lab/RoadVoltSimulator').then((m) => ({ default: m.RoadVoltSimulator }))
);
const BrakeBackSimulator = lazy(() =>
  import('./lab/BrakeBackSimulator').then((m) => ({ default: m.BrakeBackSimulator }))
);
const EcoFusionSimulator = lazy(() =>
  import('./lab/EcoFusionSimulator').then((m) => ({ default: m.EcoFusionSimulator }))
);

interface EnergyLabProps {
  onExploreModule?: (moduleId: string) => void;
}

export const EnergyLab: React.FC<EnergyLabProps> = () => {
  const [activeInnovation, setActiveInnovation] = useState<
    'suntrack' | 'stepvolt' | 'roadvolt' | 'brakeback' | 'ecofusion'
  >('suntrack');

  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onVis = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  return (
    <div className="w-full bg-[#F4F5F7] text-[#1A1A1A] space-y-6">
      {/* ========================================================================= */}
      {/* 1. HERO & PURPOSE STATEMENT */}
      {/* ========================================================================= */}
      <section className="bg-white rounded-2xl border border-[#E2E4E8] p-5 sm:p-7 shadow-xs relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-amber-500/10 via-emerald-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#14171C] text-white text-[11px] font-mono font-bold tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>ATL ADVANCED RESEARCH EXPANSION</span>
            </div>

            <button
              onClick={() => setReducedMotion(!reducedMotion)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono transition-colors cursor-pointer border ${
                reducedMotion
                  ? 'bg-neutral-900 text-white border-neutral-800'
                  : 'bg-neutral-100 text-neutral-600 border-neutral-200 hover:bg-neutral-200'
              }`}
              title="Toggle animation motion reduction"
            >
              <Activity className="w-3 h-3 text-amber-500" />
              <span>{reducedMotion ? 'REDUCED MOTION: ON' : 'REDUCED MOTION: OFF'}</span>
            </button>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-4xl font-bold font-display text-neutral-900 tracking-tight">
              SOLVEXIS SMART STATION ENERGY LAB
            </h2>
            <p className="text-lg sm:text-xl font-medium text-amber-800 font-display italic">
              “Every Movement Has Potential.”
            </p>
            <p className="text-sm sm:text-base text-neutral-600 max-w-3xl leading-relaxed">
              Explore how intelligent solar positioning and energy recovery concepts could contribute to more sustainable transport infrastructure.
            </p>
          </div>

          {/* THREE-TIER INTEGRITY CLASSIFICATION LEGEND */}
          <div className="mt-4 pt-4 border-t border-neutral-200/80">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500 mb-2.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>STRICT RESEARCH CLASSIFICATION &amp; INTEGRITY FRAMEWORK</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-emerald-950 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[11px] text-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-600" />
                  <span>WORKING PROTOTYPE</span>
                </div>
                <p className="text-[11px] text-emerald-900/90 font-sans leading-relaxed">
                  ESP8266 NodeMCU, RC522 RFID reader, 4 registered RFID cards, LED &amp; buzzer feedback, offline Wi-Fi AP, local dashboard &amp; API.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-950 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[11px] text-amber-800">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>CONCEPTUAL MODEL</span>
                </div>
                <p className="text-[11px] text-amber-900/90 font-sans leading-relaxed">
                  Solar-tracking assembly, piezoelectric floor representation, speed-breaker kinetic recovery, vehicle regenerative braking.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/80 text-sky-950 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[11px] text-sky-800">
                  <span className="w-2 h-2 rounded-full bg-sky-500" />
                  <span>SIMULATED EXPERIENCE</span>
                </div>
                <p className="text-[11px] text-sky-900/90 font-sans leading-relaxed">
                  Animated energy flows, illustrative fixed vs tracking simulation, interactive road &amp; footstep mechanics, educational diagrams.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. INNOVATION TAB SELECTOR */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 p-1.5 bg-white rounded-xl border border-[#E2E4E8] shadow-xs font-mono text-xs">
        {[
          { id: 'suntrack', label: 'INNOVATION A · SUNTRACK', sub: 'Intelligent Solar Tracking', icon: Sun },
          { id: 'stepvolt', label: 'INNOVATION B · STEPVOLT', sub: 'Footstep Piezoelectric', icon: Footprints },
          { id: 'roadvolt', label: 'INNOVATION C · ROADVOLT', sub: 'Speed-Breaker Recovery', icon: Zap },
          { id: 'brakeback', label: 'INNOVATION D · BRAKEBACK', sub: 'Regenerative Braking', icon: BatteryCharging },
          { id: 'ecofusion', label: 'INNOVATION E · ECOFUSION', sub: 'Unified Infrastructure', icon: Layers },
        ].map((item) => {
          const isActive = activeInnovation === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setActiveInnovation(item.id as any)}
              className={`lg:flex-1 lg:min-w-[170px] flex items-center gap-2.5 p-2.5 rounded-lg text-left transition-all cursor-pointer ${
                isActive
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'bg-neutral-50/80 text-neutral-700 hover:bg-neutral-100 border border-transparent'
              }`}
            >
              <div className={`p-1.5 rounded-md shrink-0 ${isActive ? 'bg-amber-400 text-neutral-950' : 'bg-neutral-200 text-neutral-700'}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="font-bold block text-[11px] truncate">{item.label}</span>
                <span className={`text-[10px] block truncate ${isActive ? 'text-neutral-300' : 'text-neutral-500'}`}>
                  {item.sub}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 3. SIMULATOR STAGES */}
      {/* ========================================================================= */}
      <Suspense
        fallback={
          <div className="rounded-xl border border-[#E2E4E8] bg-white p-8 font-mono text-xs text-[#6B7280] text-center">
            Loading simulator...
          </div>
        }
      >
        {activeInnovation === 'suntrack' && (
          <SunTrackSimulator reducedMotion={reducedMotion} isTabHidden={isTabHidden} />
        )}
        {activeInnovation === 'stepvolt' && (
          <StepVoltSimulator reducedMotion={reducedMotion} isTabHidden={isTabHidden} />
        )}
        {activeInnovation === 'roadvolt' && (
          <RoadVoltSimulator reducedMotion={reducedMotion} isTabHidden={isTabHidden} />
        )}
        {activeInnovation === 'brakeback' && (
          <BrakeBackSimulator reducedMotion={reducedMotion} isTabHidden={isTabHidden} />
        )}
        {activeInnovation === 'ecofusion' && (
          <EcoFusionSimulator reducedMotion={reducedMotion} isTabHidden={isTabHidden} />
        )}
      </Suspense>
    </div>
  );
};
