import { useEffect, useRef } from 'react';
import { SUBSTANCES, SUBSTANCE_ORDER, SubstanceId, TEMPERATURE_PRESETS, TEMP_MAX_C, TEMP_MIN_C } from '../sim/chemistryData';
import { getThermalMetrics } from '../sim/chemistryLogic';

interface CompareAllViewProps {
  temperatureC: number;
  onChangeTemperature: (tempC: number) => void;
  onSelectFor3D: (id: SubstanceId) => void;
}

interface MiniCellCanvasProps {
  substanceId: SubstanceId;
  temperatureC: number;
}

function MiniSubstanceCanvas({ substanceId, temperatureC }: MiniCellCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tempRef = useRef(temperatureC);
  tempRef.current = temperatureC;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 320;
    const height = 190;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Build deterministic 2D grid particles representing each structure
    interface P2D {
      bx: number;
      by: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      kind: string;
      mol?: number;
      angle?: number;
      vAngle?: number;
    }

    const particles: P2D[] = [];
    const bonds: Array<{ a: number; b: number; kind: string }> = [];

    const seeded = (n: number) => {
      const v = Math.sin(n * 91.7 + 17.3) * 43758.5453;
      return v - Math.floor(v);
    };

    if (substanceId === 'co2') {
      // 6 discrete O=C=O molecules
      const cols = 3;
      const rows = 2;
      let mol = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = 75 + c * 85;
          const cy = 58 + r * 72;
          const idx = particles.length;
          particles.push({
            bx: cx,
            by: cy,
            x: cx,
            y: cy,
            vx: (seeded(mol * 3 + 1) - 0.5) * 140,
            vy: (seeded(mol * 3 + 2) - 0.5) * 140,
            r: 7,
            color: '#334155',
            kind: 'c',
            mol,
            angle: (mol % 2 === 0 ? 0.35 : -0.4),
            vAngle: (seeded(mol * 7) - 0.5) * 3.5,
          });
          // Store only center in particles for molecules; draw O=C=O around center!
          if (c + 1 < cols) bonds.push({ a: idx, b: idx + 1, kind: 'vdw' });
          if (r + 1 < rows) bonds.push({ a: idx, b: idx + cols, kind: 'vdw' });
          mol++;
        }
      }
    } else if (substanceId === 'nacl') {
      const cols = 5;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = 68 + c * 46;
          const y = 50 + r * 45;
          const isNa = (r + c) % 2 === 0;
          const idx = particles.length;
          particles.push({
            bx: x,
            by: y,
            x,
            y,
            vx: (seeded(idx * 5 + 1) - 0.5) * 90,
            vy: (seeded(idx * 5 + 2) - 0.5) * 90,
            r: isNa ? 7.5 : 11.5,
            color: isNa ? '#D97706' : '#059669',
            kind: isNa ? 'na' : 'cl',
          });
          if (c + 1 < cols) bonds.push({ a: idx, b: idx + 1, kind: 'ionic' });
          if (r + 1 < rows) bonds.push({ a: idx, b: idx + cols, kind: 'ionic' });
        }
      }
    } else if (substanceId === 'fe') {
      const cols = 5;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        const shift = r % 2 === 1 ? 14 : 0;
        for (let c = 0; c < cols; c++) {
          const x = 64 + c * 46 + shift;
          const y = 52 + r * 44;
          const idx = particles.length;
          particles.push({
            bx: x,
            by: y,
            x,
            y,
            vx: (seeded(idx * 9 + 1) - 0.5) * 85,
            vy: (seeded(idx * 9 + 2) - 0.5) * 85,
            r: 10.5,
            color: '#64748B',
            kind: 'fe',
          });
          if (c + 1 < cols) bonds.push({ a: idx, b: idx + 1, kind: 'metallic' });
          if (r + 1 < rows) bonds.push({ a: idx, b: idx + cols, kind: 'metallic' });
        }
      }
    } else {
      // Diamond tetrahedral network projection (3 rows of interconnected zigzag hexagonal rings)
      const cols = 6;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = 52 + c * 43;
          const y = 46 + r * 46 + ((c + r) % 2 === 0 ? -7 : 7);
          const idx = particles.length;
          particles.push({
            bx: x,
            by: y,
            x,
            y,
            vx: (seeded(idx * 13 + 1) - 0.5) * 70,
            vy: (seeded(idx * 13 + 2) - 0.5) * 70,
            r: 7.5,
            color: '#1E293B',
            kind: 'diamond',
          });
          if (c + 1 < cols) bonds.push({ a: idx, b: idx + 1, kind: 'covalent' });
          if (r + 1 < rows && (c + r) % 2 === 1) bonds.push({ a: idx, b: idx + cols, kind: 'covalent' });
        }
      }
    }

    // Delocalized electrons for Iron
    const electrons =
      substanceId === 'fe'
        ? Array.from({ length: 24 }, (_, i) => ({
            x: 40 + seeded(i * 3) * 240,
            y: 30 + seeded(i * 3 + 1) * 130,
            vx: (seeded(i * 7 + 1) - 0.5) * 150,
            vy: (seeded(i * 7 + 2) - 0.5) * 150,
          }))
        : [];

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    function draw(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const metrics = getThermalMetrics(substanceId, tempRef.current);

      ctx!.clearRect(0, 0, width, height);
      ctx!.fillStyle = '#F8FAFC';
      ctx!.fillRect(0, 0, width, height);

      // Update positions based on phase
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const vib = metrics.vibrationAmplitude * (metrics.phase === 'solid' ? 4.2 : 2.2);
        const vxVib = Math.sin(elapsed * (12 + metrics.vibrationAmplitude * 20) + i * 1.9) * vib;
        const vyVib = Math.cos(elapsed * (13 + metrics.vibrationAmplitude * 18) + i * 2.3) * vib;

        if (metrics.phase === 'solid') {
          p.x += (p.bx + vxVib - p.x) * Math.min(1, dt * 10);
          p.y += (p.by + vyVib - p.y) * Math.min(1, dt * 10);
          if (p.angle !== undefined) {
            p.angle += ((p.mol! % 2 === 0 ? 0.35 : -0.4) - p.angle) * Math.min(1, dt * 10);
          }
        } else {
          const speedScale = metrics.phase === 'gas' ? 1.1 : 0.48;
          p.x += p.vx * dt * speedScale;
          p.y += p.vy * dt * speedScale;
          if (p.angle !== undefined && p.vAngle !== undefined) {
            p.angle += p.vAngle * dt;
          }
          const minY = metrics.phase === 'liquid' ? 56 : 22;
          if (p.x < 24) {
            p.x = 24;
            p.vx = Math.abs(p.vx);
          } else if (p.x > width - 24) {
            p.x = width - 24;
            p.vx = -Math.abs(p.vx);
          }
          if (p.y < minY) {
            p.y = minY;
            p.vy = Math.abs(p.vy);
          } else if (p.y > height - 22) {
            p.y = height - 22;
            p.vy = -Math.abs(p.vy);
          }
        }
      }

      // Draw bonds
      const integrity = metrics.latticeBondIntegrity;
      for (const b of bonds) {
        if (integrity <= 0.03) continue;
        const a = particles[b.a];
        const c = particles[b.b];
        const dist = Math.hypot(a.x - c.x, a.y - c.y);
        if (dist > 95) continue;

        ctx!.save();
        if (b.kind === 'vdw') {
          ctx!.setLineDash([4, 4]);
          ctx!.strokeStyle = `rgba(14, 165, 233, ${0.75 * integrity})`;
          ctx!.lineWidth = 1.5;
        } else if (b.kind === 'covalent') {
          ctx!.strokeStyle = `rgba(79, 70, 229, ${0.9 * integrity})`;
          ctx!.lineWidth = 3.5;
        } else if (b.kind === 'ionic') {
          ctx!.strokeStyle = `rgba(16, 185, 129, ${0.75 * integrity})`;
          ctx!.lineWidth = 2.2;
        } else {
          ctx!.strokeStyle = `rgba(217, 119, 6, ${0.48 * integrity})`;
          ctx!.lineWidth = 2;
        }
        ctx!.beginPath();
        ctx!.moveTo(a.x, a.y);
        ctx!.lineTo(c.x, c.y);
        ctx!.stroke();
        ctx!.restore();
      }

      // Draw particles
      for (const p of particles) {
        if (substanceId === 'co2') {
          const ang = p.angle ?? 0;
          const dx = Math.cos(ang) * 14;
          const dy = Math.sin(ang) * 14;
          // Strong C=O double covalent bonds ALWAYS intact!
          ctx!.strokeStyle = '#334155';
          ctx!.lineWidth = 3;
          ctx!.beginPath();
          ctx!.moveTo(p.x - dx, p.y - dy);
          ctx!.lineTo(p.x + dx, p.y + dy);
          ctx!.stroke();

          // Left Oxygen
          ctx!.fillStyle = '#DC2626';
          ctx!.beginPath();
          ctx!.arc(p.x - dx, p.y - dy, 5.5, 0, Math.PI * 2);
          ctx!.fill();
          // Right Oxygen
          ctx!.beginPath();
          ctx!.arc(p.x + dx, p.y + dy, 5.5, 0, Math.PI * 2);
          ctx!.fill();
          // Central Carbon
          ctx!.fillStyle = '#334155';
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
          ctx!.fill();
        } else {
          ctx!.fillStyle = p.color;
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx!.lineWidth = 1.2;
          ctx!.stroke();
        }
      }

      // Draw delocalized electrons for Iron
      if (substanceId === 'fe') {
        const speed = 1 + metrics.vibrationAmplitude * 0.9;
        ctx!.fillStyle = '#E11D48';
        for (const e of electrons) {
          e.x += e.vx * dt * speed;
          e.y += e.vy * dt * speed;
          if (e.x < 16 || e.x > width - 16) e.vx *= -1;
          if (e.y < 16 || e.y > height - 16) e.vy *= -1;
          ctx!.beginPath();
          ctx!.arc(e.x, e.y, 2.4, 0, Math.PI * 2);
          ctx!.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [substanceId]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[190px] rounded-lg border border-slate-200 bg-slate-50 block"
    />
  );
}

export function CompareAllView({
  temperatureC,
  onChangeTemperature,
  onSelectFor3D,
}: CompareAllViewProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Synchronized Master Temperature Control */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Synchronized 4-Structure Thermal Comparison
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Sweep temperature across all four HKDSE substances simultaneously to compare how bond strength controls phase changes.
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Master Chamber Temperature</div>
            <div className="text-2xl font-mono font-semibold text-slate-900 tabular-nums">
              {temperatureC} °C
            </div>
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="master-temp-slider" className="sr-only">
            Master chamber temperature in degrees Celsius
          </label>
          <input
            id="master-temp-slider"
            type="range"
            min={TEMP_MIN_C}
            max={TEMP_MAX_C}
            step={5}
            value={temperatureC}
            onChange={(e) => onChangeTemperature(Number(e.target.value))}
            className="temp-slider w-full bg-gradient-to-r from-sky-200 via-amber-200 to-rose-300"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {TEMPERATURE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeTemperature(preset.tempC)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  Math.abs(temperatureC - preset.tempC) < 15
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
                title={preset.hint}
              >
                {preset.label} ({preset.tempC} °C)
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4 Synchronized Particle Viewports */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {SUBSTANCE_ORDER.map((id) => {
          const spec = SUBSTANCES[id];
          const metrics = getThermalMetrics(id, temperatureC);
          const phaseClass =
            metrics.phase === 'solid'
              ? 'bg-sky-50 text-sky-900 border-sky-200'
              : metrics.phase === 'liquid'
                ? 'bg-amber-50 text-amber-900 border-amber-200'
                : 'bg-rose-50 text-rose-900 border-rose-200';

          return (
            <article
              key={id}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2.5 min-h-[46px]">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 truncate">{spec.structureType}</div>
                    <h2 className="text-sm font-semibold text-slate-900 truncate">
                      {spec.name}{' '}
                      <span className="font-mono text-xs text-slate-500 font-normal">
                        ({spec.id === 'diamond' ? 'C' : spec.formula})
                      </span>
                    </h2>
                  </div>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border shrink-0 ${phaseClass}`}>
                    {metrics.phaseLabel}
                  </span>
                </div>

                <MiniSubstanceCanvas substanceId={id} temperatureC={temperatureC} />

                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between font-mono text-slate-700 tabular-nums">
                    <span>{spec.sublimesAtOneAtm ? 'Sublimation pt:' : 'Melting pt:'}</span>
                    <span className="font-semibold">{spec.meltingPointC} °C</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Bond strength:</span>
                    <span className="font-semibold text-slate-900">{spec.bonding.strengthCategory}</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed pt-1 border-t border-slate-100">
                    {metrics.bondStatusLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectFor3D(id)}
                className="mt-4 w-full py-2 px-3 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Inspect {spec.formula} in 3D
              </button>
            </article>
          );
        })}
      </section>

      {/* HKDSE Table 9.2 Comparison Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            HKDSE Summary: Structure, Bonding &amp; Properties (Table 9.2)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4">Property</th>
                <th className="py-3 px-4">Carbon dioxide (CO₂)</th>
                <th className="py-3 px-4">Sodium chloride (NaCl)</th>
                <th className="py-3 px-4">Iron (Fe)</th>
                <th className="py-3 px-4">Diamond (C)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
              <tr>
                <td className="py-3 px-4 font-semibold text-slate-900">Type of structure</td>
                <td className="py-3 px-4">Simple molecular structure</td>
                <td className="py-3 px-4">Giant ionic structure</td>
                <td className="py-3 px-4">Giant metallic structure</td>
                <td className="py-3 px-4">Giant covalent structure</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-slate-900">Constituent particles</td>
                <td className="py-3 px-4">Discrete CO₂ molecules</td>
                <td className="py-3 px-4">Na⁺ cations and Cl⁻ anions</td>
                <td className="py-3 px-4">Feⁿ⁺ metal ions &amp; sea of delocalized e⁻</td>
                <td className="py-3 px-4">Carbon atoms (C)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-slate-900">Forces overcome on melting / boiling</td>
                <td className="py-3 px-4">Weak van der Waals’ forces between molecules (C=O bonds stay intact)</td>
                <td className="py-3 px-4">Strong ionic bonds throughout 3D lattice</td>
                <td className="py-3 px-4">Strong non-directional metallic bonds</td>
                <td className="py-3 px-4">Countless strong covalent bonds in 3D network</td>
              </tr>
              <tr className="font-mono tabular-nums">
                <td className="py-3 px-4 font-sans font-semibold text-slate-900">Melting / Sublimation point</td>
                <td className="py-3 px-4">−78.5 °C (sublimes)</td>
                <td className="py-3 px-4">800.7 °C (b.p. 1465 °C)</td>
                <td className="py-3 px-4">1538 °C (b.p. 2862 °C)</td>
                <td className="py-3 px-4">3550 °C</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-slate-900">Electrical conductivity</td>
                <td className="py-3 px-4">Non-conductor in all states</td>
                <td className="py-3 px-4">Non-conductor when solid; conducts when molten</td>
                <td className="py-3 px-4">Good conductor in solid &amp; molten states</td>
                <td className="py-3 px-4">Non-conductor (no delocalized e⁻)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
