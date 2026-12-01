import { SUBSTANCES, SubstanceId, PhaseState, TEMP_MIN_C, TEMP_MAX_C } from './chemistryData';

export interface ThermalMetrics {
  substanceId: SubstanceId;
  temperatureC: number;
  phase: PhaseState;
  phaseLabel: string;
  vibrationAmplitude: number; // 0.02 to 1.0
  latticeBondIntegrity: number; // 0 (broken/overcome) to 1 (fully intact)
  intramolecularBondIntegrity: number; // Always 1 for CO2 C=O covalent bonds
  isTransitionZone: boolean;
  electricalConductivityNow: boolean;
  conductivityStatusLabel: string;
  bondStatusLabel: string;
  particleMotionLabel: string;
  thermalExplanation: string;
}

export interface LatticeParticle {
  id: number;
  kind: 'na' | 'cl' | 'c_co2' | 'o_co2' | 'fe' | 'c_diamond';
  position: [number, number, number];
  radius: number;
  moleculeId?: number; // Groups atoms belonging to the same discrete CO2 molecule
}

export interface LatticeBond {
  fromIndex: number;
  toIndex: number;
  kind: 'ionic' | 'covalent_network' | 'covalent_molecular' | 'vdw' | 'metallic';
}

export interface LatticeTemplate {
  particles: LatticeParticle[];
  bonds: LatticeBond[];
}

export function clampTemperature(tempC: number): number {
  if (!Number.isFinite(tempC)) return 25;
  return Math.max(TEMP_MIN_C, Math.min(TEMP_MAX_C, tempC));
}

export function getPhaseAtTemperature(substanceId: SubstanceId, tempC: number): PhaseState {
  const spec = SUBSTANCES[substanceId];
  const t = clampTemperature(tempC);

  if (spec.sublimesAtOneAtm) {
    return t < spec.meltingPointC ? 'solid' : 'gas';
  }
  if (t < spec.meltingPointC) return 'solid';
  if (t < spec.boilingPointC) return 'liquid';
  return 'gas';
}

export function getThermalMetrics(substanceId: SubstanceId, tempC: number): ThermalMetrics {
  const spec = SUBSTANCES[substanceId];
  const t = clampTemperature(tempC);
  const phase = getPhaseAtTemperature(substanceId, t);

  // Compute vibrational amplitude smoothly relative to melting point & absolute temperature
  const kelvin = t + 273.15;
  const mpKelvin = spec.meltingPointC + 273.15;
  const normalizedTempRatio = Math.min(1.6, Math.max(0.05, kelvin / Math.max(100, mpKelvin)));
  const vibrationAmplitude =
    phase === 'solid'
      ? Math.min(0.45, 0.04 + normalizedTempRatio * 0.28)
      : phase === 'liquid'
        ? 0.65
        : 1.0;

  // Compute how intact the lattice-holding forces/bonds are
  let latticeBondIntegrity = 1;
  const transitionWindow = spec.sublimesAtOneAtm ? 18 : Math.max(40, spec.meltingPointC * 0.08);
  const isTransitionZone =
    Math.abs(t - spec.meltingPointC) <= transitionWindow ||
    (!spec.sublimesAtOneAtm && Math.abs(t - spec.boilingPointC) <= transitionWindow);

  if (spec.sublimesAtOneAtm) {
    if (t < spec.meltingPointC - transitionWindow) {
      latticeBondIntegrity = 1;
    } else if (t < spec.meltingPointC) {
      const frac = (t - (spec.meltingPointC - transitionWindow)) / transitionWindow;
      latticeBondIntegrity = Math.max(0.55, 1 - frac * 0.45);
    } else {
      latticeBondIntegrity = 0;
    }
  } else {
    if (t < spec.meltingPointC) {
      const preMeltStart = spec.meltingPointC - transitionWindow * 1.5;
      if (t > preMeltStart) {
        const frac = (t - preMeltStart) / (transitionWindow * 1.5);
        latticeBondIntegrity = Math.max(0.68, 1 - frac * 0.32);
      } else {
        latticeBondIntegrity = 1;
      }
    } else if (t < spec.boilingPointC) {
      // Liquid state: bonds are partially broken / continuously breaking and reforming
      const boilProgress = (t - spec.meltingPointC) / Math.max(1, spec.boilingPointC - spec.meltingPointC);
      latticeBondIntegrity = Math.max(0.15, 0.42 - boilProgress * 0.27);
    } else {
      latticeBondIntegrity = 0;
    }
  }

  // Phase label
  let phaseLabel = 'Solid';
  if (substanceId === 'co2') {
    phaseLabel = phase === 'solid' ? 'Solid (Dry ice)' : 'Gas (Sublimed)';
  } else if (phase === 'liquid') {
    phaseLabel = substanceId === 'diamond' ? 'Molten Network' : 'Liquid (Molten)';
  } else if (phase === 'gas') {
    phaseLabel = 'Gas (Vaporized)';
  }

  // Conductivity at current temperature
  const electricalConductivityNow =
    phase === 'solid' ? spec.conductivitySolid : phase === 'liquid' ? spec.conductivityMolten : substanceId === 'fe';

  let conductivityStatusLabel = 'Non-conductor';
  if (substanceId === 'fe') {
    conductivityStatusLabel =
      phase === 'gas' ? 'Vapour (dispersed atoms)' : 'Good conductor (delocalized e⁻)';
  } else if (substanceId === 'nacl') {
    conductivityStatusLabel =
      phase === 'solid'
        ? 'Non-conductor (ions fixed)'
        : phase === 'liquid'
          ? 'Conductor (mobile Na⁺ & Cl⁻ ions)'
          : 'Gaseous ion pairs';
  } else {
    conductivityStatusLabel = 'Non-conductor (no mobile charges)';
  }

  // Bond status label & explanation
  let bondStatusLabel = '';
  let particleMotionLabel = '';
  let thermalExplanation = '';

  if (substanceId === 'co2') {
    if (phase === 'solid') {
      bondStatusLabel = 'Weak van der Waals’ forces holding lattice · C=O covalent bonds intact';
      particleMotionLabel = 'CO₂ molecules vibrate gently in regular lattice positions';
      thermalExplanation =
        t < -95
          ? 'Below −78.5 °C, thermal energy is too low to overcome the weak van der Waals’ forces between CO₂ molecules, so dry ice remains a molecular crystal.'
          : 'Approaching −78.5 °C: molecules vibrate strongly and are about to overcome the weak intermolecular forces.';
    } else {
      bondStatusLabel = 'van der Waals’ forces overcome · C=O covalent bonds remain 100% intact';
      particleMotionLabel = 'Discrete O=C=O molecules move rapidly and far apart';
      thermalExplanation =
        'Above −78.5 °C, dry ice has sublimed directly to gas. Only the weak van der Waals’ forces between CO₂ molecules broke—strong C=O covalent bonds inside each molecule remain completely intact.';
    }
  } else if (substanceId === 'nacl') {
    if (phase === 'solid') {
      bondStatusLabel = 'Strong ionic bonds intact throughout 3D cubic lattice';
      particleMotionLabel = 'Na⁺ and Cl⁻ ions vibrate in fixed positions (cannot conduct electricity)';
      thermalExplanation =
        t > 650
          ? 'Approaching 800.7 °C: strong lattice vibrations strain the ionic bonds between Na⁺ and Cl⁻ ions.'
          : 'Strong electrostatic attraction between oppositely charged Na⁺ and Cl⁻ ions locks ions in a rigid 3D lattice.';
    } else if (phase === 'liquid') {
      bondStatusLabel = 'Ionic lattice broken · Ions slide past one another';
      particleMotionLabel = 'Mobile Na⁺ and Cl⁻ ions move freely (conducts electricity)';
      thermalExplanation =
        'Between 800.7 °C and 1465 °C, sufficient energy has broken the rigid ionic lattice. Na⁺ and Cl⁻ ions are now mobile and can conduct electricity.';
    } else {
      bondStatusLabel = 'Strong ionic bonds completely overcome';
      particleMotionLabel = 'Vaporized ions / ion pairs dispersed rapidly in gas phase';
      thermalExplanation =
        'Above 1465 °C, extreme thermal energy overcomes the strong electrostatic attractions between ions, vaporizing sodium chloride.';
    }
  } else if (substanceId === 'fe') {
    if (phase === 'solid') {
      bondStatusLabel = 'Strong metallic bonds between Feⁿ⁺ ions and sea of delocalized e⁻';
      particleMotionLabel = 'Feⁿ⁺ ions vibrate in regular layers; delocalized e⁻ move freely';
      thermalExplanation =
        t > 1300
          ? 'Approaching 1538 °C: Feⁿ⁺ ions vibrate vigorously against the strong metallic bonding.'
          : 'Strong non-directional metallic bonds between Feⁿ⁺ ions and the sea of delocalized electrons keep iron solid far above NaCl’s melting point.';
    } else if (phase === 'liquid') {
      bondStatusLabel = 'Regular lattice disrupted · Metallic attraction weakens';
      particleMotionLabel = 'Feⁿ⁺ ions slide past each other surrounded by mobile e⁻';
      thermalExplanation =
        'Between 1538 °C and 2862 °C, thermal energy disrupts the regular layers of Feⁿ⁺ ions so iron flows as a molten metal while still conducting electricity.';
    } else {
      bondStatusLabel = 'Metallic bonds completely overcome';
      particleMotionLabel = 'Iron atoms dispersed rapidly in vapour state';
      thermalExplanation =
        'Above 2862 °C, metallic bonds are completely overcome and iron vaporizes into individual gas-phase atoms.';
    }
  } else {
    if (phase === 'solid') {
      bondStatusLabel = '3D network of strong C–C covalent bonds intact';
      particleMotionLabel = 'Carbon atoms locked tightly in tetrahedral network (minimal vibration)';
      thermalExplanation =
        t > 3100
          ? 'Approaching 3550 °C: extreme thermal vibrations begin straining the rigid tetrahedral covalent network.'
          : t > 1538
            ? `At ${Math.round(t)} °C, even molten iron cannot melt diamond—every carbon atom is anchored by four strong covalent bonds in a continuous 3D network.`
            : 'Every carbon atom is covalently bonded to four neighbours. Breaking this giant network requires vastly more energy than molecular or most ionic/metallic lattices.';
    } else {
      bondStatusLabel = 'Giant covalent C–C network breaking down';
      particleMotionLabel = 'Covalent network fractures as carbon atoms break free';
      thermalExplanation =
        'Above 3550 °C, tremendous thermal energy finally breaks the extensive strong covalent bonds throughout the giant network.';
    }
  }

  return {
    substanceId,
    temperatureC: t,
    phase,
    phaseLabel,
    vibrationAmplitude,
    latticeBondIntegrity,
    intramolecularBondIntegrity: 1,
    isTransitionZone,
    electricalConductivityNow,
    conductivityStatusLabel,
    bondStatusLabel,
    particleMotionLabel,
    thermalExplanation,
  };
}

/**
 * Generates deterministic 3D lattice coordinates and bonds matching the HKDSE textbook figures.
 */
export function get3DLatticeTemplate(substanceId: SubstanceId): LatticeTemplate {
  const particles: LatticeParticle[] = [];
  const bonds: LatticeBond[] = [];

  if (substanceId === 'nacl') {
    // 3x3x3 NaCl cubic lattice (Figure 9.7): 6:6 coordination
    const spacing = 1.15;
    const indexGrid: number[][][] = [];
    let id = 0;

    for (let ix = 0; ix < 3; ix++) {
      indexGrid[ix] = [];
      for (let iy = 0; iy < 3; iy++) {
        indexGrid[ix][iy] = [];
        for (let iz = 0; iz < 3; iz++) {
          const isNa = (ix + iy + iz) % 2 === 0;
          particles.push({
            id,
            kind: isNa ? 'na' : 'cl',
            position: [(ix - 1) * spacing, (iy - 1) * spacing, (iz - 1) * spacing],
            radius: isNa ? 0.22 : 0.34, // Smaller Na+, larger Cl-
          });
          indexGrid[ix][iy][iz] = id;
          id++;
        }
      }
    }

    for (let ix = 0; ix < 3; ix++) {
      for (let iy = 0; iy < 3; iy++) {
        for (let iz = 0; iz < 3; iz++) {
          const cur = indexGrid[ix][iy][iz];
          if (ix + 1 < 3) bonds.push({ fromIndex: cur, toIndex: indexGrid[ix + 1][iy][iz], kind: 'ionic' });
          if (iy + 1 < 3) bonds.push({ fromIndex: cur, toIndex: indexGrid[ix][iy + 1][iz], kind: 'ionic' });
          if (iz + 1 < 3) bonds.push({ fromIndex: cur, toIndex: indexGrid[ix][iy][iz + 1], kind: 'ionic' });
        }
      }
    }
    return { particles, bonds };
  }

  if (substanceId === 'co2') {
    // 2x2x2 dry ice molecular crystal (Figure 9.11): 8 discrete linear O=C=O molecules
    const spacing = 1.65;
    const bondLen = 0.44;
    // Different crystal orientations along body diagonals as in dry ice FCC crystal
    const orientations: Array<[number, number, number]> = [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
      [1, -1, -1],
      [1, 1, 1],
      [-1, -1, 1],
      [-1, 1, -1],
    ];

    let molId = 0;
    const centerIndices: number[] = [];

    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          const cx = (ix - 0.5) * spacing;
          const cy = (iy - 0.5) * spacing;
          const cz = (iz - 0.5) * spacing;

          const dirRaw = orientations[molId];
          const len = Math.hypot(dirRaw[0], dirRaw[1], dirRaw[2]);
          const dx = (dirRaw[0] / len) * bondLen;
          const dy = (dirRaw[1] / len) * bondLen;
          const dz = (dirRaw[2] / len) * bondLen;

          const cIdx = particles.length;
          particles.push({
            id: cIdx,
            kind: 'c_co2',
            position: [cx, cy, cz],
            radius: 0.21,
            moleculeId: molId,
          });
          centerIndices.push(cIdx);

          const o1Idx = particles.length;
          particles.push({
            id: o1Idx,
            kind: 'o_co2',
            position: [cx - dx, cy - dy, cz - dz],
            radius: 0.18,
            moleculeId: molId,
          });

          const o2Idx = particles.length;
          particles.push({
            id: o2Idx,
            kind: 'o_co2',
            position: [cx + dx, cy + dy, cz + dz],
            radius: 0.18,
            moleculeId: molId,
          });

          // Strong intramolecular C=O covalent bonds
          bonds.push({ fromIndex: cIdx, toIndex: o1Idx, kind: 'covalent_molecular' });
          bonds.push({ fromIndex: cIdx, toIndex: o2Idx, kind: 'covalent_molecular' });

          molId++;
        }
      }
    }

    // Weak van der Waals' forces between neighbouring molecules (cubic/nearest neighbors)
    for (let i = 0; i < centerIndices.length; i++) {
      for (let j = i + 1; j < centerIndices.length; j++) {
        const a = particles[centerIndices[i]].position;
        const b = particles[centerIndices[j]].position;
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (dist < spacing * 1.15) {
          bonds.push({ fromIndex: centerIndices[i], toIndex: centerIndices[j], kind: 'vdw' });
        }
      }
    }
    return { particles, bonds };
  }

  if (substanceId === 'fe') {
    // Closely packed 3x3x3 metallic lattice of Fe ions (layers with slight staggered offset)
    const spacingX = 1.05;
    const spacingY = 0.92;
    const spacingZ = 1.05;
    const indexGrid: number[][][] = [];
    let id = 0;

    for (let iy = 0; iy < 3; iy++) {
      indexGrid[iy] = [];
      const layerOffset = iy % 2 === 1 ? spacingX * 0.28 : 0;
      for (let ix = 0; ix < 3; ix++) {
        indexGrid[iy][ix] = [];
        for (let iz = 0; iz < 3; iz++) {
          particles.push({
            id,
            kind: 'fe',
            position: [
              (ix - 1) * spacingX + layerOffset - 0.1,
              (iy - 1) * spacingY,
              (iz - 1) * spacingZ + (iy % 2 === 1 ? 0.15 : -0.05),
            ],
            radius: 0.31,
          });
          indexGrid[iy][ix][iz] = id;
          id++;
        }
      }
    }

    // Metallic attraction links between nearest neighbors
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i].position;
        const b = particles[j].position;
        const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (d < 1.28) {
          bonds.push({ fromIndex: i, toIndex: j, kind: 'metallic' });
        }
      }
    }
    return { particles, bonds };
  }

  // Diamond: Tetrahedral giant covalent network (built from diamond cubic unit cell points in [0..1.5]^3)
  // Using integer diamond cubic lattice basis within [0, 4] cube (only valid diamond sites where x,y,z follow diamond sublattice)
  const rawSites: Array<[number, number, number]> = [];
  const fccOffsets: Array<[number, number, number]> = [
    [0, 0, 0],
    [0, 2, 2],
    [2, 0, 2],
    [2, 2, 0],
  ];
  const cellShifts: Array<[number, number, number]> = [
    [0, 0, 0],
    [4, 0, 0],
    [0, 4, 0],
    [0, 0, 4],
  ];

  const siteSet = new Set<string>();
  const addSite = (x: number, y: number, z: number) => {
    // Keep a compact, clean tetrahedral crystal cluster centered in view
    if (x < 0 || x > 5 || y < 0 || y > 5 || z < 0 || z > 5) return;
    const key = `${x},${y},${z}`;
    if (!siteSet.has(key)) {
      siteSet.add(key);
      rawSites.push([x, y, z]);
    }
  };

  for (const [cx, cy, cz] of cellShifts) {
    for (const [ox, oy, oz] of fccOffsets) {
      addSite(cx + ox, cy + oy, cz + oz);
      addSite(cx + ox + 1, cy + oy + 1, cz + oz + 1);
    }
  }

  // Filter out completely isolated boundary atoms so every displayed C atom is bonded cleanly
  const adj: number[][] = rawSites.map(() => []);
  const bondDistSq = 3; // (1,1,1) vector squared = 3
  for (let i = 0; i < rawSites.length; i++) {
    for (let j = i + 1; j < rawSites.length; j++) {
      const dx = rawSites[i][0] - rawSites[j][0];
      const dy = rawSites[i][1] - rawSites[j][1];
      const dz = rawSites[i][2] - rawSites[j][2];
      if (dx * dx + dy * dy + dz * dz === bondDistSq) {
        adj[i].push(j);
        adj[j].push(i);
      }
    }
  }

  // Keep connected core atoms (degree >= 1) and compute centroid to center at origin
  const keptIndices = rawSites
    .map((_, idx) => idx)
    .filter((idx) => adj[idx].length >= 1);

  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (const idx of keptIndices) {
    sumX += rawSites[idx][0];
    sumY += rawSites[idx][1];
    sumZ += rawSites[idx][2];
  }
  const count = Math.max(1, keptIndices.length);
  const scale = 0.56;
  const cx = sumX / count;
  const cy = sumY / count;
  const cz = sumZ / count;

  const remap = new Map<number, number>();
  keptIndices.forEach((origIdx, newIdx) => {
    remap.set(origIdx, newIdx);
    const [x, y, z] = rawSites[origIdx];
    particles.push({
      id: newIdx,
      kind: 'c_diamond',
      position: [(x - cx) * scale, (y - cy) * scale, (z - cz) * scale],
      radius: 0.21,
    });
  });

  for (const origI of keptIndices) {
    for (const origJ of adj[origI]) {
      if (origI < origJ && remap.has(origJ)) {
        bonds.push({
          fromIndex: remap.get(origI)!,
          toIndex: remap.get(origJ)!,
          kind: 'covalent_network',
        });
      }
    }
  }

  return { particles, bonds };
}
