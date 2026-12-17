import React, { Suspense, lazy, useState } from 'react';
import { PageTab } from '../types';
import {
  ArrowRight,
  Radio,
  Sun,
  Footprints,
  Cpu,
  Tv,
  BatteryCharging,
  Users,
  CheckCircle2,
  ArrowDown,
  Sparkles,
  Play,
  Mail,
  Building2,
  ExternalLink,
  GraduationCap,
} from 'lucide-react';
import { SunStrideLogo } from '../components/SunStrideLogo';
import { PROJECT_CONTACT } from '../data/projectData';

const SunStrideHero3D = lazy(() =>
  import('../components/hero3d/SunStrideHero3D').then((m) => ({ default: m.SunStrideHero3D }))
);
const ProjectTourModal = lazy(() =>
  import('../components/ProjectTourModal').then((m) => ({ default: m.ProjectTourModal }))
);

interface HomeViewProps {
  onSelectTab: (tab: PageTab) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onSelectTab }) => {
  const [selectedStationComponent, setSelectedStationComponent] = useState<string>('rfid');
  const [activeWorkFlowStep, setActiveWorkFlowStep] = useState<number>(1);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);

  const stationComponents = [
    {
      id: 'rfid',
      label: 'RFID TRACKING',
      category: 'Telemetry',
      desc: 'Antenna at station approach interrogates approaching transit vehicles, decoding unique route tags without cellular reliance.',
      icon: Radio,
      color: 'emerald',
    },
    {
      id: 'control',
      label: 'CONTROL SYSTEM',
      category: 'Processing',
      desc: 'Sub-milliwatt embedded RISC-V microcontroller coordinates sensor interrupts, local timetable databases, and e-Paper refresh states.',
      icon: Cpu,
      color: 'blue',
    },
    {
      id: 'interface',
      label: 'LOCAL INFO INTERFACE',
      category: 'Commuter Display',
      desc: 'Bistable ultra-low-power digital screen showing route number, destination, and deterministic arrival times in high-contrast sunlight.',
      icon: Tv,
      color: 'sky',
    },
    {
      id: 'solar',
      label: 'SOLAR ENERGY',
      category: 'Primary Harvesting',
      desc: 'Canopy-mounted monocrystalline photovoltaic array engineered to harvest diffuse ambient and direct sunlight across daylight hours.',
      icon: Sun,
      color: 'amber',
    },
    {
      id: 'piezo',
      label: 'PIEZOELECTRIC ENERGY',
      category: 'Kinetic Harvesting',
      desc: 'Sub-floor piezoelectric ceramic transducers convert passenger compressive footstep force into auxiliary micro-electrical pulses.',
      icon: Footprints,
      color: 'teal',
    },
    {
      id: 'storage',
      label: 'ENERGY STORAGE',
      category: 'Power Management',
      desc: 'Low-loss buffer bank with multi-input conditioning circuitry balancing intermittent solar and kinetic inputs for 24/7 reliability.',
      icon: BatteryCharging,
      color: 'indigo',
    },
  ];

  return (
    <div className="w-full bg-[#F4F5F7] text-[#1A1A1A]">
      {/* 1. HERO SECTION */}
      <section className="relative w-full border-b border-[#E2E4E8] bg-tech-grid pt-6 sm:pt-10 pb-10 sm:pb-16 overflow-hidden">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 relative">
          {/* Scientific Status Tag with Official Logo */}
          <div className="inline-flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white border border-[#DCDFE4] text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-wider mb-3 text-[#374151] shadow-xs max-w-full">
            <SunStrideLogo size={24} zoom={1} />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="truncate">SOLVEXIS SMART STATION · ATL PROTOTYPE</span>
          </div>

          <p className="font-mono text-[11px] sm:text-sm font-semibold text-emerald-800 bg-emerald-50/90 border border-emerald-200 rounded-lg px-3 sm:px-3.5 py-2 mb-5 sm:mb-6 max-w-2xl">
            Working ATL prototype: ESP8266 + RFID bus tracking + solar/piezo station power.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 xl:gap-10 items-center">
            {/* Left Col: Headlines & Content */}
            <div className="lg:col-span-5 space-y-4 sm:space-y-5 min-w-0">
              <h1 className="text-[28px] sm:text-4xl lg:text-[42px] xl:text-[48px] font-bold tracking-tight text-[#1A1A1A] leading-[1.08] font-display text-balance">
                REIMAGINING THE BUS STATION FOR A SMARTER, GREENER INDIA.
              </h1>
              
              <p className="text-sm sm:text-lg text-[#4B5563] leading-relaxed max-w-xl">
                Solvexis Smart Station is a smart bus station prototype combining RFID-based vehicle tracking with hybrid solar and piezoelectric energy generation.
              </p>

              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-stretch xl:items-center gap-3 pt-1">
                <button
                  id="hero-primary-cta"
                  onClick={() => onSelectTab('system')}
                  className="flex items-center justify-center gap-2.5 bg-[#1A1A1A] hover:bg-neutral-800 text-white font-mono font-semibold text-xs uppercase tracking-wider px-5 py-3.5 rounded transition-all cursor-pointer shadow-xs group"
                >
                  <span>EXPLORE SOLVEXIS SMART STATION</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  id="hero-secondary-cta"
                  onClick={() => setIsTourOpen(true)}
                  className="flex items-center justify-center gap-2 bg-gradient-to-r from-amber-50 to-emerald-50 hover:from-amber-100 hover:to-emerald-100 border border-amber-300/90 text-[#1A1A1A] font-mono font-bold text-xs uppercase tracking-wider px-5 py-3.5 rounded transition-all cursor-pointer shadow-xs group"
                >
                  <Sparkles className="w-4 h-4 text-amber-600 group-hover:rotate-12 transition-transform" />
                  <span>2-MIN GUIDED TOUR (10 SLIDES)</span>
                  <Play className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600 ml-0.5" />
                </button>
              </div>

              {/* Research Scope Note */}
              <div className="pt-3 border-t border-[#E2E4E8] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#6B7280]">
                <span>CORE PARADIGM:</span>
                <span className="text-[#1A1A1A] font-semibold">SMART MOBILITY + RENEWABLE ENERGY</span>
              </div>
            </div>

            {/* Right Col: Interactive 3D Moving Bus Station Scene */}
            <div className="lg:col-span-7 min-w-0">
              <Suspense
                fallback={
                  <div className="w-full h-[360px] sm:h-[440px] md:h-[500px] lg:h-[580px] rounded-2xl border border-[#CBD5E1] bg-[#DCEEFB] flex items-center justify-center font-mono text-xs text-slate-700">
                    Loading 3D Smart Station Corridor...
                  </div>
                }
              >
                <SunStrideHero3D />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THE PROBLEM SECTION */}
      <section className="py-12 sm:py-16 lg:py-20 bg-[#ECEEF2] border-b border-[#E2E4E8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="max-w-3xl mb-8 sm:mb-14">
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#6B7280] block mb-2">
              THE MOTIVATION
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold font-display tracking-tight text-[#1A1A1A]">
              TWO INFRASTRUCTURE PROBLEMS. ONE INTEGRATED APPROACH.
            </h2>
            <p className="mt-3 text-[#4B5563] text-sm sm:text-base leading-relaxed">
              Modern public transportation networks in developing urban contexts face structural constraints in information accessibility and energy reliance.
            </p>
          </div>

          {/* Problem Cards Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-8 relative">
            {/* 01 / TRANSPORTATION */}
            <div className="bg-white p-5 sm:p-8 rounded-lg border border-[#E2E4E8] shadow-xs space-y-4 relative">
              <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-4">
                <span className="font-mono text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
                  01 / TRANSPORTATION CHALLENGE
                </span>
                <span className="font-mono text-xs text-[#9CA3AF]">PASSENGER FRICTION</span>
              </div>
              <h3 className="text-xl font-bold font-display text-[#1A1A1A]">
                Limited access to real-time bus information
              </h3>
              <p className="text-sm text-[#4B5563] leading-relaxed">
                Public transportation users often lack convenient, direct access to real-time bus schedules at suburban or peri-urban stops. While app-based GPS tracking exists, it relies on personal smartphone ownership, continuous mobile cellular data, and suffers from latency and satellite signal loss in dense urban corridors.
              </p>
              <div className="p-3 bg-[#F4F5F7] rounded border border-[#E2E4E8] text-xs font-mono text-[#374151] space-y-1">
                <span className="font-semibold block text-[#1A1A1A]">SOLVEXIS SMART STATION EXPLORATION:</span>
                <span>Localized RFID interrogation detecting transit vehicles directly at station arrival without requiring continuous cloud polling.</span>
              </div>
            </div>

            {/* 02 / ENERGY */}
            <div className="bg-white p-5 sm:p-8 rounded-lg border border-[#E2E4E8] shadow-xs space-y-4 relative">
              <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-4">
                <span className="font-mono text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded">
                  02 / ENERGY CHALLENGE
                </span>
                <span className="font-mono text-xs text-[#9CA3AF]">INFRASTRUCTURE DEPENDENCE</span>
              </div>
              <h3 className="text-xl font-bold font-display text-[#1A1A1A]">
                Public infrastructure depends on conventional electricity
              </h3>
              <p className="text-sm text-[#4B5563] leading-relaxed">
                Standard digital bus kiosks and illuminated signage require continuous grid electricity connection, which is costly to trench into existing streets and susceptible to grid outages. Millions of physical transit shelters remain passive concrete or metal sheds with zero smart capabilities due to grid constraints.
              </p>
              <div className="p-3 bg-[#F4F5F7] rounded border border-[#E2E4E8] text-xs font-mono text-[#374151] space-y-1">
                <span className="font-semibold block text-[#1A1A1A]">SOLVEXIS SMART STATION EXPLORATION:</span>
                <span>Hybrid solar and piezoelectric energy harvesting generating localized power to sustain low-power digital interfaces independently.</span>
              </div>
            </div>
          </div>

          {/* Convergence Bar */}
          <div className="mt-10 p-5 bg-[#14171C] text-white rounded-lg flex flex-col md:flex-row items-center justify-between gap-4 font-mono text-xs shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>THE CONVERGENCE:</span>
              <span className="text-neutral-300">
                Low-Power Sensing (RFID) + Hybrid Micro-Generation (Solar + Piezo) = Autonomous Station Node
              </span>
            </div>
            <button
              onClick={() => onSelectTab('about')}
              className="text-emerald-400 hover:text-emerald-300 underline cursor-pointer text-left whitespace-nowrap"
            >
              Read full conceptual synthesis →
            </button>
          </div>
        </div>
      </section>

      {/* 3. WHAT IS SOLVEXIS SMART STATION? SECTION */}
      <section className="py-12 sm:py-16 lg:py-20 bg-[#F4F5F7] border-b border-[#E2E4E8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-8 sm:mb-14">
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#6B7280] block mb-2">
              SYSTEM ARCHITECTURE
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold font-display tracking-tight text-[#1A1A1A]">
              A BUS STATION DESIGNED AS A SYSTEM.
            </h2>
            <p className="mt-3 text-[#4B5563] text-sm sm:text-base leading-relaxed">
              Solvexis Smart Station integrates 6 modular subsystems into an interconnected civil unit. Select any component below to examine its engineering role:
            </p>
          </div>

          {/* Interactive Component Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            {/* Component Buttons List (Left 5 Cols) */}
            <div className="lg:col-span-5 space-y-2">
              {stationComponents.map((comp) => {
                const isSelected = selectedStationComponent === comp.id;
                const IconComponent = comp.icon;
                return (
                  <button
                    key={comp.id}
                    id={`station-comp-btn-${comp.id}`}
                    onClick={() => setSelectedStationComponent(comp.id)}
                    className={`w-full text-left p-3.5 rounded-lg border transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] shadow-xs'
                        : 'bg-white text-[#374151] border-[#E2E4E8] hover:bg-[#ECEEF2]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded ${isSelected ? 'bg-neutral-800 text-emerald-400' : 'bg-[#ECEEF2] text-[#1A1A1A]'}`}>
                        <IconComponent className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-mono text-xs font-bold block">{comp.label}</span>
                        <span className={`text-[10px] ${isSelected ? 'text-neutral-400' : 'text-[#6B7280]'}`}>
                          {comp.category}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className={`w-4 h-4 ${isSelected ? 'text-emerald-400' : 'text-[#9CA3AF]'}`} />
                  </button>
                );
              })}
            </div>

            {/* Component Detail Card (Right 7 Cols) */}
            <div className="lg:col-span-7">
              {(() => {
                const current = stationComponents.find((c) => c.id === selectedStationComponent) || stationComponents[0];
                const Icon = current.icon;
                return (
                  <div className="bg-white p-6 sm:p-8 rounded-lg border border-[#E2E4E8] shadow-xs space-y-6">
                    <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-[#1A1A1A] text-white rounded-md">
                          <Icon className="w-6 h-6 text-emerald-400" />
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-[#6B7280] font-semibold">
                            MODULE SPECIFICATION // {current.category}
                          </span>
                          <h3 className="text-xl font-bold font-display text-[#1A1A1A]">
                            {current.label}
                          </h3>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded font-semibold">
                        ACTIVE SUBSYSTEM
                      </span>
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-xs font-mono font-bold text-[#1A1A1A] uppercase tracking-wider">
                        Functional Description
                      </h4>
                      <p className="text-sm text-[#4B5563] leading-relaxed">
                        {current.desc}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F3F4F6] text-xs font-mono">
                      <div className="p-3 bg-[#F4F5F7] rounded border border-[#E2E4E8]">
                        <span className="text-[#6B7280] block text-[10px]">INTEGRATION ROLE:</span>
                        <span className="font-semibold text-[#1A1A1A] mt-0.5 block">
                          Interconnected to Station MCU & Energy Conditioning
                        </span>
                      </div>
                      <div className="p-3 bg-[#F4F5F7] rounded border border-[#E2E4E8]">
                        <span className="text-[#6B7280] block text-[10px]">RESEARCH FOCUS:</span>
                        <span className="font-semibold text-[#1A1A1A] mt-0.5 block">
                          Sub-watt efficiency and deterministic local response
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <button
                        onClick={() => onSelectTab('system')}
                        className="text-xs font-mono font-bold text-[#1A1A1A] hover:text-emerald-700 underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>View full architectural schematics in System page</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS SECTION */}
      <section className="py-12 sm:py-16 lg:py-20 bg-[#14171C] text-white border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-8 sm:mb-14">
            <span className="text-xs font-mono font-semibold uppercase tracking-widest text-emerald-400 block mb-2">
              DUAL SYSTEM WORKFLOW
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold font-display tracking-tight text-white">
              HOW IT WORKS: MOBILITY & ENERGY PATHS.
            </h2>
            <p className="mt-3 text-neutral-400 text-sm sm:text-base leading-relaxed">
              Step through the synchronized physical-to-digital workflows powering Solvexis Smart Station:
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-10">
            {/* Path 1: Transportation Workflow */}
            <div className="bg-[#1C2028] p-5 sm:p-8 rounded-lg border border-neutral-800 space-y-5 sm:space-y-6">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <span className="text-xs font-mono font-bold text-emerald-400 tracking-wider">
                  PATH A // TRANSPORTATION & INFORMATION
                </span>
                <span className="text-[10px] font-mono text-neutral-500">5-STEP SEQUENCE</span>
              </div>

              <div className="space-y-4">
                {[
                  { step: '01', title: 'BUS APPROACHES', desc: 'Transit vehicle enters the 5-meter approach lane perimeter of the station.' },
                  { step: '02', title: 'RFID IDENTIFICATION', desc: 'Station interrogator scans vehicle transponder, extracting UID and route parameters.' },
                  { step: '03', title: 'STATION PROCESSES EVENT', desc: 'Microcontroller decodes UID, verifies route schedule from local lookup table.' },
                  { step: '04', title: 'INFORMATION IS UPDATED', desc: 'Display memory buffer recalculates dwell ETA, route status, and occupancy indicator.' },
                  { step: '05', title: 'PASSENGER RECEIVES BUS STATUS', desc: 'High-contrast bistable screen displays updated arrival info clearly to waiting commuters.' },
                ].map((item, idx) => {
                  const stepNum = idx + 1;
                  return (
                    <div
                      key={item.step}
                      onClick={() => setActiveWorkFlowStep(stepNum)}
                      className={`p-3.5 rounded border transition-all cursor-pointer flex items-start gap-3.5 ${
                        activeWorkFlowStep === stepNum
                          ? 'bg-neutral-900 border-emerald-500/80 text-white'
                          : 'bg-neutral-950/60 border-neutral-800/80 text-neutral-400 hover:border-neutral-700'
                      }`}
                    >
                      <div className={`font-mono text-xs font-bold px-2 py-1 rounded shrink-0 ${
                        activeWorkFlowStep === stepNum ? 'bg-emerald-500 text-black' : 'bg-neutral-800 text-neutral-400'
                      }`}>
                        {item.step}
                      </div>
                      <div>
                        <h4 className="text-xs font-mono font-bold text-white mb-0.5">{item.title}</h4>
                        <p className="text-xs text-neutral-400 leading-normal">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Path 2: Energy Harvesting Workflow */}
            <div className="bg-[#1C2028] p-6 sm:p-8 rounded-lg border border-neutral-800 space-y-6">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <span className="text-xs font-mono font-bold text-amber-400 tracking-wider">
                  PATH B // HYBRID ENERGY HARVESTING
                </span>
                <span className="text-[10px] font-mono text-neutral-500">POWER FLOW</span>
              </div>

              <div className="space-y-4">
                {/* Sunlight */}
                <div className="p-4 rounded bg-neutral-950/80 border border-neutral-800 flex items-start gap-3.5">
                  <Sun className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-mono font-bold text-amber-400 block">SUNLIGHT → SOLAR GENERATION</span>
                    <p className="text-xs text-neutral-400 mt-1 leading-normal">
                      Continuous daytime photon irradiance produces baseline DC electrical charge through canopy-mounted PV cells.
                    </p>
                  </div>
                </div>

                {/* Foot Pressure */}
                <div className="p-4 rounded bg-neutral-950/80 border border-neutral-800 flex items-start gap-3.5">
                  <Footprints className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-mono font-bold text-cyan-400 block">FOOT PRESSURE → PIEZOELECTRIC GENERATION</span>
                    <p className="text-xs text-neutral-400 mt-1 leading-normal">
                      Compressive force from passenger footfalls excites sub-floor ceramic discs, producing high-voltage micro-pulses.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-center text-neutral-500">
                  <ArrowDown className="w-4 h-4 text-neutral-400 animate-pulse" />
                </div>

                {/* Energy Management */}
                <div className="p-4 rounded bg-neutral-950/80 border border-neutral-800 flex items-start gap-3.5">
                  <BatteryCharging className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-mono font-bold text-indigo-400 block">ENERGY MANAGEMENT & STORAGE</span>
                    <p className="text-xs text-neutral-400 mt-1 leading-normal">
                      Synchronous Schottky bridge rectification and buck converter regulate pulses into a stabilized DC storage bank.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-center text-neutral-500">
                  <ArrowDown className="w-4 h-4 text-neutral-400 animate-pulse" />
                </div>

                {/* Station System */}
                <div className="p-4 rounded bg-neutral-900 border border-emerald-500/50 flex items-start gap-3.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-mono font-bold text-white block">STATION SYSTEM CONSUMPTION</span>
                    <p className="text-xs text-neutral-400 mt-1 leading-normal">
                      Power is directed strictly to low-power RFID interrogation sweeps and static bistable display refresh cycles.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. TEAM, MENTOR & ATL INSTITUTIONAL CREDITS */}
      <section className="py-16 bg-white border-b border-[#E2E4E8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-mono font-semibold uppercase tracking-widest text-emerald-700 block">
                EXHIBITION CREDITS &amp; INSTITUTION
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#1A1A1A]">
                TEAM, ATL MENTOR &amp; ACADEMIC CONTACT
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                id="home-mailto-contact"
                href={`mailto:${PROJECT_CONTACT.email}?subject=Solvexis%20Smart%20Station%20ATL%20Science%20Exhibition%20Inquiry`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1A1A] hover:bg-neutral-800 text-white font-mono text-xs font-bold transition-colors shadow-xs"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-400" />
                <span>{PROJECT_CONTACT.email}</span>
              </a>
              <button
                onClick={() => onSelectTab('team')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F4F5F7] hover:bg-[#ECEEF2] border border-[#DCDFE4] text-[#1A1A1A] font-mono text-xs font-bold cursor-pointer transition-colors"
              >
                <span>Full Team Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* School & ATL Card */}
            <div className="p-6 rounded-xl bg-[#F8F9FB] border border-[#E2E4E8] space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#1A1A1A] text-white flex items-center justify-center">
                <Building2 className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">
                  INCUBATED AT
                </span>
                <h3 className="text-base font-bold font-display text-[#1A1A1A]">
                  {PROJECT_CONTACT.school}
                </h3>
                <p className="text-xs font-mono text-[#6B7280] mt-1">
                  {PROJECT_CONTACT.lab} · Atal Innovation Mission (NITI Aayog)
                </p>
              </div>
            </div>

            {/* Project Lead Card: Affan Adil */}
            <div className="p-6 rounded-xl bg-[#F8F9FB] border border-[#E2E4E8] space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-amber-700 uppercase">
                    PROJECT LEAD · INNOVATOR
                  </span>
                  <GraduationCap className="w-4 h-4 text-[#6B7280]" />
                </div>
                <h3 className="text-base font-bold font-display text-[#1A1A1A]">
                  Affan Adil (Class VIII)
                </h3>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  Project creator &amp; lead innovator responsible for ESP8266 firmware, RFID tracking, CAD shelter concept, and solar/piezo bench testing.
                </p>
              </div>
              <a
                href="https://affanadil.lovable.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#1A1A1A] hover:text-emerald-700 underline pt-1"
              >
                <span>affanadil.lovable.app</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Team Member Card: Sudipta Soren */}
            <div className="p-6 rounded-xl bg-[#F8F9FB] border border-[#E2E4E8] space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-sky-700 uppercase">
                    TEAM MEMBER · CO-BUILDER
                  </span>
                  <Users className="w-4 h-4 text-[#6B7280]" />
                </div>
                <h3 className="text-base font-bold font-display text-[#1A1A1A]">
                  Sudipta Soren
                </h3>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  Student team member working alongside Affan Adil on prototype hardware assembly, sensor wiring verification, and exhibition testing.
                </p>
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#6B7280] pt-1">
                PM Shri JNV · ATL Team
              </span>
            </div>

            {/* Mentor Card */}
            <div className="p-6 rounded-xl bg-[#F8F9FB] border border-[#E2E4E8] space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">
                    ATL PROJECT MENTOR
                  </span>
                  <Users className="w-4 h-4 text-[#6B7280]" />
                </div>
                <h3 className="text-base font-bold font-display text-[#1A1A1A]">
                  Mrinmoy Chowhan
                </h3>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  Atal Tinkering Lab mentor guiding experimental rigor, laboratory safety, hardware troubleshooting, and scientific validation.
                </p>
              </div>
              <a
                href="https://mrinmoychowhan.lovable.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#1A1A1A] hover:text-emerald-700 underline pt-1"
              >
                <span>mrinmoychowhan.lovable.app</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FINAL CALL TO ACTION */}
      <section className="py-14 sm:py-20 bg-[#F4F5F7]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5 sm:space-y-6">
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#6B7280] block">
            INTERACTIVE SIMULATION
          </span>
          <h2 className="text-2xl sm:text-5xl font-bold font-display tracking-tight text-[#1A1A1A]">
            EXPLORE THE SYSTEM.
          </h2>
          <p className="text-sm sm:text-lg text-[#4B5563] max-w-2xl mx-auto leading-relaxed">
            Go beyond the prototype and explore the research, architecture, and interactive simulations behind Solvexis Smart Station.
          </p>
          <div className="pt-2 sm:pt-4 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
            <button
              id="home-bottom-cta-lab"
              onClick={() => onSelectTab('lab')}
              className="w-full sm:w-auto flex items-center justify-center gap-3 bg-[#1A1A1A] hover:bg-neutral-800 text-white font-mono font-semibold text-xs uppercase tracking-wider px-8 py-4 rounded transition-all cursor-pointer shadow-xs group"
            >
              <span>ENTER INTERACTIVE LAB</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
            <button
              id="home-bottom-cta-research"
              onClick={() => onSelectTab('research')}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white hover:bg-[#ECEEF2] border border-[#DCDFE4] text-[#1A1A1A] font-mono font-semibold text-xs uppercase tracking-wider px-6 py-4 rounded transition-all cursor-pointer shadow-xs"
            >
              <span>RESEARCH METHODOLOGY →</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2-Minute 10-Slide Project Tour Modal Overlay */}
      {isTourOpen && (
        <Suspense fallback={null}>
          <ProjectTourModal
            isOpen={isTourOpen}
            onClose={() => setIsTourOpen(false)}
            onNavigateToLab={() => onSelectTab('lab')}
            onNavigateToDocs={() => onSelectTab('docs')}
          />
        </Suspense>
      )}
    </div>
  );
};
