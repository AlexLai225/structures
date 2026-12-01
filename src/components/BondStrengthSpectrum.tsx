import { SUBSTANCES, SUBSTANCE_ORDER, SubstanceId, TEMP_MAX_C, TEMP_MIN_C } from '../sim/chemistryData';
import { getPhaseAtTemperature } from '../sim/chemistryLogic';

interface BondStrengthSpectrumProps {
  activeSubstance: SubstanceId;
  temperatureC: number;
  onSelectSubstance: (id: SubstanceId) => void;
  onSetTemperature: (tempC: number) => void;
}

export function BondStrengthSpectrum({
  activeSubstance,
  temperatureC,
  onSelectSubstance,
  onSetTemperature,
}: BondStrengthSpectrumProps) {
  const tempPercent = ((temperatureC - TEMP_MIN_C) / (TEMP_MAX_C - TEMP_MIN_C)) * 100;

  return (
    <section
      aria-label="Bond strength comparison"
      className="bg-white border border-slate-200 rounded-xl p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Bond Strength &amp; Melting Point Comparison
          </h3>
          <p className="text-xs text-slate-500">
            Energy needed to overcome lattice or intermolecular interactions
          </p>
        </div>
        <div className="text-xs font-mono text-slate-700 tabular-nums">
          Current: <span className="font-semibold text-slate-900">{temperatureC} °C</span>
        </div>
      </div>

      {/* Thermal scale ruler with live marker */}
      <div className="relative mb-3 pt-4 pb-1">
        <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
          <span>−200 °C</span>
          <span>1000 °C</span>
          <span>2500 °C</span>
          <span>4000 °C</span>
        </div>
        <div className="relative h-2 bg-slate-100 rounded-full overflow-visible border border-slate-200">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-sky-500 via-amber-500 to-rose-600 opacity-75"
            style={{ width: `${Math.max(2, tempPercent)}%` }}
          />
          <div
            className="absolute -top-1.5 w-0.5 h-5 bg-slate-900"
            style={{ left: `${tempPercent}%` }}
            title={`Current temperature: ${temperatureC} °C`}
          />
        </div>
      </div>

      {/* 4-substance strength bars */}
      <div className="space-y-2.5">
        {SUBSTANCE_ORDER.map((id) => {
          const spec = SUBSTANCES[id];
          const phase = getPhaseAtTemperature(id, temperatureC);
          const isSelected = id === activeSubstance;
          const mpPercent = ((spec.meltingPointC - TEMP_MIN_C) / (TEMP_MAX_C - TEMP_MIN_C)) * 100;
          const isOvercome = temperatureC >= spec.meltingPointC;

          const phaseText =
            id === 'co2'
              ? phase === 'solid'
                ? 'Solid'
                : 'Gas (Sublimed)'
              : phase === 'solid'
                ? 'Solid'
                : phase === 'liquid'
                  ? 'Molten'
                  : 'Gas';

          return (
            <div
              key={id}
              className={`rounded-lg border p-2.5 transition-colors ${
                isSelected
                  ? 'bg-slate-50 border-slate-400'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onSelectSubstance(id)}
                  className="font-semibold text-slate-900 hover:text-sky-700 text-left cursor-pointer whitespace-nowrap"
                >
                  {spec.name} <span className="font-mono text-slate-500">({spec.formula})</span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-medium ${
                      isOvercome ? 'text-rose-700' : 'text-slate-600'
                    }`}
                  >
                    {phaseText}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSubstance(id);
                      onSetTemperature(Math.round(spec.meltingPointC));
                    }}
                    className="font-mono text-slate-700 hover:text-sky-700 underline decoration-dotted cursor-pointer tabular-nums"
                    title={`Jump to ${spec.name} transition point`}
                  >
                    {spec.sublimesAtOneAtm ? 'Subl.' : 'm.p.'} {spec.meltingPointC} °C
                  </button>
                </div>
              </div>

              {/* Relative bond strength visual bar */}
              <div className="mt-1.5 flex items-center gap-2">
                <div className="relative flex-1 h-2.5 bg-slate-100 rounded overflow-hidden">
                  <div
                    className="h-full rounded transition-all duration-200"
                    style={{
                      width: `${spec.bonding.relativeStrengthPercent}%`,
                      backgroundColor: spec.bonding.primaryBondColor,
                      opacity: isOvercome ? 0.35 : 0.92,
                    }}
                  />
                  {/* Threshold tick on thermal scale */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-900/40"
                    style={{ left: `${mpPercent}%` }}
                  />
                </div>
                <span className="w-20 text-right text-[11px] font-medium text-slate-600 shrink-0">
                  {spec.bonding.strengthCategory}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 gap-2">
                <span className="truncate">{spec.bonding.primaryBondName}</span>
                <span className="font-mono shrink-0 tabular-nums">
                  {spec.bonding.typicalEnergyLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
