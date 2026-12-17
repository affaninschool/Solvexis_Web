/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState } from 'react';
import { PageTab } from './types';
import { Preloader } from './components/Preloader';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomeView } from './views/HomeView';

const ResearchView = lazy(() =>
  import('./views/ResearchView').then((m) => ({ default: m.ResearchView }))
);
const SystemView = lazy(() =>
  import('./views/SystemView').then((m) => ({ default: m.SystemView }))
);
const InteractiveLabView = lazy(() =>
  import('./views/InteractiveLabView').then((m) => ({ default: m.InteractiveLabView }))
);
const ImpactView = lazy(() =>
  import('./views/ImpactView').then((m) => ({ default: m.ImpactView }))
);
const TeamView = lazy(() => import('./views/TeamView').then((m) => ({ default: m.TeamView })));
const AboutView = lazy(() => import('./views/AboutView').then((m) => ({ default: m.AboutView })));
const DocumentationView = lazy(() =>
  import('./views/DocumentationView').then((m) => ({ default: m.DocumentationView }))
);
const ContactView = lazy(() =>
  import('./views/ContactView').then((m) => ({ default: m.ContactView }))
);

const ViewFallback: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
    <div className="rounded-xl border border-[#E2E4E8] bg-white p-8 font-mono text-xs text-[#6B7280] flex items-center justify-center">
      Loading module...
    </div>
  </div>
);

export default function App() {
  const getInitialParams = () => {
    if (typeof window === 'undefined') return { tab: 'home' as PageTab, labModule: 'tracking' as const };
    const params = new URLSearchParams(window.location.search);
    const hasSolarOrSteps = params.has('solar') || params.has('steps');
    const modParam = params.get('module');
    const validModules = ['tracking', 'energy', 'builder', 'explorer'] as const;
    const labModule = validModules.includes(modParam as any)
      ? (modParam as 'tracking' | 'energy' | 'builder' | 'explorer')
      : hasSolarOrSteps
      ? 'energy'
      : 'tracking';
    const tab: PageTab = hasSolarOrSteps || params.has('module') ? 'lab' : 'home';
    return { tab, labModule };
  };

  const initial = getInitialParams();
  const [showPreloader, setShowPreloader] = useState<boolean>(() => initial.tab === 'home');
  const [activeTab, setActiveTab] = useState<PageTab>(initial.tab);

  const handleSelectTab = (tab: PageTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReplayPreloader = () => {
    setShowPreloader(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#1A1A1A] relative">
      {/* System Initialization Preloader */}
      {showPreloader && (
        <Preloader onComplete={() => setShowPreloader(false)} />
      )}

      {/* Main App Layout */}
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onReplayPreloader={handleReplayPreloader}
      />

      <main className="flex-1 w-full">
        <Suspense fallback={<ViewFallback />}>
          {activeTab === 'home' && <HomeView onSelectTab={handleSelectTab} />}
          {activeTab === 'research' && <ResearchView onSelectTab={handleSelectTab} />}
          {activeTab === 'system' && <SystemView onSelectTab={handleSelectTab} />}
          {activeTab === 'lab' && (
            <InteractiveLabView onSelectTab={handleSelectTab} initialModule={initial.labModule} />
          )}
          {activeTab === 'impact' && <ImpactView onSelectTab={handleSelectTab} />}
          {activeTab === 'team' && <TeamView onSelectTab={handleSelectTab} />}
          {activeTab === 'about' && <AboutView onSelectTab={handleSelectTab} />}
          {activeTab === 'docs' && <DocumentationView onSelectTab={handleSelectTab} />}
          {activeTab === 'contact' && <ContactView onSelectTab={handleSelectTab} />}
        </Suspense>
      </main>

      <Footer onSelectTab={handleSelectTab} />
      <OfflineIndicator />
    </div>
  );
}

