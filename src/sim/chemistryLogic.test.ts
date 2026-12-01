import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBSTANCES, SUBSTANCE_ORDER } from './chemistryData';
import {
  clampTemperature,
  getPhaseAtTemperature,
  getThermalMetrics,
  get3DLatticeTemplate,
} from './chemistryLogic';

test('only the four requested HKDSE substances are included', () => {
  assert.deepEqual(SUBSTANCE_ORDER, ['co2', 'nacl', 'fe', 'diamond']);
  assert.equal(Object.keys(SUBSTANCES).length, 4);
});

test('temperature clamping stays within [-200, 4000] °C', () => {
  assert.equal(clampTemperature(-500), -200);
  assert.equal(clampTemperature(5000), 4000);
  assert.equal(clampTemperature(Number.NaN), 25);
  assert.equal(clampTemperature(801), 801);
});

test('CO2 sublimes directly from solid to gas at -78.5°C while keeping C=O covalent bonds intact', () => {
  assert.equal(getPhaseAtTemperature('co2', -100), 'solid');
  assert.equal(getPhaseAtTemperature('co2', 25), 'gas');

  const gasMetrics = getThermalMetrics('co2', 25);
  assert.equal(gasMetrics.phase, 'gas');
  assert.equal(gasMetrics.latticeBondIntegrity, 0);
  assert.equal(gasMetrics.intramolecularBondIntegrity, 1);
  assert.equal(gasMetrics.electricalConductivityNow, false);
});

test('NaCl melts at 800.7°C, boils at 1465°C, and conducts electricity only when molten', () => {
  assert.equal(getPhaseAtTemperature('nacl', 25), 'solid');
  assert.equal(getPhaseAtTemperature('nacl', 850), 'liquid');
  assert.equal(getPhaseAtTemperature('nacl', 1600), 'gas');

  const solidNaCl = getThermalMetrics('nacl', 25);
  assert.equal(solidNaCl.electricalConductivityNow, false);
  assert.equal(solidNaCl.latticeBondIntegrity, 1);

  const moltenNaCl = getThermalMetrics('nacl', 950);
  assert.equal(moltenNaCl.electricalConductivityNow, true);
  assert.ok(moltenNaCl.latticeBondIntegrity > 0 && moltenNaCl.latticeBondIntegrity < 0.5);
});

test('Iron melts at 1538°C and conducts electricity in both solid and molten states', () => {
  assert.equal(getPhaseAtTemperature('fe', 25), 'solid');
  assert.equal(getPhaseAtTemperature('fe', 1600), 'liquid');
  assert.equal(getPhaseAtTemperature('fe', 3000), 'gas');

  assert.equal(getThermalMetrics('fe', 25).electricalConductivityNow, true);
  assert.equal(getThermalMetrics('fe', 1600).electricalConductivityNow, true);
});

test('Diamond remains solid beyond iron melting point and breaks at 3550°C', () => {
  assert.equal(getPhaseAtTemperature('diamond', 2000), 'solid');
  assert.equal(getPhaseAtTemperature('diamond', 3500), 'solid');
  assert.equal(getPhaseAtTemperature('diamond', 3600), 'liquid');
  assert.equal(getThermalMetrics('diamond', 3600).electricalConductivityNow, false);
});

test('3D lattice templates generate accurate particles and bonds for all four structures', () => {
  const nacl = get3DLatticeTemplate('nacl');
  assert.equal(nacl.particles.length, 27);
  assert.equal(nacl.bonds.length, 54);
  assert.ok(nacl.bonds.every((b) => b.kind === 'ionic'));

  const co2 = get3DLatticeTemplate('co2');
  assert.equal(co2.particles.length, 24); // 8 molecules × 3 atoms
  const covMol = co2.bonds.filter((b) => b.kind === 'covalent_molecular');
  const vdw = co2.bonds.filter((b) => b.kind === 'vdw');
  assert.equal(covMol.length, 16);
  assert.equal(vdw.length, 12);

  const fe = get3DLatticeTemplate('fe');
  assert.equal(fe.particles.length, 27);
  assert.equal(fe.bonds.length, 0);

  const diamond = get3DLatticeTemplate('diamond');
  assert.ok(diamond.particles.length >= 16);
  assert.ok(diamond.bonds.every((b) => b.kind === 'covalent_network'));
  // Ensure tetrahedral coordination exists on interior carbon atoms (4 bonds)
  const degrees = new Array(diamond.particles.length).fill(0);
  for (const b of diamond.bonds) {
    degrees[b.fromIndex]++;
    degrees[b.toIndex]++;
  }
  assert.ok(degrees.some((d) => d === 4), 'Diamond should have 4-coordinated tetrahedral carbon atoms');
});
