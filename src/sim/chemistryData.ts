export type SubstanceId = 'co2' | 'nacl' | 'fe' | 'diamond';

export type PhaseState = 'solid' | 'liquid' | 'gas';

export interface ParticleLegendItem {
  label: string;
  symbol: string;
  color: string;
  description: string;
}

export interface BondVisualInfo {
  primaryBondName: string;
  primaryBondColor: string;
  secondaryForceName?: string;
  secondaryForceColor?: string;
  intramolecularNote?: string;
  strengthCategory: 'Very Weak' | 'Strong' | 'Very Strong';
  relativeStrengthPercent: number; // 0-100 visual bar representing energy needed to overcome lattice/intermolecular forces
  typicalEnergyLabel: string;
}

export interface SubstanceSpec {
  id: SubstanceId;
  name: string;
  formula: string;
  commonFormName?: string;
  structureType:
    | 'Simple molecular structure'
    | 'Giant ionic structure'
    | 'Giant metallic structure'
    | 'Giant covalent structure';
  constituentParticles: string;
  arrangementSummary: string;
  sublimesAtOneAtm: boolean;
  meltingPointC: number; // For CO2 at 1 atm, sublimation point (-78.5°C)
  boilingPointC: number; // For CO2, same as sublimation point (-78.5°C)
  roomTempState: string;
  hardness: string;
  conductivitySolid: boolean;
  conductivityMolten: boolean;
  conductivityNote: string;
  whyMeltingPointExplanation: string;
  misconceptionAlert: string;
  accentHex: string;
  legend: ParticleLegendItem[];
  bonding: BondVisualInfo;
}

export const TEMP_MIN_C = -200;
export const TEMP_MAX_C = 4000;

export const TEMPERATURE_PRESETS: Array<{ label: string; tempC: number; hint: string }> = [
  { label: 'Cryogenic', tempC: -150, hint: 'All 4 substances are solid' },
  { label: 'Room Temp', tempC: 25, hint: 'CO₂ is a gas; NaCl, Fe, Diamond are solid' },
  { label: 'Molten Salt', tempC: 950, hint: 'NaCl melts (800.7°C); Fe & Diamond stay solid' },
  { label: 'Molten Iron', tempC: 1800, hint: 'Fe melts (1538°C); NaCl boils; Diamond stays solid' },
  { label: 'Extreme Heat', tempC: 3700, hint: 'Diamond melts (3550°C); covalent network breaks' },
];

export const SUBSTANCES: Record<SubstanceId, SubstanceSpec> = {
  co2: {
    id: 'co2',
    name: 'Carbon dioxide',
    formula: 'CO₂',
    commonFormName: 'Dry ice (solid)',
    structureType: 'Simple molecular structure',
    constituentParticles: 'Discrete CO₂ molecules (O=C=O)',
    arrangementSummary:
      'In solid dry ice, discrete linear CO₂ molecules pack regularly and are held together only by weak intermolecular forces (van der Waals’ forces).',
    sublimesAtOneAtm: true,
    meltingPointC: -78.5,
    boilingPointC: -78.5,
    roomTempState: 'Gas (sublimes directly at −78.5 °C)',
    hardness: 'Soft / brittle solid when frozen',
    conductivitySolid: false,
    conductivityMolten: false,
    conductivityNote: 'Non-conductor in all states (no mobile ions or delocalized electrons).',
    whyMeltingPointExplanation:
      'Only a very small amount of energy is needed to overcome the weak van der Waals’ forces between discrete CO₂ molecules. Therefore, dry ice sublimes at just −78.5 °C.',
    misconceptionAlert:
      'HKDSE Key Point: The strong C=O covalent bonds inside each molecule do NOT break during sublimation or boiling—only weak intermolecular forces between molecules are overcome.',
    accentHex: '#0284C7',
    legend: [
      { label: 'Carbon atom', symbol: 'C', color: '#334155', description: 'Central atom covalently bonded to 2 O atoms' },
      { label: 'Oxygen atom', symbol: 'O', color: '#DC2626', description: 'Bonded via strong C=O covalent bonds' },
    ],
    bonding: {
      primaryBondName: 'Weak van der Waals’ forces (between molecules)',
      primaryBondColor: '#0EA5E9',
      secondaryForceName: 'Strong C=O covalent bonds (within molecule)',
      secondaryForceColor: '#334155',
      intramolecularNote: 'C=O bonds stay 100% intact even when CO₂ turns into gas.',
      strengthCategory: 'Very Weak',
      relativeStrengthPercent: 6,
      typicalEnergyLabel: '~1–10 kJ mol⁻¹ (intermolecular)',
    },
  },
  nacl: {
    id: 'nacl',
    name: 'Sodium chloride',
    formula: 'NaCl',
    structureType: 'Giant ionic structure',
    constituentParticles: 'Oppositely charged Na⁺ cations and Cl⁻ anions',
    arrangementSummary:
      'Na⁺ and Cl⁻ ions pack regularly in a continuous 3D cubic lattice; each ion is surrounded by 6 ions of the opposite charge.',
    sublimesAtOneAtm: false,
    meltingPointC: 800.7,
    boilingPointC: 1465,
    roomTempState: 'Crystalline solid',
    hardness: 'Hard but brittle',
    conductivitySolid: false,
    conductivityMolten: true,
    conductivityNote:
      'Non-conductor when solid (ions held in fixed positions); conducts electricity when molten (ions become mobile).',
    whyMeltingPointExplanation:
      'A lot of energy is required to break the strong ionic bonds (electrostatic attraction between oppositely charged Na⁺ and Cl⁻ ions) throughout the giant lattice.',
    misconceptionAlert:
      'HKDSE Key Point: There are no discrete NaCl molecules. Melting breaks down the rigid lattice so Na⁺ and Cl⁻ ions become mobile and can conduct electricity.',
    accentHex: '#059669',
    legend: [
      { label: 'Sodium ion', symbol: 'Na⁺', color: '#D97706', description: 'Smaller positively charged cation' },
      { label: 'Chloride ion', symbol: 'Cl⁻', color: '#059669', description: 'Larger negatively charged anion' },
    ],
    bonding: {
      primaryBondName: 'Strong ionic bonds (throughout 3D lattice)',
      primaryBondColor: '#10B981',
      strengthCategory: 'Strong',
      relativeStrengthPercent: 52,
      typicalEnergyLabel: '788 kJ mol⁻¹ (lattice enthalpy)',
    },
  },
  fe: {
    id: 'fe',
    name: 'Iron',
    formula: 'Fe',
    structureType: 'Giant metallic structure',
    constituentParticles: 'Positively charged iron ions (Feⁿ⁺) & a ‘sea’ of delocalized electrons',
    arrangementSummary:
      'Metal ions pack closely together in regular layers surrounded by a freely moving ‘sea’ of negatively charged delocalized electrons.',
    sublimesAtOneAtm: false,
    meltingPointC: 1538,
    boilingPointC: 2862,
    roomTempState: 'Shiny metallic solid',
    hardness: 'Hard, malleable and ductile',
    conductivitySolid: true,
    conductivityMolten: true,
    conductivityNote:
      'Good conductor of electricity in both solid and molten states because delocalized electrons can move freely.',
    whyMeltingPointExplanation:
      'A large amount of energy is required to overcome the strong non-directional metallic bonds (electrostatic attraction between metal ions and delocalized electrons).',
    misconceptionAlert:
      'HKDSE Key Point: Metallic bonds are non-directional, so layers of metal ions can slide without breaking the metal when hammered, yet melting still requires breaking strong attractions.',
    accentHex: '#B45309',
    legend: [
      { label: 'Iron ion', symbol: 'Feⁿ⁺', color: '#64748B', description: 'Positively charged metal ion in regular lattice' },
      { label: 'Delocalized electron', symbol: 'e⁻', color: '#E11D48', description: 'Freely moving outer electrons forming a "sea"' },
    ],
    bonding: {
      primaryBondName: 'Strong metallic bonds (ions ↔ sea of e⁻)',
      primaryBondColor: '#D97706',
      strengthCategory: 'Strong',
      relativeStrengthPercent: 68,
      typicalEnergyLabel: '~415 kJ mol⁻¹ (atomization)',
    },
  },
  diamond: {
    id: 'diamond',
    name: 'Diamond',
    formula: 'C (diamond)',
    structureType: 'Giant covalent structure',
    constituentParticles: 'Carbon atoms (C)',
    arrangementSummary:
      'Each carbon atom is covalently bonded to 4 other carbon atoms in a tetrahedral arrangement, forming a rigid 3D giant network with no discrete molecules.',
    sublimesAtOneAtm: false,
    meltingPointC: 3550,
    boilingPointC: 4827,
    roomTempState: 'Extremely hard solid',
    hardness: 'Extremely hard (relative movement of atoms restricted)',
    conductivitySolid: false,
    conductivityMolten: false,
    conductivityNote:
      'Non-conductor of electricity because all outermost shell electrons on each carbon atom are used to form single covalent bonds (no delocalized electrons).',
    whyMeltingPointExplanation:
      'An enormous amount of energy is required to break the huge number of strong covalent bonds extending throughout the entire 3D giant network.',
    misconceptionAlert:
      'HKDSE Key Point: Diamond is NOT made of large molecules. It is one continuous 3D network of atoms joined by strong covalent bonds, giving it a much higher melting point (3550 °C) than CO₂ (−78.5 °C).',
    accentHex: '#4F46E5',
    legend: [
      { label: 'Carbon atom', symbol: 'C', color: '#1E293B', description: 'Tetrahedrally bonded to 4 other C atoms' },
    ],
    bonding: {
      primaryBondName: 'Strong covalent bonds (3D giant network)',
      primaryBondColor: '#4F46E5',
      strengthCategory: 'Very Strong',
      relativeStrengthPercent: 98,
      typicalEnergyLabel: '348 kJ mol⁻¹ × 4 bonds per C atom',
    },
  },
};

export const SUBSTANCE_ORDER: SubstanceId[] = ['co2', 'nacl', 'fe', 'diamond'];

export interface ConceptQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const CONCEPT_QUESTIONS: ConceptQuestion[] = [
  {
    id: 'q1',
    question: 'Carbon dioxide has a much lower boiling/sublimation point (−78.5 °C) than diamond (3550 °C) because:',
    options: [
      'The C=O covalent bonds in carbon dioxide are weaker than the C–C bonds in diamond.',
      'Carbon dioxide has a simple molecular structure with weak van der Waals’ forces between molecules.',
      'Carbon dioxide molecules contain oxygen atoms which weaken the crystal lattice.',
      'Diamond contains delocalized electrons that strengthen its structure.',
    ],
    correctIndex: 1,
    explanation:
      'In CO₂, strong C=O covalent bonds hold atoms inside each molecule, while only weak van der Waals’ forces hold separate molecules together. Sublimation only overcomes those weak intermolecular forces.',
  },
  {
    id: 'q2',
    question: 'Which statement correctly explains why solid sodium chloride does NOT conduct electricity, whereas molten sodium chloride does?',
    options: [
      'Delocalized electrons are released when sodium chloride melts.',
      'Sodium chloride molecules break into atoms when heated above 800.7 °C.',
      'In the solid state, Na⁺ and Cl⁻ ions are held in fixed positions; when molten, the ions become mobile.',
      'Ionic bonds only exist in the solid state and disappear completely upon melting.',
    ],
    correctIndex: 2,
    explanation:
      'Solid NaCl has ions locked in a giant ionic lattice. Above 800.7 °C, thermal energy overcomes the rigid lattice arrangement so the ions become mobile to carry electric charge.',
  },
  {
    id: 'q3',
    question: 'When solid dry ice (CO₂) is heated from −120 °C to 25 °C at 1 atm, which interaction is broken?',
    options: [
      'C=O double covalent bonds within each CO₂ molecule',
      'Ionic attraction between C⁴⁺ and O²⁻ ions',
      'Weak van der Waals’ forces between neighbouring CO₂ molecules',
      'Metallic bonds between carbon atoms',
    ],
    correctIndex: 2,
    explanation:
      'Heating dry ice above −78.5 °C causes sublimation. Only the weak van der Waals’ forces between CO₂ molecules are overcome; the discrete O=C=O molecules remain intact.',
  },
  {
    id: 'q4',
    question: 'Both iron (m.p. 1538 °C) and diamond (m.p. 3550 °C) have high melting points because:',
    options: [
      'Both contain strong intermolecular forces between molecules.',
      'Iron has strong metallic bonds between Feⁿ⁺ ions and delocalized electrons, while diamond has a 3D network of strong covalent bonds.',
      'Both conduct electricity via delocalized electrons.',
      'Iron has a giant ionic structure and diamond has a simple molecular structure.',
    ],
    correctIndex: 1,
    explanation:
      'Iron is a giant metallic structure (strong metallic bonds), while diamond is a giant covalent structure (countless strong C–C covalent bonds throughout the network).',
  },
];
