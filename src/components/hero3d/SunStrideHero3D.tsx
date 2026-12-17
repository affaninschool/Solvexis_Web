import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { createAllHeroTextures, drawPidScreen } from './textures';
import { buildBusStation, buildCityCar, buildEnvironment, buildSmartBus } from './builders';

type CameraPresetId = 'overview' | 'solar' | 'rfid' | 'bay' | 'district';
type TimeOfDay = 'morning' | 'noon' | 'golden';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'overview', label: 'Station', position: [11.4, 5.4, 13.8], target: [-1.8, 2.1, -2.0] },
  { id: 'solar', label: 'SunTrack', position: [5.0, 6.4, 5.2], target: [0.85, 3.6, -2.4] },
  { id: 'rfid', label: 'RFID Gate', position: [-12.2, 3.8, 7.2], target: [-4.8, 1.4, 0.2] },
  { id: 'bay', label: 'Bus Bay', position: [5.4, 2.8, 6.0], target: [0.4, 1.5, -1.2] },
  { id: 'district', label: 'City View', position: [16.5, 9.8, 17.5], target: [0.0, 2.8, -4.0] },
];

interface LightingStateConfig {
  sunPos: [number, number, number];
  sunOrbPos: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  zenith: number;
  horizon: number;
  fog: number;
  windowEmissive: number;
  lampEmissive: number;
  headlightOpacity: number;
}

const TIME_CONFIGS: Record<TimeOfDay, LightingStateConfig> = {
  morning: {
    sunPos: [-15, 14.8, 16],
    sunOrbPos: [-24, 15.5, -34],
    sunColor: 0xfff1d6,
    sunIntensity: 1.92,
    hemiSky: 0x9cd8ff,
    hemiGround: 0x4b7e3e,
    hemiIntensity: 0.68,
    zenith: 0x3898ec,
    horizon: 0xdff2ff,
    fog: 0xd2ebfc,
    windowEmissive: 0.16,
    lampEmissive: 0.45,
    headlightOpacity: 0.26,
  },
  noon: {
    sunPos: [1.5, 25.0, 9.5],
    sunOrbPos: [2.0, 29.0, -28],
    sunColor: 0xffffff,
    sunIntensity: 2.05,
    hemiSky: 0xbae6fd,
    hemiGround: 0x4d7c41,
    hemiIntensity: 0.72,
    zenith: 0x0284c7,
    horizon: 0xe0f2fe,
    fog: 0xd8effd,
    windowEmissive: 0.08,
    lampEmissive: 0.25,
    headlightOpacity: 0.28,
  },
  golden: {
    sunPos: [21, 7.2, 12],
    sunOrbPos: [24, 7.6, -32],
    sunColor: 0xff9a44,
    sunIntensity: 1.8,
    hemiSky: 0xfdba74,
    hemiGround: 0x2c3b29,
    hemiIntensity: 0.48,
    zenith: 0x312e81,
    horizon: 0xfdb97d,
    fog: 0xf6c58f,
    windowEmissive: 0.92,
    lampEmissive: 2.0,
    headlightOpacity: 0.55,
  },
};

// Reusable math scratch objects outside render loop (zero GC)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _targetColor = new THREE.Color();
const _targetGround = new THREE.Color();
const _targetSunColor = new THREE.Color();
const _sunVec = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _actuatorTarget = new THREE.Vector3();
const _actuatorBase = new THREE.Vector3();
const _actuatorWorldTarget = new THREE.Vector3();
const _beamUpAxis = new THREE.Vector3(0, 1, 0);

function smoothStep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function moveTowards(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

export const SunStrideHero3D: React.FC = () => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('morning');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isFallbackFullscreen, setIsFallbackFullscreen] = useState<boolean>(false);
  const [livePhase, setLivePhase] = useState<string>('Bus 24A Approaching');
  const [trackerStatus, setTrackerStatus] = useState<'Locked' | 'Slewing'>('Locked');
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);

  const isPlayingRef = useRef<boolean>(true);
  const timeOfDayRef = useRef<TimeOfDay>('morning');
  const cameraTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS[0].position),
    target: new THREE.Vector3(...CAMERA_PRESETS[0].target),
  });

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    cameraTransitionRef.current.pos.set(...preset.position);
    cameraTransitionRef.current.target.set(...preset.target);
    cameraTransitionRef.current.active = true;
  };

  useEffect(() => {
    const syncNativeFs = () => {
      const fsDoc = document as Document & { webkitFullscreenElement?: Element | null };
      const activeEl = document.fullscreenElement || fsDoc.webkitFullscreenElement || null;
      const inNative = activeEl === viewportRef.current;
      if (inNative) {
        setIsFullscreen(true);
        setIsFallbackFullscreen(false);
      } else if (!isFallbackFullscreen) {
        setIsFullscreen(false);
      }
      window.dispatchEvent(new Event('resize'));
    };

    document.addEventListener('fullscreenchange', syncNativeFs);
    document.addEventListener('webkitfullscreenchange', syncNativeFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncNativeFs);
      document.removeEventListener('webkitfullscreenchange', syncNativeFs);
    };
  }, [isFallbackFullscreen]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    if (!isFallbackFullscreen) return () => cancelAnimationFrame(raf);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFallbackFullscreen(false);
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    };
  }, [isFallbackFullscreen]);

  const handleToggleFullscreen = async () => {
    const el = viewportRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    const fsDoc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
      webkitFullscreenEnabled?: boolean;
    };

    if (isFullscreen) {
      if (document.fullscreenElement || fsDoc.webkitFullscreenElement) {
        try {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (fsDoc.webkitExitFullscreen) await fsDoc.webkitExitFullscreen();
        } catch {
          // Ignore exit errors and reset local state
        }
      }
      setIsFallbackFullscreen(false);
      setIsFullscreen(false);
      return;
    }

    if (!el) return;
    const canNative = Boolean(
      (document.fullscreenEnabled && el.requestFullscreen) ||
        (fsDoc.webkitFullscreenEnabled && el.webkitRequestFullscreen)
    );

    if (canNative) {
      try {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        setIsFullscreen(true);
        setIsFallbackFullscreen(false);
        return;
      } catch {
        // Blocked by iframe policy — expand cleanly to full viewport overlay
      }
    }

    setIsFallbackFullscreen(true);
    setIsFullscreen(true);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 280);
    const isCompactViewport = width < 900;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isCompactViewport ? 1.5 : 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const initCfg = TIME_CONFIGS.morning;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initCfg.fog);
    scene.fog = new THREE.FogExp2(initCfg.fog, 0.0115);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.52;
    pmremGenerator.dispose();

    // Atmospheric Sky Dome with Sun Disc Glow aligned to sun direction
    const skyUniforms = {
      uZenith: { value: new THREE.Color(initCfg.zenith) },
      uHorizon: { value: new THREE.Color(initCfg.horizon) },
      uSunDir: { value: new THREE.Vector3(...initCfg.sunOrbPos).normalize() },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(140, 28, 18),
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uSunDir;
          varying vec3 vWorldPos;
          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = clamp(dir.y, 0.0, 1.0);
            vec3 col = mix(uHorizon, uZenith, pow(h, 0.56));
            float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
            col += vec3(1.0, 0.85, 0.55) * pow(sunDot, 14.0) * 0.32;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 260);
    camera.position.set(...CAMERA_PRESETS[0].position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS[0].target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 44;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI * 0.468;
    controls.enablePan = true;
    controls.update();

    const onControlStart = () => {
      cameraTransitionRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Lighting Rig with wide shadow coverage for buildings & bus bay
    const hemiLight = new THREE.HemisphereLight(
      initCfg.hemiSky,
      initCfg.hemiGround,
      initCfg.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initCfg.sunColor, initCfg.sunIntensity);
    sunLight.position.set(...initCfg.sunPos);
    sunLight.castShadow = !isSoftwareGl;
    const shadowRes = isCompactViewport ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 78;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    rimLight.position.set(14, 11, -18);
    scene.add(rimLight);

    // Build Procedural Assets & World
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textures = createAllHeroTextures(maxAnisotropy);
    const environment = buildEnvironment(textures);
    const station = buildBusStation(textures, isSoftwareGl);
    const bus = buildSmartBus(textures, isSoftwareGl);
    const carOrange = buildCityCar(textures, 0xf97316);
    const carCobalt = buildCityCar(textures, 0x2563eb);

    scene.add(environment.group, station.group, bus.group, carOrange.group, carCobalt.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 280);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    let isTabHidden = document.hidden;
    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // -------------------------------------------------------------------------
    // CLOSED-LOOP REAL SUNTRACK STATE (holds steady when sun-locked!)
    // -------------------------------------------------------------------------
    const computeSunTrackerAngles = (sunPos: THREE.Vector3) => {
      _sunDir.copy(sunPos).normalize();
      // Azimuth rotation around Y (front of station faces +Z, sun arcs from -X to +X)
      const desiredYaw = THREE.MathUtils.clamp(Math.atan2(_sunDir.x, _sunDir.z), -1.05, 1.05);
      // Elevation tilt around local X (tilting panel toward the sun elevation)
      const horiz = Math.hypot(_sunDir.x, _sunDir.z);
      const desiredTilt = THREE.MathUtils.clamp(Math.atan2(horiz, Math.max(0.15, _sunDir.y)), 0.08, 0.78);
      return { desiredYaw, desiredTilt };
    };

    const initialAngles = computeSunTrackerAngles(sunLight.position);
    let trackerYaw = initialAngles.desiredYaw;
    let trackerTilt = initialAngles.desiredTilt;
    let trackerIsSlewing = false;
    let lastTrackerLabel: 'Locked' | 'Slewing' = 'Locked';
    station.solarAzimuthPivot.rotation.y = trackerYaw;
    station.solarTiltPivot.rotation.x = trackerTilt;

    // Animation State
    let frameId = 0;
    let disposed = false;
    let simTime = 8.4; // Start as Bus 24A docks cleanly with doors open & orange sedan on left approach
    let lastClockMs = performance.now();
    let prevBusX = 0.25;
    let prevCar1X = -14.0;
    let prevCar2X = 6.0;
    let lastPidState = '';

    // Smooth current lighting values
    const curSunPos = new THREE.Vector3(...initCfg.sunPos);
    const curOrbPos = new THREE.Vector3(...initCfg.sunOrbPos);
    let curWindowEmissive = initCfg.windowEmissive;
    let curLampEmissive = initCfg.lampEmissive;
    let curHeadlightOpacity = initCfg.headlightOpacity;

    const setPhaseText = (label: string) => {
      setLivePhase((prev) => (prev === label ? prev : label));
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastClockMs) / 1000));
      lastClockMs = now;

      if (isPlayingRef.current && !isTabHidden) {
        simTime += rawDt;
      }

      // -----------------------------------------------------------------------
      // 1. REAL TIME-OF-DAY LIGHTING INTERPOLATION
      // -----------------------------------------------------------------------
      const targetCfg = TIME_CONFIGS[timeOfDayRef.current];
      const dampLambda = 3.2;

      _sunVec.set(targetCfg.sunPos[0], targetCfg.sunPos[1], targetCfg.sunPos[2]);
      curSunPos.lerp(_sunVec, 1 - Math.exp(-dampLambda * rawDt));
      sunLight.position.copy(curSunPos);

      _sunVec.set(targetCfg.sunOrbPos[0], targetCfg.sunOrbPos[1], targetCfg.sunOrbPos[2]);
      curOrbPos.lerp(_sunVec, 1 - Math.exp(-dampLambda * rawDt));
      environment.sunGroup.position.copy(curOrbPos);

      // Align volumetric solar beams from sun orb down to the station SunTrack canopy
      _sunDir.set(curOrbPos.x - 0.85, curOrbPos.y - 3.2, curOrbPos.z + 2.4).normalize();
      environment.sunBeams.forEach((beam, idx) => {
        beam.position.copy(curOrbPos);
        beam.quaternion.setFromUnitVectors(_beamUpAxis, _sunDir);
        const beamMat = beam.material as THREE.MeshBasicMaterial;
        const baseOp = timeOfDayRef.current === 'golden' ? 0.068 : timeOfDayRef.current === 'morning' ? 0.055 : 0.036;
        beamMat.opacity = (idx === 0 ? baseOp : baseOp * 0.6) * (0.9 + Math.sin(simTime * 1.4 + idx) * 0.1);
      });

      skyUniforms.uSunDir.value.copy(curOrbPos).normalize();
      _targetColor.setHex(targetCfg.zenith);
      skyUniforms.uZenith.value.lerp(_targetColor, 1 - Math.exp(-dampLambda * rawDt));
      _targetColor.setHex(targetCfg.horizon);
      skyUniforms.uHorizon.value.lerp(_targetColor, 1 - Math.exp(-dampLambda * rawDt));

      _targetColor.setHex(targetCfg.fog);
      (scene.background as THREE.Color).lerp(_targetColor, 1 - Math.exp(-dampLambda * rawDt));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_targetColor, 1 - Math.exp(-dampLambda * rawDt));
      }

      sunLight.intensity = THREE.MathUtils.damp(
        sunLight.intensity,
        targetCfg.sunIntensity,
        dampLambda,
        rawDt
      );
      _targetSunColor.setHex(targetCfg.sunColor);
      sunLight.color.lerp(_targetSunColor, 1 - Math.exp(-dampLambda * rawDt));

      _targetColor.setHex(targetCfg.hemiSky);
      _targetGround.setHex(targetCfg.hemiGround);
      hemiLight.color.lerp(_targetColor, 1 - Math.exp(-dampLambda * rawDt));
      hemiLight.groundColor.lerp(_targetGround, 1 - Math.exp(-dampLambda * rawDt));
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        targetCfg.hemiIntensity,
        dampLambda,
        rawDt
      );

      curWindowEmissive = THREE.MathUtils.damp(
        curWindowEmissive,
        targetCfg.windowEmissive,
        dampLambda,
        rawDt
      );
      environment.buildingWindowMats.forEach((m) => {
        m.emissiveIntensity = curWindowEmissive;
      });

      curLampEmissive = THREE.MathUtils.damp(
        curLampEmissive,
        targetCfg.lampEmissive,
        dampLambda,
        rawDt
      );
      environment.lampGlowMats.forEach((m) => {
        m.emissiveIntensity = curLampEmissive;
      });

      curHeadlightOpacity = THREE.MathUtils.damp(
        curHeadlightOpacity,
        targetCfg.headlightOpacity,
        dampLambda,
        rawDt
      );
      bus.headlightCones.forEach((cone) => {
        (cone.material as THREE.MeshBasicMaterial).opacity = curHeadlightOpacity;
      });
      station.canopyStripMat.emissiveIntensity = THREE.MathUtils.damp(
        station.canopyStripMat.emissiveIntensity,
        timeOfDayRef.current === 'golden' ? 1.55 : 1.08,
        dampLambda,
        rawDt
      );

      // -----------------------------------------------------------------------
      // 2. REAL CLOSED-LOOP SUNTRACK TRACKER (DEADBAND + ACTUATOR SLEW -> LOCKED!)
      // -----------------------------------------------------------------------
      const { desiredYaw, desiredTilt } = computeSunTrackerAngles(curSunPos);
      const yawErr = Math.abs(desiredYaw - trackerYaw);
      const tiltErr = Math.abs(desiredTilt - trackerTilt);
      const maxErr = Math.max(yawErr, tiltErr);

      // Deadband hysteresis: starts slewing if sun moves > ~1.1 deg, stops & locks steady below 0.3 deg!
      if (!trackerIsSlewing && maxErr > 0.02) {
        trackerIsSlewing = true;
      } else if (trackerIsSlewing && maxErr < 0.004) {
        trackerIsSlewing = false;
        trackerYaw = desiredYaw;
        trackerTilt = desiredTilt;
      }

      if (trackerIsSlewing && !isTabHidden) {
        const slewStep = 0.58 * rawDt; // Realistic ~33 deg/s motorized actuator speed
        trackerYaw = moveTowards(trackerYaw, desiredYaw, slewStep);
        trackerTilt = moveTowards(trackerTilt, desiredTilt, slewStep * 0.75);
      }

      station.solarAzimuthPivot.rotation.y = trackerYaw;
      station.solarTiltPivot.rotation.x = trackerTilt;

      // Update physical linear actuator rod connecting pedestal to tilting panel rear underside lug
      _actuatorBase.set(0, -0.02, -0.26);
      _actuatorTarget.set(0, 0.28 + Math.sin(trackerTilt) * 0.55, -0.55 * Math.cos(trackerTilt));
      _actuatorWorldTarget.copy(_actuatorTarget);
      station.solarAzimuthPivot.localToWorld(_actuatorWorldTarget);
      station.actuatorCylinder.lookAt(_actuatorWorldTarget);
      station.actuatorCylinder.rotateX(Math.PI / 2);
      const actDist = _actuatorBase.distanceTo(_actuatorTarget);
      station.actuatorRod.scale.y = Math.max(0.45, Math.min(1.55, actDist * 1.45));

      // LDR sensor status LED: Amber while slewing, steady Emerald when sun-locked
      if (trackerIsSlewing) {
        station.ldrStatusMat.color.setHex(0xf59e0b);
        station.ldrStatusMat.emissive.setHex(0xf59e0b);
        if (lastTrackerLabel !== 'Slewing') {
          lastTrackerLabel = 'Slewing';
          setTrackerStatus('Slewing');
        }
      } else {
        station.ldrStatusMat.color.setHex(0x10b981);
        station.ldrStatusMat.emissive.setHex(0x10b981);
        if (lastTrackerLabel !== 'Locked') {
          lastTrackerLabel = 'Locked';
          setTrackerStatus('Locked');
        }
      }

      // -----------------------------------------------------------------------
      // 3. ROOFTOP HVAC CHILLERS, CLOUDS & CROSSWALK SAFETY BEACONS
      // -----------------------------------------------------------------------
      if (isPlayingRef.current && !isTabHidden) {
        environment.hvacFans.forEach((fan, idx) => {
          fan.rotation.y += rawDt * (5.2 + (idx % 3) * 0.9);
        });
        bus.hvacFan.rotation.y += rawDt * 7.5;
      }

      environment.clouds.forEach((c, idx) => {
        const xPos = ((c.baseX + simTime * c.speed + 42) % 84) - 42;
        c.group.position.x = xPos;
        c.group.position.y = c.baseY + Math.sin(simTime * 0.45 + idx * 1.6) * 0.18;
      });

      environment.trees.forEach((tree) => {
        tree.group.rotation.z = Math.sin(simTime * 1.35 + tree.phase) * 0.018;
        tree.group.rotation.x = Math.cos(simTime * 0.95 + tree.phase * 0.7) * 0.012;
      });

      const beaconPulse = Math.sin(simTime * 5.0) > 0 ? 1.65 : 0.22;
      environment.crosswalkBeaconMats.forEach((m) => {
        m.emissiveIntensity = beaconPulse;
      });

      // -----------------------------------------------------------------------
      // 4. BUS 24A TRANSIT, SUSPENSION, DOORS & BOARDING LOOP (18s CYCLE)
      // -----------------------------------------------------------------------
      const cycle = simTime % 18;
      let busX = -30;
      let busZ = 1.75;
      let busYaw = 0;
      let busPitch = 0;
      let busSteer = 0;
      let kneelDrop = 0;
      let kneelRoll = 0;
      let isBraking = false;
      let turnBlinkRight = false;
      let turnBlinkLeft = false;
      let doorOpenAmount = 0;
      let rfidActive = false;
      let roadVoltActive = false;
      let pidStateKey = 'approaching';

      if (cycle < 5.0) {
        // Phase 1: Cruising approach & RFID Interrogation (-30 -> -6.0)
        const p = cycle / 5.0;
        busX = THREE.MathUtils.lerp(-30, -6.0, p);
        busZ = 1.75;
        rfidActive = busX > -12.0 && busX < -4.8;
        turnBlinkRight = busX > -8.5;
        pidStateKey = rfidActive ? 'rfid' : 'approaching';
      } else if (cycle < 7.8) {
        // Phase 2: Pull into Bay 1 over RoadVolt speed-breaker (-6.0 -> +0.25)
        const rawP = (cycle - 5.0) / 2.8;
        const p = smoothStep01(rawP);
        busX = THREE.MathUtils.lerp(-6.0, 0.25, p);
        busZ = THREE.MathUtils.lerp(1.75, 1.08, p);
        busYaw = Math.sin(p * Math.PI) * 0.11;
        busSteer = Math.cos(p * Math.PI) * 0.24;
        isBraking = rawP > 0.32;
        turnBlinkRight = rawP < 0.85;
        roadVoltActive = busX > -6.5 && busX < -2.3;
        // Realistic suspension bump over RoadVolt + gentle brake nose-dive
        const bump = roadVoltActive ? Math.sin((busX + 6.5) * 2.8) * 0.025 : 0;
        const dive = isBraking ? Math.sin(Math.min(1, (rawP - 0.32) / 0.68) * Math.PI) * -0.028 : 0;
        busPitch = bump + dive;
        pidStateKey = 'arriving';
      } else if (cycle < 13.0) {
        // Phase 3: Docked at Bay 1 — Pneumatic curb-side kneel, Doors open, Commuter boards!
        const dockP = (cycle - 7.8) / 5.2;
        busX = 0.25;
        busZ = 1.08;
        busYaw = 0;
        isBraking = true;
        busPitch = 0;
        if (dockP < 0.16) {
          doorOpenAmount = smoothStep01(dockP / 0.16);
        } else if (dockP < 0.84) {
          doorOpenAmount = 1;
        } else {
          doorOpenAmount = 1 - smoothStep01((dockP - 0.84) / 0.16);
        }
        kneelDrop = doorOpenAmount * -0.065;
        kneelRoll = doorOpenAmount * -0.028;
        turnBlinkLeft = dockP > 0.86;
        pidStateKey = 'docked';
      } else {
        // Phase 4: Merge out & accelerate down corridor (+0.25 -> +32)
        const rawP = (cycle - 13.0) / 5.0;
        const p = rawP * rawP * (1.75 - 0.75 * rawP);
        busX = THREE.MathUtils.lerp(0.25, 32, p);
        const mergeP = smoothStep01(rawP * 2.4);
        busZ = THREE.MathUtils.lerp(1.08, 1.75, mergeP);
        busYaw = -Math.sin(mergeP * Math.PI) * 0.09;
        busSteer = rawP < 0.45 ? -Math.sin(mergeP * Math.PI) * 0.22 : 0;
        turnBlinkLeft = rawP < 0.35;
        busPitch = rawP < 0.22 ? 0.018 * Math.sin((rawP / 0.22) * Math.PI) : 0;
        pidStateKey = 'departed';
      }

      bus.group.position.set(busX, 0.025, busZ);
      bus.group.rotation.y = busYaw;
      bus.chassisTiltGroup.position.y = kneelDrop;
      bus.chassisTiltGroup.rotation.z = busPitch;
      bus.chassisTiltGroup.rotation.x = kneelRoll;
      bus.frontWheelPivots.forEach((pivot) => {
        pivot.rotation.y = busSteer;
      });

      // Animated sliding doors (curb side)
      bus.frontDoorLeft.position.x = 2.26 - doorOpenAmount * 0.48;
      bus.frontDoorRight.position.x = 2.84 + doorOpenAmount * 0.48;
      bus.rearDoorLeft.position.x = -0.24 - doorOpenAmount * 0.46;
      bus.rearDoorRight.position.x = 0.32 + doorOpenAmount * 0.46;

      // Turn indicator blinkers
      const blinkerOn = (turnBlinkRight || turnBlinkLeft) && Math.sin(simTime * 9.0) > 0;
      bus.turnSignalMats.forEach((m) => {
        m.emissiveIntensity = blinkerOn ? 2.4 : 0.12;
      });

      // Synchronized wheel spin
      const busDeltaX = busX - prevBusX;
      if (Math.abs(busDeltaX) < 12) {
        const rotDelta = -busDeltaX / 0.42;
        bus.wheels.forEach((w) => {
          w.rotation.z += rotDelta;
        });
      }
      prevBusX = busX;

      bus.brakeMats.forEach((m) => {
        m.emissiveIntensity = isBraking ? 2.2 : 0.65;
      });

      bus.passengers.forEach((pGroup, idx) => {
        pGroup.position.y = 1.06 + Math.sin(simTime * 3.0 + idx * 1.35) * 0.012;
      });

      // Commuter boarding animation synced with docked open doors
      let bpZ = 0.25;
      let bpStride = 0;
      if (cycle >= 8.2 && cycle < 12.2) {
        const boardP = (cycle - 8.2) / 4.0;
        if (boardP < 0.42) {
          bpZ = THREE.MathUtils.lerp(0.25, 1.28, smoothStep01(boardP / 0.42));
          bpStride = (boardP / 0.42) * Math.PI * 3;
        } else if (boardP < 0.58) {
          bpZ = 1.28;
        } else {
          bpZ = THREE.MathUtils.lerp(1.28, 0.25, smoothStep01((boardP - 0.58) / 0.42));
          bpStride = ((boardP - 0.58) / 0.42) * Math.PI * 3;
        }
      }
      station.boardingPerson.group.position.z = bpZ;
      station.boardingPerson.group.rotation.y = cycle >= 10.5 && cycle < 12.2 ? Math.PI : 0;
      station.boardingPerson.leftLeg.rotation.x = Math.sin(bpStride) * 0.38;
      station.boardingPerson.rightLeg.rotation.x = -Math.sin(bpStride) * 0.38;
      station.boardingPerson.leftArm.rotation.x = -Math.sin(bpStride) * 0.26;
      station.boardingPerson.rightArm.rotation.x = Math.sin(bpStride) * 0.26;

      // Waiting commuter glances between the PID display and approaching bus
      station.waitingPersonHead.rotation.y = Math.sin(simTime * 0.9) * 0.32;
      station.waitingPersonHead.rotation.x = 0.08 + Math.cos(simTime * 0.6) * 0.05;

      // RFID Scanner Waves & Pylon Beacon
      environment.rfidBeaconMat.emissiveIntensity = rfidActive ? 2.4 : 0.75;
      bus.rfidTagMat.emissiveIntensity = rfidActive ? 2.5 : 0.85;
      environment.rfidWaves.forEach((wave, idx) => {
        const waveT = (simTime * 1.45 + idx * 0.33) % 1;
        const scale = 0.7 + waveT * 4.4;
        wave.scale.setScalar(scale);
        wave.position.z = -0.18 + waveT * 1.95;
        const mat = wave.material as THREE.MeshBasicMaterial;
        mat.opacity = rfidActive ? (1 - waveT) * 0.8 : (1 - waveT) * 0.16;
      });

      // RoadVolt Speed-Breaker Kinetic Strip Glow
      environment.roadVoltStrips.forEach((mat) => {
        const targetGlow = roadVoltActive ? 2.4 : 0.28;
        mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, targetGlow, 10, rawDt);
      });

      // Station PID Screen State
      if (pidStateKey !== lastPidState) {
        lastPidState = pidStateKey;
        if (pidStateKey === 'rfid') {
          drawPidScreen(
            textures.pidCtx,
            textures.pidTexture,
            'RFID TAG DETECTED',
            '#34D399',
            'BUS 24A · ARRIVING IN 4s',
            '12.4W NET'
          );
          setPhaseText('RFID Locked · Bus 24A');
        } else if (pidStateKey === 'arriving') {
          drawPidScreen(
            textures.pidCtx,
            textures.pidTexture,
            'PULLING INTO BAY',
            '#FBBF24',
            'ROADVOLT ACTIVE · 12m',
            '13.8W PEAK'
          );
          setPhaseText('RoadVolt Active · Pulling In');
        } else if (pidStateKey === 'docked') {
          drawPidScreen(
            textures.pidCtx,
            textures.pidTexture,
            'BUS 24A AT STATION',
            '#10B981',
            'DOORS OPEN · BOARDING',
            '12.9W NET'
          );
          setPhaseText('Doors Open · Boarding Bay 1');
        } else if (pidStateKey === 'departed') {
          drawPidScreen(
            textures.pidCtx,
            textures.pidTexture,
            'BUS 24A DEPARTED',
            '#38BDF8',
            'NEXT EXPRESS: 6 MIN',
            '12.4W NET'
          );
          setPhaseText('Departing · Monitoring');
        } else {
          drawPidScreen(
            textures.pidCtx,
            textures.pidTexture,
            'BUS 24A EN ROUTE',
            '#38BDF8',
            'SCANNING RFID LOOP...',
            '12.4W NET'
          );
          setPhaseText('Bus 24A Approaching');
        }
      }

      // -----------------------------------------------------------------------
      // 5. OPPOSITE LANE TRAFFIC (2 COLORFUL STAGGERED EV CARS)
      // -----------------------------------------------------------------------
      const car1Cycle = (simTime * 0.85 + 9.21) % 10;
      const car1X = THREE.MathUtils.lerp(34, -34, car1Cycle / 10);
      carOrange.group.position.set(car1X, 0.025, 5.1);
      const car1Dx = car1X - prevCar1X;
      if (Math.abs(car1Dx) < 12) {
        const r = -car1Dx / 0.3;
        carOrange.wheels.forEach((w) => {
          w.rotation.z += r;
        });
      }
      prevCar1X = car1X;

      const car2Cycle = ((simTime + 4.8) * 0.78) % 10;
      const car2X = THREE.MathUtils.lerp(34, -34, car2Cycle / 10);
      carCobalt.group.position.set(car2X, 0.025, 5.1);
      const car2Dx = car2X - prevCar2X;
      if (Math.abs(car2Dx) < 12) {
        const r = -car2Dx / 0.3;
        carCobalt.wheels.forEach((w) => {
          w.rotation.z += r;
        });
      }
      prevCar2X = car2X;

      // -----------------------------------------------------------------------
      // 6. WALKING COMMUTER + STEPVOLT PIEZO FLOOR RESPONSE
      // -----------------------------------------------------------------------
      const walkPingPong = Math.sin(simTime * 0.92);
      const walkX = walkPingPong * 2.15;
      const walkDir = Math.cos(simTime * 0.92) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      station.walkingPerson.group.position.x = walkX;
      station.walkingPerson.group.rotation.y = walkDir;

      const stridePhase = simTime * 4.4;
      station.walkingPerson.leftLeg.rotation.x = Math.sin(stridePhase) * 0.48;
      station.walkingPerson.rightLeg.rotation.x = -Math.sin(stridePhase) * 0.48;
      station.walkingPerson.leftArm.rotation.x = -Math.sin(stridePhase) * 0.34;
      station.walkingPerson.rightArm.rotation.x = Math.sin(stridePhase) * 0.34;
      station.walkingPerson.group.position.y = 0.08 + Math.abs(Math.sin(stridePhase)) * 0.025;

      station.piezoTiles.forEach((tile) => {
        const dist = Math.abs(tile.mesh.position.x - walkX);
        const isStepped = dist < 0.58;
        const targetY = isStepped ? tile.baseY - 0.022 : tile.baseY;
        const targetEmissive = isStepped ? 1.9 : 0.24;
        tile.mesh.position.y = THREE.MathUtils.damp(tile.mesh.position.y, targetY, 16, rawDt);
        tile.mat.emissiveIntensity = THREE.MathUtils.damp(
          tile.mat.emissiveIntensity,
          targetEmissive,
          12,
          rawDt
        );
      });

      // Strolling Sidewalk Commuters
      environment.sidewalkWalkers.forEach((walker) => {
        const arg = simTime * walker.speed + walker.phase;
        const offset = Math.sin(arg) * walker.rangeX;
        const dir = Math.cos(arg) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        const stride = simTime * 3.8 + walker.phase;
        walker.model.group.position.x = walker.baseX + offset;
        walker.model.group.position.y = 0.18 + Math.abs(Math.sin(stride)) * 0.02;
        walker.model.group.rotation.y = dir;
        walker.model.leftLeg.rotation.x = Math.sin(stride) * 0.4;
        walker.model.rightLeg.rotation.x = -Math.sin(stride) * 0.4;
        walker.model.leftArm.rotation.x = -Math.sin(stride) * 0.28;
        walker.model.rightArm.rotation.x = Math.sin(stride) * 0.28;
      });

      // -----------------------------------------------------------------------
      // 7. WI-FI HOTSPOT RINGS & ENERGY FLOW ORBS
      // -----------------------------------------------------------------------
      station.wifiRings.forEach((ring, idx) => {
        const wt = (simTime * 0.65 + idx * 0.33) % 1;
        ring.scale.setScalar(1 + wt * 6.5);
        ring.position.y = 4.06 + wt * 0.25;
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - wt) * 0.52;
      });

      station.energyOrbs.forEach((orb) => {
        if (isPlayingRef.current && !isTabHidden) {
          orb.t = (orb.t + rawDt * 0.42) % 1;
        }
        const u = orb.t;
        if (orb.lane === 'solar') {
          orb.mesh.position.set(
            THREE.MathUtils.lerp(0.85, 3.6, u),
            THREE.MathUtils.lerp(3.5, 0.85, u),
            THREE.MathUtils.lerp(-0.1, -0.58, u)
          );
        } else if (orb.lane === 'piezo') {
          orb.mesh.position.set(
            THREE.MathUtils.lerp(walkX, 3.6, u),
            0.12 + Math.sin(u * Math.PI) * 0.45 + u * 0.55,
            THREE.MathUtils.lerp(1.08, -0.58, u)
          );
        } else {
          orb.mesh.visible = roadVoltActive || u < 0.7;
          orb.mesh.position.set(
            THREE.MathUtils.lerp(-4.8, 3.6, u),
            0.1 + Math.sin(u * Math.PI) * 0.5 + u * 0.6,
            THREE.MathUtils.lerp(3.4, -0.58, u)
          );
        }
      });

      station.batteryBars.forEach((barMat, bIdx) => {
        const pulse = 0.65 + Math.sin(simTime * 2.5 - bIdx * 0.7) * 0.35;
        barMat.emissiveIntensity = pulse;
      });

      // -----------------------------------------------------------------------
      // 8. SMOOTH DAMPED CAMERA PRESET INTERPOLATION
      // -----------------------------------------------------------------------
      if (cameraTransitionRef.current.active) {
        _camGoalPos.copy(cameraTransitionRef.current.pos);
        _camGoalTarget.copy(cameraTransitionRef.current.target);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 5.5, rawDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 5.5, rawDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 5.5, rawDt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 5.5, rawDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 5.5, rawDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 5.5, rawDt);

        if (
          camera.position.distanceTo(_camGoalPos) < 0.04 &&
          controls.target.distanceTo(_camGoalTarget) < 0.04
        ) {
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controls.removeEventListener('start', onControlStart);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      textures.dispose();
      envTarget.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material) {
            mesh.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className="w-full h-[360px] sm:h-[440px] md:h-[500px] lg:h-[580px] rounded-2xl bg-[#14171C] text-white border border-neutral-800 flex flex-col items-center justify-center p-6 text-center space-y-2">
        <span className="font-mono text-xs text-amber-400 font-bold">SOLVEXIS SMART STATION 3D SCENE</span>
        <p className="text-sm text-neutral-300 max-w-md">
          Interactive WebGL rendering is unavailable on this browser environment. Explore the Interactive Lab for full interactive schematics.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      id="hero-3d-station-viewport"
      className={
        isFallbackFullscreen
          ? 'fixed inset-0 z-[9999] w-screen h-screen overflow-hidden bg-[#CDE7FB] select-none'
          : isFullscreen
          ? 'relative w-full h-full overflow-hidden bg-[#CDE7FB] select-none'
          : 'relative w-full h-[360px] sm:h-[440px] md:h-[500px] lg:h-[580px] rounded-2xl overflow-hidden border border-[#CBD5E1] shadow-2xl bg-[#CDE7FB] select-none'
      }
    >
      {/* Dedicated isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Scene Phase & SunTrack Status (Zero pulsing dots) */}
      <div className="pointer-events-none absolute top-2.5 sm:top-3.5 left-2.5 sm:left-3.5 right-2.5 sm:right-auto flex flex-wrap items-center gap-2 z-10">
        <div
          className="max-w-full px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-white/25 text-white font-mono text-[10px] sm:text-[11px] font-semibold tracking-wide shadow-sm truncate"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
        >
          <span className="hidden sm:inline">Solvexis Smart Station 3D Corridor</span>
          <span className="sm:hidden">Solvexis 3D</span>
          <span className="mx-1.5 sm:mx-2 text-slate-400">·</span>
          <span className="text-emerald-300">{livePhase}</span>
          <span className="mx-1.5 sm:mx-2 text-slate-400">·</span>
          <span className={trackerStatus === 'Slewing' ? 'text-amber-300' : 'text-sky-300'}>
            SunTrack: {trackerStatus}
          </span>
        </div>
      </div>

      {/* Exit Fullscreen Quick Button (shown only while expanded in fullscreen) */}
      {isFullscreen && (
        <button
          id="hero-3d-exit-fullscreen-top"
          onClick={handleToggleFullscreen}
          className="absolute top-3.5 right-3.5 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 text-white hover:text-amber-300 font-mono text-[11px] font-bold cursor-pointer shadow-sm transition-colors"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
          aria-label="Exit fullscreen 3D view"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Exit Fullscreen</span>
        </button>
      )}

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion, Zero backdrop-blur) */}
      <div className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center w-[96%] max-w-[780px]">
        <button
          id="hero-3d-dock-toggle"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 sm:mb-1.5 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-t-lg rounded-b-md text-[10px] font-mono font-bold text-white border border-white/20 cursor-pointer transition-colors"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
          aria-expanded={!dockCollapsed}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3 text-amber-300" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3 text-amber-300" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        <div
          className={`w-full transition-all duration-200 ease-out overflow-hidden ${
            dockCollapsed ? 'max-h-0 opacity-0 pointer-events-none' : 'max-h-56 opacity-100'
          }`}
        >
          <div
            className="w-full rounded-xl border border-white/20 px-2 sm:px-2.5 py-1.5 sm:py-2 shadow-lg flex flex-wrap items-center justify-between gap-1.5 sm:gap-2"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.90)' }}
          >
            {/* Camera View Presets */}
            <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Camera views">
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 pl-1 pr-1">
                <Camera className="w-3 h-3 text-emerald-400" />
              </span>
              {CAMERA_PRESETS.map((preset) => {
                const isActive = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    id={`hero-cam-${preset.id}`}
                    onClick={() => handleSelectPreset(preset)}
                    className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-[10px] sm:text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {preset.id === 'district' && <Building2 className="w-3 h-3" />}
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Sun Time-of-Day Selector (drives Real SunTrack alignment) & Playback */}
            <div className="flex items-center gap-1.5 ml-auto flex-wrap">
              <div
                className="inline-flex items-center rounded-md bg-slate-800/90 p-0.5 gap-0.5"
                role="group"
                aria-label="Sun position time of day"
              >
                {(
                  [
                    { id: 'morning', label: 'AM', Icon: Sunrise, title: 'Morning Sun (East)' },
                    { id: 'noon', label: 'Noon', Icon: Sun, title: 'Midday Sun (Overhead)' },
                    { id: 'golden', label: 'PM', Icon: Sunset, title: 'Golden Hour (West)' },
                  ] as const
                ).map(({ id, label, Icon, title }) => {
                  const active = timeOfDay === id;
                  return (
                    <button
                      key={id}
                      id={`hero-sun-${id}`}
                      onClick={() => setTimeOfDay(id)}
                      title={title}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-amber-200/80 hover:text-white hover:bg-slate-700'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                id="hero-3d-play-toggle"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-mono font-bold cursor-pointer transition-colors"
                aria-label={isPlaying ? 'Pause 3D animation' : 'Play 3D animation'}
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                id="hero-3d-reset-cam"
                onClick={() => handleSelectPreset(CAMERA_PRESETS[0])}
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer transition-colors"
                title="Reset camera angle"
                aria-label="Reset camera angle"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                id="hero-3d-fullscreen-toggle"
                onClick={handleToggleFullscreen}
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-emerald-300 cursor-pointer transition-colors"
                title={isFullscreen ? 'Exit fullscreen' : 'View fullscreen'}
                aria-label={isFullscreen ? 'Exit fullscreen 3D scene' : 'Open 3D scene in fullscreen'}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
