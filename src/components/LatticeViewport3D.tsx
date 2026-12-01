import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCcw, Pause, Play, Eye, EyeOff, Maximize2 } from 'lucide-react';
import { SUBSTANCES, SubstanceId } from '../sim/chemistryData';
import {
  get3DLatticeTemplate,
  getThermalMetrics,
  LatticeTemplate,
} from '../sim/chemistryLogic';

interface LatticeViewport3DProps {
  substanceId: SubstanceId;
  temperatureC: number;
  isPaused: boolean;
  onTogglePause: () => void;
}

interface SimParticleRuntime {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  currentPos: THREE.Vector3;
  driftOffset: THREE.Vector3;
  driftVel: THREE.Vector3;
  phaseOffset: number;
  moleculeId?: number;
  kind: string;
}

interface SimBondRuntime {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  fromIndex: number;
  toIndex: number;
  kind: 'ionic' | 'covalent_network' | 'covalent_molecular' | 'vdw' | 'metallic';
  baseRadius: number;
  isDashed?: boolean;
}

interface ElectronRuntime {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
}

// Reusable scratch math objects outside render loop (zero GC)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _molOffsets = new Map<number, THREE.Vector3>();
const _molVels = new Map<number, THREE.Vector3>();
const _molRotations = new Map<number, THREE.Euler>();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function LatticeViewport3D({
  substanceId,
  temperatureC,
  isPaused,
  onTogglePause,
}: LatticeViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [showBonds, setShowBonds] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const resetCamFlagRef = useRef(false);

  // Sync React props to ref so Three.js loop never tears down on state changes
  const stateRef = useRef({
    substanceId,
    temperatureC,
    showBonds,
    exploded,
    isPaused,
  });

  useEffect(() => {
    stateRef.current = {
      substanceId,
      temperatureC,
      showBonds,
      exploded,
      isPaused,
    };
  }, [substanceId, temperatureC, showBonds, exploded, isPaused]);

  const activeSubstanceRef = useRef<SubstanceId | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.FogExp2(0xf1f5f9, 0.028);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(4.5, 3.3, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.6;
    controls.maxDistance = 12;
    controls.target.set(0, 0, 0);

    // 3-point warm/cool studio lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xcbd5e1, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
    keyLight.position.set(5, 8, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.9);
    rimLight.position.set(-5, 3, -5);
    scene.add(rimLight);

    // Subtle grounding pedestal disc & lab reference grid below crystal
    const gridHelper = new THREE.GridHelper(9, 18, 0xcbd5e1, 0xe2e8f0);
    gridHelper.position.y = -2.35;
    scene.add(gridHelper);

    const shadowDiscGeo = new THREE.CircleGeometry(2.6, 48);
    const shadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -2.33;
    scene.add(shadowDisc);

    // Shared geometries & materials for clean resource reuse
    const sphereGeo = new THREE.SphereGeometry(1, isSoftwareGl ? 18 : 28, isSoftwareGl ? 14 : 22);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, isSoftwareGl ? 10 : 16, 1);

    const matNa = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      roughness: 0.25,
      metalness: 0.15,
      clearcoat: 0.6,
    });
    const matCl = new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      roughness: 0.28,
      metalness: 0.1,
      clearcoat: 0.5,
    });
    const matC_CO2 = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.15,
    });
    const matO_CO2 = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.1,
    });
    const matFe = new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.2,
      metalness: 0.88,
      clearcoat: 0.3,
    });
    const matDiamond = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.16,
      metalness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const matElectron = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
    });
    const electronSeaGeo = new THREE.SphereGeometry(1, 24, 18);
    const matElectronSea = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
    });

    const latticeGroup = new THREE.Group();
    scene.add(latticeGroup);

    let particlesRuntime: SimParticleRuntime[] = [];
    let bondsRuntime: SimBondRuntime[] = [];
    let electronsRuntime: ElectronRuntime[] = [];
    let electronSeaMesh: THREE.Mesh | null = null;

    function clearLatticeGroup() {
      for (const b of bondsRuntime) {
        b.material.dispose();
      }
      while (latticeGroup.children.length > 0) {
        latticeGroup.remove(latticeGroup.children[0]);
      }
      particlesRuntime = [];
      bondsRuntime = [];
      electronsRuntime = [];
      electronSeaMesh = null;
      _molOffsets.clear();
      _molVels.clear();
      _molRotations.clear();
    }

    function buildSubstanceScene(id: SubstanceId) {
      clearLatticeGroup();
      activeSubstanceRef.current = id;

      const template: LatticeTemplate = get3DLatticeTemplate(id);

      // Deterministic pseudo-random helper for drift directions
      const seeded = (n: number) => {
        const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
      };

      template.particles.forEach((p, idx) => {
        const mat =
          p.kind === 'na'
            ? matNa
            : p.kind === 'cl'
              ? matCl
              : p.kind === 'c_co2'
                ? matC_CO2
                : p.kind === 'o_co2'
                  ? matO_CO2
                  : p.kind === 'fe'
                    ? matFe
                    : matDiamond;

        const mesh = new THREE.Mesh(sphereGeo, mat);
        mesh.scale.setScalar(p.radius);
        mesh.position.set(p.position[0], p.position[1], p.position[2]);
        if (!isSoftwareGl) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
        latticeGroup.add(mesh);

        const vx = (seeded(idx * 3 + 1) - 0.5) * 2;
        const vy = (seeded(idx * 3 + 2) - 0.5) * 2;
        const vz = (seeded(idx * 3 + 3) - 0.5) * 2;

        particlesRuntime.push({
          mesh,
          basePos: new THREE.Vector3(p.position[0], p.position[1], p.position[2]),
          currentPos: new THREE.Vector3(p.position[0], p.position[1], p.position[2]),
          driftOffset: new THREE.Vector3(0, 0, 0),
          driftVel: new THREE.Vector3(vx, vy, vz).normalize().multiplyScalar(0.8 + seeded(idx) * 0.7),
          phaseOffset: seeded(idx * 7 + 5) * Math.PI * 2,
          moleculeId: p.moleculeId,
          kind: p.kind,
        });

        if (p.moleculeId !== undefined && !_molOffsets.has(p.moleculeId)) {
          const m = p.moleculeId;
          _molOffsets.set(m, new THREE.Vector3(0, 0, 0));
          _molVels.set(
            m,
            new THREE.Vector3(
              (seeded(m * 11 + 1) - 0.5) * 2,
              (seeded(m * 11 + 2) - 0.5) * 2,
              (seeded(m * 11 + 3) - 0.5) * 2,
            )
              .normalize()
              .multiplyScalar(1.3 + seeded(m * 5) * 0.8),
          );
          _molRotations.set(m, new THREE.Euler(0, 0, 0));
        }
      });

      template.bonds.forEach((b) => {
        let color = 0x94a3b8;
        let baseRadius = 0.04;
        let roughness = 0.45;
        let metalness = 0.1;

        if (b.kind === 'covalent_network') {
          color = 0x4338ca;
          baseRadius = 0.068; // Thickest, strongest bond visual
          roughness = 0.3;
        } else if (b.kind === 'covalent_molecular') {
          color = 0x334155;
          baseRadius = 0.056; // Thick double C=O covalent bond inside molecule
          roughness = 0.35;
        } else if (b.kind === 'ionic') {
          color = 0x10b981;
          baseRadius = 0.036;
          roughness = 0.45;
        } else if (b.kind === 'metallic') {
          color = 0xd97706;
          baseRadius = 0.026;
          roughness = 0.35;
          metalness = 0.4;
        } else if (b.kind === 'vdw') {
          color = 0x0284c7;
          baseRadius = 0.024; // Distinct thin weak intermolecular attraction line
          roughness = 0.5;
        }

        const mat = new THREE.MeshStandardMaterial({
          color,
          roughness,
          metalness,
          transparent: true,
          opacity: b.kind === 'vdw' ? 0.55 : 0.9,
        });

        const mesh = new THREE.Mesh(cylGeo, mat);
        latticeGroup.add(mesh);

        bondsRuntime.push({
          mesh,
          material: mat,
          fromIndex: b.fromIndex,
          toIndex: b.toIndex,
          kind: b.kind,
          baseRadius,
          isDashed: b.kind === 'vdw',
        });
      });

      // Sea of delocalized electrons for Iron (Fe): no inter-ion sticks, freely moving e⁻ + subtle sea aura
      if (id === 'fe') {
        electronSeaMesh = new THREE.Mesh(electronSeaGeo, matElectronSea);
        latticeGroup.add(electronSeaMesh);

        const electronCount = 64;
        for (let i = 0; i < electronCount; i++) {
          const eMesh = new THREE.Mesh(sphereGeo, matElectron);
          eMesh.scale.setScalar(0.072);
          const px = (seeded(i * 5 + 1) - 0.5) * 2.8;
          const py = (seeded(i * 5 + 2) - 0.5) * 2.3;
          const pz = (seeded(i * 5 + 3) - 0.5) * 2.8;
          eMesh.position.set(px, py, pz);
          latticeGroup.add(eMesh);
          electronsRuntime.push({
            mesh: eMesh,
            pos: new THREE.Vector3(px, py, pz),
            vel: new THREE.Vector3(
              (seeded(i * 13 + 1) - 0.5) * 2,
              (seeded(i * 13 + 2) - 0.5) * 2,
              (seeded(i * 13 + 3) - 0.5) * 2,
            )
              .normalize()
              .multiplyScalar(1.65 + seeded(i) * 1.15),
          });
        }
      }
    }

    buildSubstanceScene(stateRef.current.substanceId);

    // Handle context loss
    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Handle resize (only resize & redraw when dimensions actually change)
    let lastW = width;
    let lastH = height;
    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(320, container.clientHeight);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let simTime = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateSimulation(dt: number) {
      const { substanceId: subId, temperatureC: tempC, showBonds: bondsOn, exploded: isExploded, isPaused: paused } =
        stateRef.current;

      if (activeSubstanceRef.current !== subId) {
        buildSubstanceScene(subId);
      }

      if (resetCamFlagRef.current) {
        camera.position.set(4.5, 3.3, 5.2);
        controls.target.set(0, 0, 0);
        controls.update();
        resetCamFlagRef.current = false;
      }

      const metrics = getThermalMetrics(subId, tempC);
      const expansion = isExploded ? 1.42 : 1.0;
      const clampedDt = Math.min(dt, 0.05);

      if (!paused) {
        simTime += clampedDt;
      }

      // Update CO2 discrete molecule drifts & rotations when sublimed
      if (subId === 'co2') {
        const isGas = metrics.phase === 'gas';
        _molOffsets.forEach((offset, molId) => {
          const vel = _molVels.get(molId)!;
          const rot = _molRotations.get(molId)!;
          if (!paused) {
            if (isGas) {
              offset.addScaledVector(vel, clampedDt * 1.45);
              // Bounce softly inside bounding sphere of radius ~1.65
              if (offset.length() > 1.55) {
                offset.setLength(1.55);
                vel.reflect(_vA.copy(offset).normalize());
              }
              rot.x += clampedDt * 1.2 * (molId % 2 === 0 ? 1 : -1);
              rot.y += clampedDt * 0.9;
            } else {
              // Return cleanly to crystal positions in solid dry ice
              const dampFactor = 1 - Math.exp(-8 * clampedDt);
              offset.lerp(_vA.set(0, 0, 0), dampFactor);
              rot.x *= 1 - dampFactor;
              rot.y *= 1 - dampFactor;
            }
          }
        });
      }

      // Update particle positions
      const vibAmp = metrics.vibrationAmplitude * (metrics.phase === 'solid' ? 0.14 : 0.08);
      const vibFreq = 12 + metrics.vibrationAmplitude * 24;

      for (let i = 0; i < particlesRuntime.length; i++) {
        const pr = particlesRuntime[i];
        _vA.copy(pr.basePos).multiplyScalar(expansion);

        if (subId === 'co2' && pr.moleculeId !== undefined) {
          // Find molecule center carbon position
          const molOffset = _molOffsets.get(pr.moleculeId)!;
          const molRot = _molRotations.get(pr.moleculeId)!;
          const molCenterIdx = pr.moleculeId * 3;
          const centerBase = particlesRuntime[molCenterIdx].basePos;

          // Local vector from molecule center
          _vB.copy(pr.basePos).sub(centerBase);
          if (metrics.phase === 'gas') {
            _vB.applyEuler(molRot);
          }

          // Center position + thermal vibration + gas offset
          const cx = centerBase.x * expansion + molOffset.x;
          const cy = centerBase.y * expansion + molOffset.y;
          const cz = centerBase.z * expansion + molOffset.z;

          const vx = Math.sin(simTime * vibFreq + pr.moleculeId * 2.1) * vibAmp * 0.65;
          const vy = Math.cos(simTime * (vibFreq * 1.13) + pr.moleculeId * 1.7) * vibAmp * 0.65;
          const vz = Math.sin(simTime * (vibFreq * 0.87) + pr.moleculeId * 3.1) * vibAmp * 0.65;

          pr.currentPos.set(cx + _vB.x + vx, cy + _vB.y + vy, cz + _vB.z + vz);
        } else {
          if (!paused) {
            if (metrics.phase === 'liquid') {
              // Liquid / molten: drift moderately and tumble around expanded volume
              pr.driftOffset.addScaledVector(pr.driftVel, clampedDt * 0.72);
              if (pr.driftOffset.length() > 0.72) {
                pr.driftOffset.setLength(0.72);
                pr.driftVel.reflect(_vB.copy(pr.driftOffset).normalize());
              }
            } else if (metrics.phase === 'gas') {
              // Gas: disperse further apart quickly
              pr.driftOffset.addScaledVector(pr.driftVel, clampedDt * 1.55);
              if (pr.driftOffset.length() > 1.75) {
                pr.driftOffset.setLength(1.75);
                pr.driftVel.reflect(_vB.copy(pr.driftOffset).normalize());
              }
            } else {
              // Solid: damp drift back to zero
              const damp = 1 - Math.exp(-8 * clampedDt);
              pr.driftOffset.lerp(_vB.set(0, 0, 0), damp);
            }
          }

          const vx = Math.sin(simTime * vibFreq + pr.phaseOffset) * vibAmp;
          const vy = Math.cos(simTime * (vibFreq * 1.11) + pr.phaseOffset * 1.3) * vibAmp;
          const vz = Math.sin(simTime * (vibFreq * 0.93) + pr.phaseOffset * 0.7) * vibAmp;

          pr.currentPos.set(
            _vA.x + pr.driftOffset.x + vx,
            _vA.y + pr.driftOffset.y + vy,
            _vA.z + pr.driftOffset.z + vz,
          );
        }

        pr.mesh.position.copy(pr.currentPos);
      }

      // Update bonds / interactions
      for (let i = 0; i < bondsRuntime.length; i++) {
        const br = bondsRuntime[i];
        if (!bondsOn) {
          br.mesh.visible = false;
          continue;
        }

        const pA = particlesRuntime[br.fromIndex].currentPos;
        const pB = particlesRuntime[br.toIndex].currentPos;
        const dist = pA.distanceTo(pB);

        if (br.kind === 'covalent_molecular') {
          // Intramolecular C=O covalent bonds ALWAYS stay intact!
          br.mesh.visible = true;
          br.material.opacity = 0.95;
          br.mesh.scale.set(br.baseRadius, dist, br.baseRadius);
        } else {
          // Lattice / intermolecular interactions depend on latticeBondIntegrity and distance
          const integrity = metrics.latticeBondIntegrity;
          const maxStretchDist = br.kind === 'vdw' ? 2.5 : 1.75;
          if (integrity <= 0.02 || dist > maxStretchDist) {
            br.mesh.visible = false;
            continue;
          }
          br.mesh.visible = true;

          // Visual strain: tint slightly warmer when near melting point
          if (metrics.isTransitionZone && metrics.phase === 'solid') {
            br.material.emissive.setHex(0x9a3412);
            br.material.emissiveIntensity = 0.35;
          } else {
            br.material.emissive.setHex(0x000000);
            br.material.emissiveIntensity = 0;
          }

          const stretchFade = Math.max(0, 1 - Math.max(0, dist - 1.1) / (maxStretchDist - 1.1));
          br.material.opacity =
            (br.kind === 'vdw' ? 0.55 : 0.88) * integrity * (metrics.phase === 'liquid' ? 0.65 * stretchFade : 1);

          const radiusScale = br.baseRadius * (0.55 + 0.45 * integrity);
          br.mesh.scale.set(radiusScale, dist, radiusScale);
        }

        _mid.copy(pA).add(pB).multiplyScalar(0.5);
        _dir.copy(pB).sub(pA).normalize();
        _quat.setFromUnitVectors(_up, _dir);

        br.mesh.position.copy(_mid);
        br.mesh.quaternion.copy(_quat);
      }

      // Update sea of delocalized electrons for Fe
      if (electronSeaMesh) {
        electronSeaMesh.visible = bondsOn && metrics.phase !== 'gas';
        const seaScale = expansion * (metrics.phase === 'liquid' ? 1.08 : 1.0);
        electronSeaMesh.scale.set(2.05 * seaScale, 1.75 * seaScale, 2.05 * seaScale);
        matElectronSea.opacity = 0.055 * Math.max(0.35, metrics.latticeBondIntegrity);
      }
      if (electronsRuntime.length > 0) {
        const speedBoost = 1 + metrics.vibrationAmplitude * 1.4;
        const bound = metrics.phase === 'gas' ? 2.4 : 1.62 * expansion;
        for (let i = 0; i < electronsRuntime.length; i++) {
          const er = electronsRuntime[i];
          if (!paused) {
            er.pos.addScaledVector(er.vel, clampedDt * speedBoost);
            if (Math.abs(er.pos.x) > bound) {
              er.pos.x = Math.sign(er.pos.x) * bound;
              er.vel.x *= -1;
            }
            if (Math.abs(er.pos.y) > bound * 0.85) {
              er.pos.y = Math.sign(er.pos.y) * bound * 0.85;
              er.vel.y *= -1;
            }
            if (Math.abs(er.pos.z) > bound) {
              er.pos.z = Math.sign(er.pos.z) * bound;
              er.vel.z *= -1;
            }
          }
          er.mesh.position.copy(er.pos);
        }
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      controls.update();
      updateSimulation(dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      clearLatticeGroup();
      sphereGeo.dispose();
      cylGeo.dispose();
      shadowDiscGeo.dispose();
      shadowDiscMat.dispose();
      matNa.dispose();
      matCl.dispose();
      matC_CO2.dispose();
      matO_CO2.dispose();
      matFe.dispose();
      matDiamond.dispose();
      matElectron.dispose();
      electronSeaGeo.dispose();
      matElectronSea.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const spec = SUBSTANCES[substanceId];
  const metrics = getThermalMetrics(substanceId, temperatureC);

  const phaseStyle =
    metrics.phase === 'solid'
      ? 'bg-sky-50 text-sky-900 border-sky-200'
      : metrics.phase === 'liquid'
        ? 'bg-amber-50 text-amber-900 border-amber-200'
        : 'bg-rose-50 text-rose-900 border-rose-200';

  return (
    <div
      className="relative w-full h-[420px] lg:h-[455px] bg-slate-100 rounded-xl border border-slate-200 overflow-hidden"
      data-testid="lattice-viewport-3d"
      data-substance={substanceId}
      data-phase={metrics.phase}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0" />

      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
          <p className="text-base font-semibold text-slate-900">
            3D WebGL viewport unavailable in this browser
          </p>
          <p className="mt-1 text-sm text-slate-600 max-w-md">
            Switch to the Compare All 4 tab for synchronized 2D particle simulations of {spec.name}.
          </p>
        </div>
      )}

      {/* Top-Left Substance & Phase Readout (solid rgba surface, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto bg-white/95 border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>{spec.structureType}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-700">{spec.formula}</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <h2 className="text-lg font-semibold text-slate-900">{spec.name}</h2>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${phaseStyle}`}>
              {metrics.phaseLabel}
            </span>
          </div>
        </div>

        {/* Top-Right Compact Legend */}
        <div className="pointer-events-auto bg-white/95 border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm max-w-xs">
          <div className="text-xs font-semibold text-slate-700 mb-1.5">Particles &amp; Interactions</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {spec.legend.map((item) => (
              <div key={item.symbol} className="flex items-center gap-1.5 text-xs text-slate-700">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full shrink-0 border border-slate-300"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-mono font-medium">{item.symbol}</span>
                <span className="text-slate-500">{item.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-1.5 pt-1.5 border-t border-slate-100 text-xs text-slate-600 flex items-center gap-2">
            <span
              className="inline-block w-4 h-1 rounded shrink-0"
              style={{ backgroundColor: spec.bonding.primaryBondColor }}
            />
            <span className="truncate">{spec.bonding.primaryBondName}</span>
          </div>
        </div>
      </div>

      {/* Bottom Viewport Toolbar */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-600 shadow-sm min-w-0 truncate hidden sm:block">
          Drag to orbit · Scroll to zoom · {metrics.particleMotionLabel}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 bg-white/95 border border-slate-200 rounded-lg p-1 shadow-sm">
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBonds((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showBonds ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {showBonds ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showBonds ? 'Bonds Shown' : 'Bonds Hidden'}</span>
          </button>

          <button
            type="button"
            onClick={() => setExploded((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              exploded ? 'bg-sky-700 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>{exploded ? 'Expanded' : 'Expand Lattice'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetCamFlagRef.current = true;
            }}
            aria-label="Reset 3D camera view"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      </div>
    </div>
  );
}
