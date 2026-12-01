import { useEffect, useState } from 'react';
import { Flame, Snowflake, Zap, ZapOff, Minus, Plus } from 'lucide-react';
import {
  SUBSTANCES,
  SUBSTANCE_ORDER,
  SubstanceId,
  TEMPERATURE_PRESETS,
  TEMP_MAX_C,
  TEMP_MIN_C,
} from './sim/chemistryData';
import { clampTemperature, getThermalMetrics } from './sim/chemistryLogic';
import { LatticeViewport3D } from './components/LatticeViewport3D';
import { BondStrengthSpectrum } from './components/BondStrengthSpectrum';
import { CompareAllView } from './components/CompareAllView';
import { ConceptCheckView } from './components/ConceptCheckView';

type AppTab = 'simulator' | 'compare' | 'quiz';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('simulator');
  const [substanceId, setSubstanceId] = useState<SubstanceId>('nacl');
  const [temperatureC, setTemperatureC] = useState<number>(25);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [autoSweepMode, setAutoSweepMode] = useState<'none' | 'heat' | 'cool'>('none');

  // Optional auto-heating / auto-cooling sweep for classroom demonstrations
  useEffect(() => {
    if (autoSweepMode === 'none') return;
    const interval = window.setInterval(() => {
      setTemperatureC((prev) => {
        const step = autoSweepMode === 'heat' ? 18 : -18;
        const next = clampTemperature(prev + step);
        if (next === TEMP_MAX_C || next === TEMP_MIN_C) {
          setAutoSweepMode('none');
        }
        return next;
      });
    }, 60);
    return () => window.clearInterval(interval);
  }, [autoSweepMode]);

  const handleSetTemperature = (next: number) => {
    setAutoSweepMode('none');
    setTemperatureC(clampTemperature(next));
  };

  const handleResetLab = () => {
    setAutoSweepMode('none');
    setIsPaused(false);
    setSubstanceId('nacl');
    setTemperatureC(25);
    setActiveTab('simulator');
  };

  const spec = SUBSTANCES[substanceId];
  const metrics = getThermalMetrics(substanceId, temperatureC);

  const latticePercent = Math.round(metrics.latticeBondIntegrity * 100);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-8 sticky top-0 z-30">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('simulator');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          HKDSE ChemLab
        </a>

        <nav aria-label="Primary navigation" className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'simulator'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            3D Simulator
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('compare')}
            className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'compare'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Compare All 4
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quiz')}
            className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'quiz'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Concept Check
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleResetLab}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset Lab
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'simulator' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Interactive Stage + Bond Strength Spectrum */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-5">
                <LatticeViewport3D
                  substanceId={substanceId}
                  temperatureC={temperatureC}
                  isPaused={isPaused}
                  onTogglePause={() => setIsPaused((p) => !p)}
                />

                <BondStrengthSpectrum
                  activeSubstance={substanceId}
                  temperatureC={temperatureC}
                  onSelectSubstance={setSubstanceId}
                  onSetTemperature={handleSetTemperature}
                />
              </div>

              {/* Right Control & HKDSE Concept Deck */}
              <aside className="lg:col-span-5 xl:col-span-4 space-y-4">
                {/* 1. Substance Selector (Strictly the 4 requested substances) */}
                <section className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="flex items-baseline justify-between mb-2.5">
                    <h1 className="text-sm font-semibold text-slate-900">
                      Select Substance
                    </h1>
                    <span className="text-xs text-slate-500">HKDSE Chapter 9</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Substances">
                    {SUBSTANCE_ORDER.map((id) => {
                      const item = SUBSTANCES[id];
                      const active = id === substanceId;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSubstanceId(id)}
                          className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-semibold truncate">{item.name}</span>
                            <span
                              className={`text-xs font-mono shrink-0 ${
                                active ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {item.formula}
                            </span>
                          </div>
                          <div
                            className={`text-[11px] mt-0.5 truncate ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {item.structureType}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Temperature Chamber Control */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label
                        htmlFor="chamber-temperature-slider"
                        className="block text-sm font-semibold text-slate-900"
                      >
                        Chamber Temperature
                      </label>
                      <span className="text-xs text-slate-500">
                        {spec.sublimesAtOneAtm
                          ? `Sublimation pt: ${spec.meltingPointC} °C`
                          : `m.p. ${spec.meltingPointC} °C · b.p. ${spec.boilingPointC} °C`}
                      </span>
                    </div>
                    <div className="text-2xl font-mono font-semibold text-slate-900 tabular-nums">
                      {temperatureC} °C
                    </div>
                  </div>

                  <input
                    id="chamber-temperature-slider"
                    type="range"
                    min={TEMP_MIN_C}
                    max={TEMP_MAX_C}
                    step={5}
                    value={temperatureC}
                    onChange={(e) => handleSetTemperature(Number(e.target.value))}
                    className="temp-slider w-full bg-gradient-to-r from-sky-200 via-amber-200 to-rose-300"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSetTemperature(temperatureC - 50)}
                        aria-label="Decrease temperature by 50 degrees Celsius"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                        <span>50°</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetTemperature(temperatureC + 50)}
                        aria-label="Increase temperature by 50 degrees Celsius"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>50°</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAutoSweepMode((m) => (m === 'cool' ? 'none' : 'cool'))
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                          autoSweepMode === 'cool'
                            ? 'bg-sky-700 text-white border-sky-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Snowflake className="w-3.5 h-3.5" />
                        <span>{autoSweepMode === 'cool' ? 'Stop' : 'Cool'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAutoSweepMode((m) => (m === 'heat' ? 'none' : 'heat'))
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                          autoSweepMode === 'heat'
                            ? 'bg-rose-700 text-white border-rose-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>{autoSweepMode === 'heat' ? 'Stop' : 'Heat'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Jump Presets */}
                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                      Quick Temperature Presets
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {TEMPERATURE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleSetTemperature(preset.tempC)}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                            temperatureC === preset.tempC
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                          title={preset.hint}
                        >
                          {preset.label} ({preset.tempC}°)
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* 3. Live Bond & Structural Analysis */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Structure &amp; Bond Behaviour
                    </h3>
                    <span className="text-xs font-mono text-slate-600 tabular-nums">
                      Integrity: {latticePercent}%
                    </span>
                  </div>

                  {/* Lattice Interaction Integrity Meter */}
                  <div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-150 rounded-full"
                        style={{
                          width: `${latticePercent}%`,
                          backgroundColor: spec.bonding.primaryBondColor,
                        }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-800">
                      {metrics.bondStatusLabel}
                    </p>
                  </div>

                  {/* Special CO2 Intramolecular Indicator */}
                  {substanceId === 'co2' && (
                    <div className="bg-sky-50 border border-sky-200 rounded-lg p-2.5 text-xs text-sky-950">
                      <div className="font-semibold">
                        C=O Covalent Bonds (Inside Molecule): 100% Intact
                      </div>
                      <div className="text-sky-800 mt-0.5">
                        {spec.bonding.intramolecularNote}
                      </div>
                    </div>
                  )}

                  {/* HKDSE Explanation */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-700 leading-relaxed">
                    <div>
                      <span className="font-semibold text-slate-900">Arrangement: </span>
                      {spec.arrangementSummary}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">At {temperatureC} °C: </span>
                      {metrics.thermalExplanation}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">Why this m.p.? </span>
                      {spec.whyMeltingPointExplanation}
                    </div>
                  </div>

                  {/* Conductivity Status */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700">Electrical Conductivity:</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        metrics.electricalConductivityNow ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {metrics.electricalConductivityNow ? (
                        <Zap className="w-3.5 h-3.5" />
                      ) : (
                        <ZapOff className="w-3.5 h-3.5" />
                      )}
                      <span>{metrics.conductivityStatusLabel}</span>
                    </span>
                  </div>

                  {/* Exam Key Point */}
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 leading-relaxed">
                    {spec.misconceptionAlert}
                  </div>
                </section>
              </aside>
            </div>
          </div>
        )}

        {activeTab === 'compare' && (
          <CompareAllView
            temperatureC={temperatureC}
            onChangeTemperature={handleSetTemperature}
            onSelectFor3D={(id) => {
              setSubstanceId(id);
              setActiveTab('simulator');
            }}
          />
        )}

        {activeTab === 'quiz' && <ConceptCheckView />}
      </main>
    </div>
  );
}
