import * as THREE from 'three';
import { HeroTextures } from './textures';

export interface StationHandles {
  group: THREE.Group;
  solarAzimuthPivot: THREE.Group;
  solarTiltPivot: THREE.Group;
  actuatorCylinder: THREE.Group;
  actuatorRod: THREE.Mesh;
  ldrStatusMat: THREE.MeshStandardMaterial;
  piezoTiles: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseY: number; glow: number }[];
  pidMat: THREE.MeshStandardMaterial;
  batteryBars: THREE.MeshStandardMaterial[];
  wifiRings: THREE.Mesh[];
  canopyStripMat: THREE.MeshStandardMaterial;
  energyOrbs: { mesh: THREE.Mesh; lane: 'solar' | 'piezo' | 'road'; t: number }[];
  walkingPerson: {
    group: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
  };
  boardingPerson: {
    group: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
  };
  sittingPerson: THREE.Group;
  waitingPersonHead: THREE.Group;
}

export interface BusHandles {
  group: THREE.Group;
  chassisTiltGroup: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  brakeMats: THREE.MeshStandardMaterial[];
  turnSignalMats: THREE.MeshStandardMaterial[];
  rfidTagMat: THREE.MeshStandardMaterial;
  headlightCones: THREE.Mesh[];
  frontDoorLeft: THREE.Mesh;
  frontDoorRight: THREE.Mesh;
  rearDoorLeft: THREE.Mesh;
  rearDoorRight: THREE.Mesh;
  hvacFan: THREE.Group;
  shadowPlane: THREE.Mesh;
}

export interface CarHandles {
  group: THREE.Group;
  wheels: THREE.Group[];
  shadowPlane: THREE.Mesh;
}

export interface EnvironmentHandles {
  group: THREE.Group;
  rfidWaves: THREE.Mesh[];
  rfidBeaconMat: THREE.MeshStandardMaterial;
  roadVoltStrips: THREE.MeshStandardMaterial[];
  crosswalkBeaconMats: THREE.MeshStandardMaterial[];
  buildingWindowMats: THREE.MeshStandardMaterial[];
  hvacFans: THREE.Group[];
  clouds: { group: THREE.Group; speed: number; baseX: number; baseY: number }[];
  trees: { group: THREE.Group; phase: number }[];
  sunGroup: THREE.Group;
  sunBeams: THREE.Mesh[];
  lampGlowMats: THREE.MeshStandardMaterial[];
}

function createRoundedBoxShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function createSedanProfileShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Ground clearance baseline at y=0.22, total length -1.90 (front) to +1.88 (rear)
  s.moveTo(-1.82, 0.24);
  s.lineTo(-1.88, 0.44);
  s.quadraticCurveTo(-1.84, 0.66, -1.52, 0.72);
  s.lineTo(-0.88, 0.78);
  s.lineTo(-0.32, 1.24);
  s.quadraticCurveTo(0.15, 1.32, 0.68, 1.24);
  s.lineTo(1.38, 0.86);
  s.lineTo(1.82, 0.76);
  s.quadraticCurveTo(1.9, 0.56, 1.85, 0.28);
  s.lineTo(1.52, 0.24);
  s.closePath();
  return s;
}

function createDetailedWheel(
  radius: number,
  width: number,
  rimRadius: number,
  caliperColor: number,
  spokeAccent: number
): { steerPivot: THREE.Group; spinGroup: THREE.Group } {
  const steerPivot = new THREE.Group();
  const spinGroup = new THREE.Group();
  steerPivot.add(spinGroup);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.86, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85 });
  const spokeMat = new THREE.MeshStandardMaterial({ color: spokeAccent, roughness: 0.26, metalness: 0.72 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.35, metalness: 0.4 });

  // Outer tire barrel + beveled sidewall shoulders
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  spinGroup.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.015, 18), rimMat);
  rim.rotation.x = Math.PI / 2;
  spinGroup.add(rim);

  // Inner ventilated brake rotor disc
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(rimRadius * 0.74, rimRadius * 0.74, width * 0.4, 16),
    rotorMat
  );
  rotor.rotation.x = Math.PI / 2;
  spinGroup.add(rotor);

  // 5-spoke machined alloy star
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(rimRadius * 1.72, radius * 0.12, width + 0.025),
      spokeMat
    );
    spoke.rotation.z = angle;
    spinGroup.add(spoke);
  }

  const hubCap = new THREE.Mesh(
    new THREE.CylinderGeometry(rimRadius * 0.28, rimRadius * 0.28, width + 0.04, 12),
    rimMat
  );
  hubCap.rotation.x = Math.PI / 2;
  spinGroup.add(hubCap);

  // Fixed non-spinning brake caliper mounted to steerPivot
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(rimRadius * 0.42, rimRadius * 0.62, width * 0.56),
    caliperMat
  );
  caliper.position.set(rimRadius * 0.52, rimRadius * 0.16, 0);
  steerPivot.add(caliper);

  return { steerPivot, spinGroup };
}

function createPersonModel(
  shirtColor: number,
  pantsColor: number,
  skinColor: number,
  backpackColor?: number
): {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
} {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.78, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.48, 6, 10), pantsMat);
    legMesh.position.y = -0.34;
    legMesh.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), shoeMat);
    shoe.position.set(0, -0.73, 0.05);
    shoe.castShadow = true;
    legPivot.add(legMesh, shoe);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);
  group.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 8, 12), shirtMat);
  torso.scale.set(1.05, 1, 0.74);
  torso.position.y = 1.06;
  torso.castShadow = true;
  group.add(torso);

  if (backpackColor !== undefined) {
    const packMat = new THREE.MeshStandardMaterial({ color: backpackColor, roughness: 0.7, metalness: 0.08 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), packMat);
    pack.position.set(0, 1.08, -0.17);
    pack.castShadow = true;
    group.add(pack);
  }

  const makeArm = (xOff: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOff, 1.24, 0);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.36, 6, 8), shirtMat);
    armMesh.position.y = -0.22;
    armMesh.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skinMat);
    hand.position.y = -0.45;
    armPivot.add(armMesh, hand);
    return armPivot;
  };

  const leftArm = makeArm(-0.24);
  const rightArm = makeArm(0.24);
  group.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.52, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 0.02, -0.015);
  hair.rotation.x = -0.18;
  headGroup.add(head, hair);
  group.add(headGroup);

  return { group, leftLeg, rightLeg, leftArm, rightArm, headGroup };
}

function createParkedBicycle(frameColor: number): THREE.Group {
  const bike = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.25, metalness: 0.7 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 });

  [-0.52, 0.52].forEach((wx) => {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 20), tireMat);
    wheel.position.set(wx, 0.36, 0);
    bike.add(wheel);
  });

  const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), frameMat);
  bar1.rotation.z = Math.PI / 2;
  bar1.position.set(0, 0.62, 0);
  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.48, 8), frameMat);
  seatPost.position.set(-0.22, 0.58, 0);
  seatPost.rotation.z = 0.22;
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.65, 8), frameMat);
  fork.position.set(0.4, 0.62, 0);
  fork.rotation.z = 0.28;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), metalMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.32, 0.92, 0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.12), tireMat);
  seat.position.set(-0.26, 0.83, 0);

  bike.add(bar1, seatPost, fork, handle, seat);
  return bike;
}

interface BuildingSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  floors: number;
  style: 'office' | 'brick';
  accentColor: number;
  hasSolarRoof?: boolean;
  hasSpire?: boolean;
  faceFront?: boolean;
}

function createRealisticBuilding(
  spec: BuildingSpec,
  textures: HeroTextures,
  windowMats: THREE.MeshStandardMaterial[],
  hvacFans: THREE.Group[]
): THREE.Group {
  const bGroup = new THREE.Group();
  bGroup.position.set(spec.x, 0, spec.z);

  const floorHeight = 2.1;
  const groundH = 2.6;
  const upperH = spec.floors * floorHeight;

  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.style === 'office' ? 0x334155 : 0x57534e,
    roughness: 0.6,
    metalness: 0.35,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: spec.style === 'office' ? 0xcbd5e1 : 0xd6d3d1,
    roughness: 0.78,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.42,
    metalness: 0.3,
  });

  // 1. Concrete Foundation Plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.35, 0.26, spec.depth + 0.35),
    trimMat
  );
  plinth.position.y = 0.13;
  plinth.receiveShadow = true;
  bGroup.add(plinth);

  // 2. Ground-Floor Commercial Retail Podium
  const retailMat = new THREE.MeshStandardMaterial({
    map: textures.buildingRetail,
    emissive: 0xffe8b3,
    emissiveMap: textures.buildingRetail,
    emissiveIntensity: 0.22,
    roughness: 0.35,
    metalness: 0.25,
  });
  windowMats.push(retailMat);

  const groundCore = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.96, groundH, spec.depth * 0.96),
    [trimMat, trimMat, concreteMat, concreteMat, retailMat, retailMat]
  );
  groundCore.position.y = 0.26 + groundH / 2;
  groundCore.castShadow = true;
  groundCore.receiveShadow = true;
  bGroup.add(groundCore);

  // Ground-floor awning / entrance canopy facing the street
  const frontSign = spec.faceFront === false ? -1 : 1;
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.88, 0.14, 0.85),
    accentMat
  );
  awning.position.set(0, groundH + 0.08, frontSign * (spec.depth * 0.48 + 0.35));
  awning.castShadow = true;
  bGroup.add(awning);

  // Structural corner columns on ground podium
  const colPositions = [
    [-spec.width * 0.47, spec.depth * 0.47],
    [spec.width * 0.47, spec.depth * 0.47],
    [-spec.width * 0.47, -spec.depth * 0.47],
    [spec.width * 0.47, -spec.depth * 0.47],
  ];
  colPositions.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, groundH + 0.12, 0.36), concreteMat);
    col.position.set(cx, 0.26 + groundH / 2, cz);
    bGroup.add(col);
  });

  // 3. Upper Stories Main Tower with cloned scaled UV repeats
  const baseTex = spec.style === 'office' ? textures.buildingOffice : textures.buildingBrick;
  const baseEmissive =
    spec.style === 'office' ? textures.buildingOfficeEmissive : textures.buildingBrickEmissive;

  const wallMat = new THREE.MeshStandardMaterial({
    map: baseTex,
    emissive: 0xffffff,
    emissiveMap: baseEmissive,
    emissiveIntensity: 0.2,
    roughness: spec.style === 'office' ? 0.32 : 0.65,
    metalness: spec.style === 'office' ? 0.42 : 0.1,
  });
  windowMats.push(wallMat);

  const upperTower = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width, upperH, spec.depth),
    [wallMat, wallMat, concreteMat, concreteMat, wallMat, wallMat]
  );
  upperTower.position.y = 0.26 + groundH + upperH / 2;
  upperTower.castShadow = true;
  upperTower.receiveShadow = true;
  bGroup.add(upperTower);

  // Projecting horizontal architectural cornice + recessed parapet
  const corniceY = 0.26 + groundH + upperH;
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.42, 0.28, spec.depth + 0.42),
    concreteMat
  );
  cornice.position.y = corniceY + 0.14;
  cornice.castShadow = true;
  bGroup.add(cornice);

  // Roof parapet rim + dark tar membrane
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.12, 0.48, spec.depth + 0.12),
    trimMat
  );
  parapet.position.y = corniceY + 0.42;
  bGroup.add(parapet);

  const roofDeck = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width - 0.3, 0.52, spec.depth - 0.3),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
  );
  roofDeck.position.y = corniceY + 0.42;
  bGroup.add(roofDeck);

  // 4. Stepped Setback / Elevator Penthouse + HVAC Chiller Units
  const roofTopY = corniceY + 0.68;
  const penthouse = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.42, 1.35, spec.depth * 0.42),
    concreteMat
  );
  penthouse.position.set(-spec.width * 0.18, roofTopY + 0.67, -spec.depth * 0.12);
  penthouse.castShadow = true;
  bGroup.add(penthouse);

  // Accent fascia band on penthouse
  const pentTrim = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.44, 0.2, spec.depth * 0.44),
    accentMat
  );
  pentTrim.position.set(-spec.width * 0.18, roofTopY + 1.24, -spec.depth * 0.12);
  bGroup.add(pentTrim);

  // HVAC unit with spinning top fan
  const hvacBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.9), trimMat);
  hvacBox.position.set(spec.width * 0.22, roofTopY + 0.32, spec.depth * 0.14);
  bGroup.add(hvacBox);

  const fanGroup = new THREE.Group();
  fanGroup.position.set(spec.width * 0.22, roofTopY + 0.67, spec.depth * 0.14);
  const fanBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.12), concreteMat);
  const fanBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.62), concreteMat);
  fanGroup.add(fanBlade1, fanBlade2);
  bGroup.add(fanGroup);
  hvacFans.push(fanGroup);

  // Optional Eco-Building Rooftop Solar Array
  if (spec.hasSolarRoof) {
    const pvRack = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.44, 0.06, spec.depth * 0.34),
      new THREE.MeshStandardMaterial({ map: textures.solar, roughness: 0.2, metalness: 0.45 })
    );
    pvRack.position.set(spec.width * 0.16, roofTopY + 0.28, -spec.depth * 0.2);
    pvRack.rotation.x = 0.28;
    bGroup.add(pvRack);
  }

  // Optional Communication Spire
  if (spec.hasSpire) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 3.2, 8), concreteMat);
    mast.position.set(-spec.width * 0.18, roofTopY + 2.8, -spec.depth * 0.12);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xf43f5e,
        emissiveIntensity: 1.4,
      })
    );
    beacon.position.set(-spec.width * 0.18, roofTopY + 4.42, -spec.depth * 0.12);
    bGroup.add(mast, beacon);
  }

  return bGroup;
}

export function buildBusStation(textures: HeroTextures, isSoftwareGl: boolean): StationHandles {
  const group = new THREE.Group();
  group.position.set(0, 0.18, -2.4);

  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    roughness: 0.32,
    metalness: 0.78,
  });
  const brushedAluminumMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.24,
    metalness: 0.86,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.008,
  });
  const accentEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    roughness: 0.35,
    metalness: 0.4,
    emissive: 0x059669,
    emissiveIntensity: 0.25,
  });
  const teakMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.58,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.9,
    ior: 1.5,
    thickness: 0.15,
    depthWrite: false,
  });

  // 1. Concrete Platform Apron
  const padMesh = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.04, 3.35),
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.86,
      metalness: 0.04,
      bumpMap: textures.sidewalkBump,
      bumpScale: 0.018,
    })
  );
  padMesh.position.set(0, 0.02, 0);
  padMesh.receiveShadow = true;
  group.add(padMesh);

  // Protective Architectural Steel Safety Bollards with Reflective Amber Collars at Shelter Flanks
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.72 });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  [-4.2, 4.2].forEach((bx) => {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.92, 12), bollardMat);
    bollard.position.set(bx, 0.46, 1.38);
    bollard.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.12, 12), reflectorMat);
    band.position.set(bx, 0.78, 1.38);
    group.add(bollard, band);
  });

  // 2. StepVolt Piezoelectric Kinetic Floor Tiles (6 tiles across boarding zone)
  const piezoTiles: StationHandles['piezoTiles'] = [];
  for (let i = 0; i < 6; i++) {
    const px = -2.3 + i * 0.92;
    const pz = 1.08;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.03, 0.84), steelDarkMat);
    tray.position.set(px, 0.04, pz);
    group.add(tray);

    const tileMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      roughness: 0.26,
      metalness: 0.38,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.24,
    });
    const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.76), tileMat);
    const baseY = 0.062;
    tileMesh.position.set(px, baseY, pz);
    tileMesh.receiveShadow = true;
    group.add(tileMesh);
    piezoTiles.push({ mesh: tileMesh, mat: tileMat, baseY, glow: 0.24 });
  }

  // 3. Structural Architectural Columns + Diagonal Bracing Gussets
  const columnXs = [-3.6, 0, 3.6];
  columnXs.forEach((cx) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(cx, 0.04, -1.12);

    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), brushedAluminumMat);
    basePlate.position.y = 0.03;
    colGroup.add(basePlate);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.02, 0.24), steelDarkMat);
    post.position.y = 1.52;
    post.castShadow = true;
    post.receiveShadow = true;
    colGroup.add(post);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.7, 0.255), accentEmeraldMat);
    trim.position.y = 1.5;
    colGroup.add(trim);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 2.75), steelDarkMat);
    arm.position.set(0, 2.98, 1.12);
    arm.rotation.x = -0.055;
    arm.castShadow = true;
    colGroup.add(arm);

    // Angled steel tension strut under arm
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.15), brushedAluminumMat);
    strut.position.set(0, 2.52, 0.5);
    strut.rotation.x = -0.72;
    colGroup.add(strut);

    group.add(colGroup);
  });

  // 4. Sculpted Roof Canopy + Warm Timber Soffit Slats + Illuminated Textured Fascia
  const canopyFrame = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.11, 2.95), steelDarkMat);
  canopyFrame.position.set(0, 3.1, 0.08);
  canopyFrame.rotation.x = -0.055;
  canopyFrame.castShadow = true;
  group.add(canopyFrame);

  // Warm architectural teak ceiling slats underneath
  for (let s = 0; s < 5; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.03, 0.24), teakMat);
    slat.position.set(0, 3.03, -0.78 + s * 0.42);
    slat.rotation.x = -0.055;
    group.add(slat);
  }

  const canopyGlass = new THREE.Mesh(new THREE.BoxGeometry(8.15, 0.05, 2.6), glassMat);
  canopyGlass.position.set(0, 3.15, 0.08);
  canopyGlass.rotation.x = -0.055;
  canopyGlass.renderOrder = 2;
  group.add(canopyGlass);

  const canopyStripMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const canopyStrip = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.035, 0.08), canopyStripMat);
  canopyStrip.position.set(0, 3.01, 0.92);
  group.add(canopyStrip);

  // Textured Station Name Fascia Sign
  const fasciaHousing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.48, 0.16), steelDarkMat);
  fasciaHousing.position.set(-0.95, 3.3, 1.44);
  fasciaHousing.castShadow = true;
  const fasciaSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.65, 0.4),
    new THREE.MeshStandardMaterial({
      map: textures.stationFascia,
      emissive: 0xffffff,
      emissiveMap: textures.stationFascia,
      emissiveIntensity: 0.42,
      roughness: 0.24,
    })
  );
  fasciaSign.position.set(-0.95, 3.3, 1.525);
  group.add(fasciaHousing, fasciaSign);

  // 5. Rear Architectural Glass Panels + Aluminum Mullion Frames + Spider Point Clamps
  [-1.8, 1.8].forEach((gx) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.35, 2.42, 0.05), glassMat);
    panel.position.set(gx, 1.48, -1.1);
    panel.renderOrder = 2;
    group.add(panel);

    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.42, 0.09), steelDarkMat);
    mullion.position.set(gx, 1.48, -1.1);
    group.add(mullion);

    // 4 machined stainless glass spider point-clamps per bay
    [
      [gx - 1.48, 2.45],
      [gx + 1.48, 2.45],
      [gx - 1.48, 0.55],
      [gx + 1.48, 0.55],
    ].forEach(([cx, cy]) => {
      const clamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.08, 10),
        brushedAluminumMat
      );
      clamp.rotation.x = Math.PI / 2;
      clamp.position.set(cx, cy, -1.09);
      group.add(clamp);
    });
  });

  // Route Map Display (left bay)
  const mapHousing = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.18, 0.12), steelDarkMat);
  mapHousing.position.set(-1.8, 1.54, -1.0);
  mapHousing.castShadow = true;
  const mapFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.08, 1.04),
    new THREE.MeshStandardMaterial({
      map: textures.routeMap,
      emissive: 0xffffff,
      emissiveMap: textures.routeMap,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  mapFace.position.set(-1.8, 1.54, -0.935);
  group.add(mapHousing, mapFace);

  // 6. Solvexis Smart Station Live PID Screen (right bay)
  const pidHousing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.26, 0.16), steelDarkMat);
  pidHousing.position.set(1.8, 1.62, -0.96);
  pidHousing.castShadow = true;

  const pidMat = new THREE.MeshStandardMaterial({
    map: textures.pidTexture,
    emissive: 0xffffff,
    emissiveMap: textures.pidTexture,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const pidScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 1.1), pidMat);
  pidScreen.position.set(1.8, 1.62, -0.875);
  group.add(pidHousing, pidScreen);

  // 7. Ergonomic Teak Bench
  const benchGroup = new THREE.Group();
  benchGroup.position.set(-1.55, 0.04, -0.45);
  [-0.95, 0, 0.95].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.48), steelDarkMat);
    leg.position.set(lx, 0.22, 0);
    leg.castShadow = true;
    benchGroup.add(leg);
  });
  for (let s = 0; s < 4; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.05, 0.1), teakMat);
    slat.position.set(0, 0.46, -0.18 + s * 0.12);
    slat.castShadow = true;
    benchGroup.add(slat);
  }
  group.add(benchGroup);

  // 8. REAL SUNTRACK DUAL-AXIS SOLAR TRACKER (Pedestal + Yaw Ring + Tilt Gimbal + Linear Actuator + LDR Quad-Sensor)
  const trackerOrigin = new THREE.Group();
  trackerOrigin.position.set(0.85, 3.2, -0.08);
  group.add(trackerOrigin);

  // Heavy Bolted Steel Pedestal + Slewing Gear Collar
  const pedestalFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.12, 16),
    steelDarkMat
  );
  pedestalFoot.position.y = 0.06;
  const pedestalCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 0.38, 16),
    brushedAluminumMat
  );
  pedestalCol.position.y = 0.28;
  trackerOrigin.add(pedestalFoot, pedestalCol);

  // Azimuth Yaw Rotating Turret
  const solarAzimuthPivot = new THREE.Group();
  solarAzimuthPivot.position.set(0, 0.48, 0);
  trackerOrigin.add(solarAzimuthPivot);

  const yawGearRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.09, 20),
    steelDarkMat
  );
  solarAzimuthPivot.add(yawGearRing);

  // U-Bracket Yoke Ears
  [-0.22, 0.22].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.16), brushedAluminumMat);
    ear.position.set(ex, 0.16, 0);
    solarAzimuthPivot.add(ear);
  });

  // Tilt Elevation Pivot
  const solarTiltPivot = new THREE.Group();
  solarTiltPivot.position.set(0, 0.28, 0);
  solarAzimuthPivot.add(solarTiltPivot);

  // Horizontal Gimbal Axle Shaft
  const axleShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.62, 12),
    steelDarkMat
  );
  axleShaft.rotation.z = Math.PI / 2;
  solarTiltPivot.add(axleShaft);

  // Dual Solar Array Frame + Extruded Aluminum Trim
  const spineRail = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.08, 0.14), brushedAluminumMat);
  solarTiltPivot.add(spineRail);

  [-1.25, 1.25].forEach((px) => {
    const panelBacking = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.06, 1.7), brushedAluminumMat);
    panelBacking.position.set(px, 0.045, 0);
    panelBacking.castShadow = true;
    solarTiltPivot.add(panelBacking);

    const cells = new THREE.Mesh(
      new THREE.PlaneGeometry(2.12, 1.58),
      new THREE.MeshPhysicalMaterial({
        map: textures.solar,
        roughness: 0.16,
        metalness: 0.35,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08,
      })
    );
    cells.rotation.x = -Math.PI / 2;
    cells.position.set(px, 0.078, 0);
    solarTiltPivot.add(cells);
  });

  // LDR Quad-Photodiode Sensor Mast on Panel Corner (glows Amber while slewing, Emerald when locked)
  const ldrMast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.24, 8), steelDarkMat);
  ldrMast.position.set(2.25, 0.18, 0.72);
  const ldrCross1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.02), brushedAluminumMat);
  ldrCross1.position.set(2.25, 0.3, 0.72);
  const ldrCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.14), brushedAluminumMat);
  ldrCross2.position.set(2.25, 0.3, 0.72);
  const ldrStatusMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const ldrLed = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), ldrStatusMat);
  ldrLed.position.set(2.25, 0.35, 0.72);
  solarTiltPivot.add(ldrMast, ldrCross1, ldrCross2, ldrLed);

  // Telescoping Linear Actuator connecting Azimuth Collar to Tilt Arm
  const actuatorCylinder = new THREE.Group();
  actuatorCylinder.position.set(0, -0.02, -0.26);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 10), steelDarkMat);
  barrel.position.y = 0.21;
  actuatorCylinder.add(barrel);
  const actuatorRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.44, 10),
    brushedAluminumMat
  );
  actuatorRod.position.y = 0.42;
  actuatorCylinder.add(actuatorRod);
  solarAzimuthPivot.add(actuatorCylinder);

  // Small Fixed-Tilt Reference PV Panel on Left Canopy Wing (contrasts fixed angle vs SunTrack!)
  const fixedMount = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), steelDarkMat);
  fixedMount.position.set(-2.95, 3.24, -0.25);
  const fixedPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.05, 0.78),
    new THREE.MeshStandardMaterial({ map: textures.solar, roughness: 0.24, metalness: 0.35 })
  );
  fixedPanel.position.set(-2.95, 3.38, -0.25);
  fixedPanel.rotation.x = 0.32; // permanently fixed static angle
  fixedPanel.castShadow = true;
  group.add(fixedMount, fixedPanel);

  // 9. Station Core Battery & Telemetry Cabinet (Right flank)
  const coreBox = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.38, 0.44), steelDarkMat);
  coreBox.position.set(3.6, 0.73, -0.58);
  coreBox.castShadow = true;
  group.add(coreBox);

  const coreFacePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 1.15, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
  );
  coreFacePlate.position.set(3.6, 0.75, -0.35);
  group.add(coreFacePlate);

  const batteryBars: THREE.MeshStandardMaterial[] = [];
  for (let b = 0; b < 4; b++) {
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.03), barMat);
    bar.position.set(3.6, 0.45 + b * 0.15, -0.325);
    group.add(bar);
    batteryBars.push(barMat);
  }

  // 10. ESP8266 2.4 GHz Local Wi-Fi Mast + Signal Rings
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.05, 10), brushedAluminumMat);
  mast.position.set(3.6, 3.52, -0.95);
  const mastTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.078, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    })
  );
  mastTip.position.set(3.6, 4.06, -0.95);
  group.add(mast, mastTip);

  const wifiRings: THREE.Mesh[] = [];
  for (let r = 0; r < 3; r++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(3.6, 4.06, -0.95);
    group.add(ring);
    wifiRings.push(ring);
  }

  // 11. Animated Energy Flow Orbs (Solar -> Battery, Piezo -> Battery, RoadVolt -> Battery)
  const energyOrbs: StationHandles['energyOrbs'] = [];
  for (let i = 0; i < 4; i++) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    group.add(orb);
    energyOrbs.push({ mesh: orb, lane: 'solar', t: i * 0.25 });
  }
  for (let i = 0; i < 3; i++) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    group.add(orb);
    energyOrbs.push({ mesh: orb, lane: 'piezo', t: i * 0.33 });
  }
  for (let i = 0; i < 3; i++) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    group.add(orb);
    energyOrbs.push({ mesh: orb, lane: 'road', t: i * 0.33 });
  }

  // 12. Commuters
  const walkingPerson = createPersonModel(0xf59e0b, 0x1e3a8a, 0xd99b72, 0x0f766e);
  walkingPerson.group.position.set(-2.3, 0.08, 1.08);
  walkingPerson.group.rotation.y = Math.PI / 2;
  group.add(walkingPerson.group);

  const sittingModel = createPersonModel(0xec4899, 0x334155, 0xc6865c);
  sittingModel.group.position.set(-1.55, 0.2, -0.45);
  sittingModel.leftLeg.rotation.x = -Math.PI / 2.2;
  sittingModel.rightLeg.rotation.x = -Math.PI / 2.2;
  // Glowing smartphone connecting to Solvexis Smart Station Wi-Fi
  const phone = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 1.1 })
  );
  phone.position.set(0.14, 1.02, 0.26);
  phone.rotation.x = -0.5;
  sittingModel.group.add(phone);
  group.add(sittingModel.group);

  const boardingPerson = createPersonModel(0x0ea5e9, 0x1e293b, 0xe0ac82, 0xf59e0b);
  boardingPerson.group.position.set(1.75, 0.08, 0.25);
  boardingPerson.group.rotation.y = 0;
  group.add(boardingPerson.group);

  // Commuter inspecting the live PID screen before boarding
  const waitingPerson = createPersonModel(0x6366f1, 0x0f172a, 0xd99b72);
  waitingPerson.group.position.set(2.55, 0.08, -0.32);
  waitingPerson.group.rotation.y = Math.PI * 0.82;
  group.add(waitingPerson.group);

  return {
    group,
    solarAzimuthPivot,
    solarTiltPivot,
    actuatorCylinder,
    actuatorRod,
    ldrStatusMat,
    piezoTiles,
    pidMat,
    batteryBars,
    wifiRings,
    canopyStripMat,
    energyOrbs,
    walkingPerson,
    boardingPerson,
    sittingPerson: sittingModel.group,
    waitingPersonHead: waitingPerson.headGroup,
  };
}

export function buildSmartBus(textures: HeroTextures, isSoftwareGl: boolean): BusHandles {
  const group = new THREE.Group();
  const chassisTiltGroup = new THREE.Group();
  group.add(chassisTiltGroup);

  const tealMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d9488,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const liveryMat = new THREE.MeshPhysicalMaterial({
    map: textures.busLivery,
    roughness: 0.24,
    metalness: 0.25,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
  });
  const whiteUpperMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const amberTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.3,
    metalness: 0.28,
  });
  const skyAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.3,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.62,
    metalness: 0.28,
  });
  const windowMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.72 : 0.64,
  });

  // 1. Lower Sculpted Chassis + Vibrant Livery Side Cladding
  const lowerShape = createRoundedBoxShape(7.9, 1.18, 0.24);
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 2.2,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  lowerGeo.center();
  const lowerBody = new THREE.Mesh(lowerGeo, tealMat);
  lowerBody.position.set(0, 1.02, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  chassisTiltGroup.add(lowerBody);

  // Full-length colorful livery side graphic panels
  [-1.186, 1.186].forEach((sideZ) => {
    const liveryPlate = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.06), liveryMat);
    liveryPlate.position.set(-0.04, 1.02, sideZ);
    liveryPlate.rotation.y = sideZ < 0 ? Math.PI : 0;
    chassisTiltGroup.add(liveryPlate);
  });

  // 2. Upper Cabin Roof & Window Framing
  const upperShape = createRoundedBoxShape(7.65, 1.34, 0.22);
  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 2.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  upperGeo.center();
  const upperBody = new THREE.Mesh(upperGeo, whiteUpperMat);
  upperBody.position.set(-0.08, 2.2, 0);
  upperBody.castShadow = true;
  chassisTiltGroup.add(upperBody);

  // Vivid Roofline Emerald + Gold Accent Stripe
  const roofRibbon = new THREE.Mesh(new THREE.BoxGeometry(7.55, 0.13, 2.26), skyAccentMat);
  roofRibbon.position.set(-0.08, 2.74, 0);
  chassisTiltGroup.add(roofRibbon);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(8.02, 0.13, 2.38), amberTrimMat);
  belt.position.set(0, 1.56, 0);
  chassisTiltGroup.add(belt);

  // Bumpers + Front Grille
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 2.32), darkTrimMat);
  frontBumper.position.set(3.96, 0.56, 0);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 2.32), darkTrimMat);
  rearBumper.position.set(-3.96, 0.56, 0);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 1.2), darkTrimMat);
  grille.position.set(4.04, 0.78, 0);
  chassisTiltGroup.add(frontBumper, rearBumper, grille);

  // Dark Wheel Arch Flanges over the 4 wheels
  [
    [2.38, 0.54, -1.16],
    [2.38, 0.54, 1.16],
    [-2.35, 0.54, -1.16],
    [-2.35, 0.54, 1.16],
  ].forEach(([ax, ay, az]) => {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.52, 0.12), darkTrimMat);
    arch.position.set(ax, ay, az);
    chassisTiltGroup.add(arch);
  });

  // 3. Interior Seats + Warm Cabin Ceiling Light Strip (visible through panoramic glazing!)
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 });
  for (let s = 0; s < 5; s++) {
    [-0.65, 0.65].forEach((sz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.58, 0.44), seatMat);
      seat.position.set(-2.6 + s * 1.15, 1.85, sz);
      chassisTiltGroup.add(seat);
    });
  }
  const interiorLightBar = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.04, 0.24),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  interiorLightBar.position.set(-0.2, 2.52, 0);
  chassisTiltGroup.add(interiorLightBar);

  // 4. Panoramic Windshield + Twin Wipers + Side Windows with Pillars
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 1.98), windowMat);
  windshield.position.set(3.81, 2.16, 0);
  windshield.rotation.z = 0.09;
  chassisTiltGroup.add(windshield);

  [-0.45, 0.45].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.03), darkTrimMat);
    wiper.position.set(3.87, 1.85, wz);
    wiper.rotation.x = 0.25;
    chassisTiltGroup.add(wiper);
  });

  // Far-side windows (z = +1.13)
  for (let w = 0; w < 4; w++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.88, 0.06), windowMat);
    win.position.set(-2.45 + w * 1.64, 2.18, 1.13);
    chassisTiltGroup.add(win);
  }

  // Curb-side windows (z = -1.13) leaving doorway bays clear
  [-2.55, -0.82, 0.82].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.88, 0.06), windowMat);
    win.position.set(wx, 2.18, -1.13);
    chassisTiltGroup.add(win);
  });

  // Animated Sliding Boarding Doors on Curb Side (z = -1.15)
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.72,
  });
  const frontDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.92, 0.07), doorGlassMat);
  frontDoorLeft.position.set(2.26, 1.48, -1.16);
  const frontDoorRight = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.92, 0.07), doorGlassMat);
  frontDoorRight.position.set(2.84, 1.48, -1.16);

  const rearDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.92, 0.07), doorGlassMat);
  rearDoorLeft.position.set(-0.24, 1.48, -1.16);
  const rearDoorRight = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.92, 0.07), doorGlassMat);
  rearDoorRight.position.set(0.32, 1.48, -1.16);

  chassisTiltGroup.add(frontDoorLeft, frontDoorRight, rearDoorLeft, rearDoorRight);

  // 5. Digital LED Destination Headers (Front, Curb Side, Rear)
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.busSign,
    emissive: 0xffffff,
    emissiveMap: textures.busSign,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.36), signMat);
  frontSign.rotation.y = Math.PI / 2;
  frontSign.position.set(3.9, 2.74, 0);
  chassisTiltGroup.add(frontSign);

  const sideSign = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.32), signMat);
  sideSign.rotation.y = Math.PI;
  sideSign.position.set(0.35, 2.74, -1.145);
  chassisTiltGroup.add(sideSign);

  // 6. Roof EV Battery & HVAC Pod + Spinning Fan + Rooftop Solar Strip
  const roofPod = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 1.62), darkTrimMat);
  roofPod.position.set(-0.35, 3.01, 0);
  roofPod.castShadow = true;
  const roofSolar = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.38),
    new THREE.MeshStandardMaterial({ map: textures.solar, roughness: 0.18, metalness: 0.4 })
  );
  roofSolar.rotation.x = -Math.PI / 2;
  roofSolar.position.set(-0.35, 3.16, 0);

  const hvacFan = new THREE.Group();
  hvacFan.position.set(1.25, 3.17, 0);
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.1), whiteUpperMat);
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.55), whiteUpperMat);
  hvacFan.add(f1, f2);
  chassisTiltGroup.add(roofPod, roofSolar, hvacFan);

  // 7. RFID Passive Tag Transponder Unit on Nose
  const rfidTagMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const rfidTag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.44), rfidTagMat);
  rfidTag.position.set(4.01, 1.14, -0.72);
  chassisTiltGroup.add(rfidTag);

  // 8. Headlights + Volumetric Cones + Blinking Turn Indicators
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 1.5,
  });
  const headlightCones: THREE.Mesh[] = [];
  const turnSignalMats: THREE.MeshStandardMaterial[] = [];

  [-0.82, 0.82].forEach((lz) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.34), headlightMat);
    lamp.position.set(4.04, 0.86, lz);
    chassisTiltGroup.add(lamp);

    const coneGeo = new THREE.ConeGeometry(0.65, 3.4, 16, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.rotation.z = Math.PI / 2;
    cone.position.set(5.72, 0.72, lz);
    chassisTiltGroup.add(cone);
    headlightCones.push(cone);
  });

  // Curb-side turn indicators (front & rear)
  [3.98, -3.98].forEach((tx) => {
    const tMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.15,
    });
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.14), tMat);
    ind.position.set(tx, 1.05, -1.14);
    chassisTiltGroup.add(ind);
    turnSignalMats.push(tMat);
  });

  // 9. Tail / Brake Lights
  const brakeMats: THREE.MeshStandardMaterial[] = [];
  [-0.84, 0.84].forEach((lz) => {
    const brakeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.7,
    });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.32), brakeMat);
    tail.position.set(-4.04, 0.96, lz);
    chassisTiltGroup.add(tail);
    brakeMats.push(brakeMat);
  });

  // 10. Side Mirrors
  [-1.26, 1.26].forEach((mz) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.2), darkTrimMat);
    arm.position.set(3.82, 2.05, mz);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.14), darkTrimMat);
    mirror.position.set(3.96, 1.94, mz * 1.05);
    chassisTiltGroup.add(arm, mirror);
  });

  // 11. 4 Articulated Detailed Alloy Wheels + Rotors & Calipers (mounted on `group` so chassis tilts on suspension!)
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelCoords: [number, number, number, boolean][] = [
    [2.38, 0.42, -1.06, true],
    [2.38, 0.42, 1.06, true],
    [-2.35, 0.42, -1.06, false],
    [-2.35, 0.42, 1.06, false],
  ];

  wheelCoords.forEach(([wx, wy, wz, isFront]) => {
    const { steerPivot, spinGroup } = createDetailedWheel(0.42, 0.28, 0.26, 0xe11d48, 0xf59e0b);
    steerPivot.position.set(wx, wy, wz);
    group.add(steerPivot);
    wheels.push(spinGroup);
    if (isFront) {
      frontWheelPivots.push(steerPivot);
    }
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 3.3),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.02, 0);
  group.add(shadowPlane);

  return {
    group,
    chassisTiltGroup,
    wheels,
    frontWheelPivots,
    brakeMats,
    turnSignalMats,
    rfidTagMat,
    headlightCones,
    frontDoorLeft,
    frontDoorRight,
    rearDoorLeft,
    rearDoorRight,
    hvacFan,
    shadowPlane,
  };
}

export function buildCityCar(textures: HeroTextures, bodyColor: number): CarHandles {
  const group = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.18,
    metalness: 0.5,
    clearcoat: 0.94,
    clearcoatRoughness: 0.07,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.26,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 });

  // Sculpted fastback EV silhouette extruded laterally
  const profileGeo = new THREE.ExtrudeGeometry(createSedanProfileShape(), {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  profileGeo.translate(0, 0, -0.77);
  const bodyMesh = new THREE.Mesh(profileGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Dark panoramic greenhouse cabin glass inlay
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.44, 1.42), glassMat);
  cabinGlass.position.set(0.18, 1.01, 0);
  group.add(cabinGlass);

  // Sloped front windshield glass pane
  const frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.38), glassMat);
  frontWindshield.position.set(-0.58, 1.0, 0);
  frontWindshield.rotation.z = -0.85;
  group.add(frontWindshield);

  // Rear fastback glass slope
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.36), glassMat);
  rearGlass.position.set(1.02, 1.02, 0);
  rearGlass.rotation.z = 0.98;
  group.add(rearGlass);

  // Aerodynamic side mirrors & lower rocker trim
  [-0.84, 0.84].forEach((mz) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.14), trimMat);
    mirror.position.set(-0.55, 0.85, mz);
    group.add(mirror);
  });

  const rocker = new THREE.Mesh(new THREE.BoxGeometry(3.74, 0.14, 1.62), trimMat);
  rocker.position.set(0, 0.25, 0);
  group.add(rocker);

  // Headlights (-X front) & Taillight LED bar (+X rear)
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 1.25 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.95 });
  [-0.56, 0.56].forEach((lz) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.28), headMat);
    h.position.set(-1.86, 0.56, lz);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.34), tailMat);
    t.position.set(1.86, 0.62, lz);
    group.add(h, t);
  });

  const wheels: THREE.Group[] = [];
  [
    [-1.12, 0.3, -0.82],
    [-1.12, 0.3, 0.82],
    [1.14, 0.3, -0.82],
    [1.14, 0.3, 0.82],
  ].forEach(([wx, wy, wz]) => {
    const { steerPivot, spinGroup } = createDetailedWheel(0.3, 0.21, 0.19, 0x0ea5e9, 0xcbd5e1);
    steerPivot.position.set(wx, wy, wz);
    group.add(steerPivot);
    wheels.push(spinGroup);
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  return { group, wheels, shadowPlane };
}

function createTree(scale: number, foliageTint: number): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d3b1b, roughness: 0.92, metalness: 0.02 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: foliageTint, roughness: 0.76, metalness: 0.02 });
  const leafMat2 = new THREE.MeshStandardMaterial({
    color: new THREE.Color(foliageTint).offsetHSL(0.03, 0.06, 0.08),
    roughness: 0.72,
    metalness: 0.02,
  });
  const leafMat3 = new THREE.MeshStandardMaterial({
    color: new THREE.Color(foliageTint).offsetHSL(-0.02, 0.04, -0.05),
    roughness: 0.8,
    metalness: 0.02,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.24, 1.85, 8), trunkMat);
  trunk.position.y = 0.92;
  trunk.castShadow = true;
  tree.add(trunk);

  // Forked upper boughs
  const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.95, 7), trunkMat);
  branchL.position.set(-0.28, 1.82, 0.1);
  branchL.rotation.z = 0.48;
  const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.9, 7), trunkMat);
  branchR.position.set(0.28, 1.78, -0.1);
  branchR.rotation.z = -0.45;
  tree.add(branchL, branchR);

  const crowns: [number, number, number, number, THREE.MeshStandardMaterial][] = [
    [0, 2.52, 0, 1.06, leafMat1],
    [0.58, 2.18, 0.34, 0.78, leafMat2],
    [-0.54, 2.24, -0.3, 0.74, leafMat2],
    [0.24, 2.68, -0.36, 0.68, leafMat3],
    [-0.32, 2.02, 0.42, 0.66, leafMat3],
  ];
  crowns.forEach(([cx, cy, cz, rad, mat]) => {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), mat);
    c.position.set(cx, cy, cz);
    c.castShadow = true;
    tree.add(c);
  });

  tree.scale.setScalar(scale);
  return tree;
}

export function buildEnvironment(textures: HeroTextures): EnvironmentHandles {
  const group = new THREE.Group();

  // 1. Expansive Ground Terrain extending seamlessly into fog (textured mown grass + bump)
  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    bumpMap: textures.grassBump,
    bumpScale: 0.055,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Rolling Distant Green Horizon Hills (prevents flat horizon void)
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x4b8744, roughness: 0.95 });
  const hillCoords: [number, number, number, number][] = [
    [-46, -54, 24, 9],
    [-12, -58, 30, 11],
    [28, -56, 26, 8.5],
    [56, -50, 22, 7.5],
  ];
  hillCoords.forEach(([hx, hz, rad, ht]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(rad, ht, 18), hillMat);
    hill.position.set(hx, ht / 2 - 1.2, hz);
    hill.scale.set(1.5, 1, 0.65);
    group.add(hill);
  });

  // 2. Main 2-Lane Asphalt Avenue (z = 0.0 to +6.8) with aggregate bump map
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.road,
    bumpMap: textures.roadBump,
    bumpScale: 0.018,
    roughness: 0.82,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(120, 6.8), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.03, 3.4);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Bus Bay Turnout Apron
  const bayMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8, metalness: 0.06 });
  const bayApron = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.04, 1.4), bayMat);
  bayApron.position.set(0, 0.025, 0.58);
  bayApron.receiveShadow = true;
  group.add(bayApron);

  // Pedestrian Zebra Crosswalk + Flashing Yellow Crosswalk Beacon Bollards
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.015, 0.58), stripeMat);
    stripe.position.set(9.8, 0.038, 0.8 + i * 1.05);
    stripe.receiveShadow = true;
    group.add(stripe);
  }

  const crosswalkBeaconMats: THREE.MeshStandardMaterial[] = [];
  [-0.25, 7.0].forEach((bz) => {
    const bollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.1, 1.15, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 })
    );
    bollard.position.set(9.8, 0.75, bz);
    bollard.castShadow = true;
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
    });
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.2, 10), beaconMat);
    tip.position.set(9.8, 1.28, bz);
    group.add(bollard, tip);
    crosswalkBeaconMats.push(beaconMat);
  });

  // 3. RoadVolt Speed-Breaker Kinetic Strips across Bus Approach Lane
  const roadVoltStrips: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.3,
      roughness: 0.35,
      metalness: 0.4,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.065, 2.75), stripMat);
    strip.position.set(-5.4 + i * 0.45, 0.045, 1.6);
    strip.castShadow = true;
    group.add(strip);
    roadVoltStrips.push(stripMat);
  }

  // 4. Paved Station Plaza Sidewalk (textured concrete pavers + joint bump) + Granite Curb + Tactile Safety Edge
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.025,
    roughness: 0.84,
    metalness: 0.04,
  });
  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(72, 0.18, 9.6), sidewalkMat);
  sidewalk.position.set(0, 0.09, -4.8);
  sidewalk.receiveShadow = true;
  group.add(sidewalk);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(72, 0.2, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 })
  );
  curb.position.set(0, 0.1, -0.02);
  group.add(curb);

  const tactileStrip = new THREE.Mesh(
    new THREE.BoxGeometry(19, 0.025, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.55, metalness: 0.1 })
  );
  tactileStrip.position.set(0, 0.19, -0.25);
  tactileStrip.receiveShadow = true;
  group.add(tactileStrip);

  const farSidewalk = new THREE.Mesh(new THREE.BoxGeometry(72, 0.18, 5.2), sidewalkMat);
  farSidewalk.position.set(0, 0.09, 9.4);
  farSidewalk.receiveShadow = true;
  group.add(farSidewalk);

  // 5. RFID Roadside Interrogation Pylon (-7.8, 0.18, -0.52)
  const pylonGroup = new THREE.Group();
  pylonGroup.position.set(-7.8, 0.18, -0.52);

  const pylonPost = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 2.4, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.78 })
  );
  pylonPost.position.y = 1.2;
  pylonPost.castShadow = true;
  pylonGroup.add(pylonPost);

  const rfidHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.68, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.6 })
  );
  rfidHead.position.y = 2.48;
  rfidHead.castShadow = true;
  pylonGroup.add(rfidHead);

  const rfidBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const rfidEmitterFace = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.05), rfidBeaconMat);
  rfidEmitterFace.position.set(0, 2.48, 0.23);
  pylonGroup.add(rfidEmitterFace);

  const pylonDome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), rfidBeaconMat);
  pylonDome.position.set(0, 2.88, 0);
  pylonGroup.add(pylonDome);
  group.add(pylonGroup);

  const rfidWaves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.34, 28), waveMat);
    wave.position.set(-7.8, 2.48, -0.18);
    wave.rotation.x = 0.25;
    group.add(wave);
    rfidWaves.push(wave);
  }

  // 6. Transit Departure Totem + Steel Bike Rack & Parked Colorful Bicycles + Smart Bins
  const totemGroup = new THREE.Group();
  totemGroup.position.set(6.2, 0.18, -0.65);
  const totemBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 2.75, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.72 })
  );
  totemBody.position.y = 1.38;
  totemBody.castShadow = true;
  const totemCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.57, 0.42, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
  );
  totemCap.position.y = 2.55;
  totemGroup.add(totemBody, totemCap);
  group.add(totemGroup);

  // Steel Bike Rack + 2 Parked Bicycles
  const bikeRackGroup = new THREE.Group();
  bikeRackGroup.position.set(-6.0, 0.18, -2.5);
  const rackMetal = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.8 });
  [-0.9, 0.1, 1.1].forEach((rx) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 16, Math.PI), rackMetal);
    hoop.position.set(rx, 0.1, 0);
    bikeRackGroup.add(hoop);
  });
  const bike1 = createParkedBicycle(0xef4444);
  bike1.position.set(-0.4, 0.02, 0.1);
  bike1.rotation.y = 0.08;
  const bike2 = createParkedBicycle(0x0ea5e9);
  bike2.position.set(0.6, 0.02, -0.06);
  bike2.rotation.y = -0.1;
  bikeRackGroup.add(bike1, bike2);
  group.add(bikeRackGroup);

  // Solar Streetlamps along North & South Sidewalks
  const lampGlowMats: THREE.MeshStandardMaterial[] = [];
  [-14.0, 7.6, 17.5].forEach((lx) => {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(lx, 0.18, -4.8);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.1, 4.6, 10),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 })
    );
    pole.position.y = 2.3;
    pole.castShadow = true;
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 1.38),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 })
    );
    arm.position.set(0, 4.55, 0.64);
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.4,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.46), glowMat);
    bulb.position.set(0, 4.48, 1.18);
    const miniPv = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.04, 0.44),
      new THREE.MeshStandardMaterial({ map: textures.solar, roughness: 0.2, metalness: 0.4 })
    );
    miniPv.position.set(0, 4.68, 0.08);
    miniPv.rotation.x = 0.22;

    lampGroup.add(pole, arm, bulb, miniPv);
    group.add(lampGroup);
    lampGlowMats.push(glowMat);
  });

  // 7. Boulevard Trees & Marigold Flower Planters (clear of foreground Station & City View cameras!)
  const trees: EnvironmentHandles['trees'] = [];
  const treeSpecs: [number, number, number, number][] = [
    [-11.8, -6.2, 1.12, 0x22c55e],
    [-6.4, -7.8, 0.96, 0x16a34a],
    [7.2, -7.2, 1.18, 0x10b981],
    [13.4, -6.5, 1.02, 0x4ade80],
    [-17.8, 11.4, 1.08, 0x16a34a],
    [18.2, 11.2, 1.12, 0x10b981],
  ];
  treeSpecs.forEach(([tx, tz, sc, col], idx) => {
    const t = createTree(sc, col);
    t.position.set(tx, 0.16, tz);
    group.add(t);
    trees.push({ group: t, phase: idx * 1.15 });
  });

  [-5.2, 5.2].forEach((px) => {
    const planter = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.42, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 })
    );
    planter.position.set(px, 0.39, -3.7);
    planter.castShadow = true;
    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.06, 0.76),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 })
    );
    soil.position.set(px, 0.59, -3.7);
    group.add(planter, soil);

    const bloomColors = [0xf59e0b, 0xf43f5e, 0xfbbf24, 0xec4899];
    for (let b = 0; b < 5; b++) {
      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 })
      );
      bush.position.set(px - 0.46 + b * 0.23, 0.72, -3.7 + (b % 2 === 0 ? 0.1 : -0.1));
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshStandardMaterial({ color: bloomColors[b % bloomColors.length], roughness: 0.5 })
      );
      flower.position.set(bush.position.x, 0.87, bush.position.z);
      group.add(bush, flower);
    }
  });

  // 8. REALISTIC MULTI-STORY URBAN BUILDINGS (North Plaza Row, Clear South Avenue Row >= z=21.5, & Skyline)
  const buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  const hvacFans: THREE.Group[] = [];

  const buildingSpecs: BuildingSpec[] = [
    // North Transit District (behind the bus station, framing the skyline & plaza)
    { x: -19.5, z: -15.5, width: 7.4, depth: 6.2, floors: 4, style: 'brick', accentColor: 0x0f766e, hasSolarRoof: true },
    { x: -9.8, z: -16.2, width: 8.2, depth: 6.8, floors: 6, style: 'office', accentColor: 0x0284c7, hasSolarRoof: true, hasSpire: true },
    { x: 0.2, z: -16.8, width: 8.8, depth: 6.5, floors: 5, style: 'office', accentColor: 0x10b981, hasSolarRoof: true },
    { x: 10.6, z: -15.8, width: 7.8, depth: 6.4, floors: 4, style: 'brick', accentColor: 0xf59e0b, hasSolarRoof: true },
    { x: 20.6, z: -16.2, width: 8.4, depth: 6.8, floors: 7, style: 'office', accentColor: 0x6366f1, hasSpire: true },

    // South Avenue Buildings (set back to z >= 21.8 so Station & City View cameras remain unobstructed)
    { x: -18.5, z: 21.8, width: 7.8, depth: 5.8, floors: 3, style: 'brick', accentColor: 0xe11d48, faceFront: false, hasSolarRoof: true },
    { x: -5.4, z: 22.4, width: 8.2, depth: 6.2, floors: 4, style: 'office', accentColor: 0x0ea5e9, faceFront: false },
    { x: 7.2, z: 22.0, width: 7.6, depth: 6.0, floors: 3, style: 'brick', accentColor: 0x059669, faceFront: false, hasSolarRoof: true },
    { x: 20.5, z: 22.2, width: 8.0, depth: 6.4, floors: 5, style: 'office', accentColor: 0xf97316, faceFront: false },

    // Deeper Second-Row City Towers
    { x: -26.0, z: -31.0, width: 9.2, depth: 7.4, floors: 8, style: 'office', accentColor: 0x0284c7 },
    { x: -12.5, z: -33.5, width: 10.0, depth: 7.6, floors: 10, style: 'office', accentColor: 0x10b981, hasSpire: true },
    { x: 3.5, z: -32.0, width: 9.4, depth: 7.2, floors: 9, style: 'brick', accentColor: 0xf59e0b },
    { x: 17.5, z: -34.0, width: 10.2, depth: 7.8, floors: 11, style: 'office', accentColor: 0x3b82f6, hasSpire: true },
    { x: 30.5, z: -30.5, width: 8.8, depth: 7.0, floors: 7, style: 'brick', accentColor: 0x0f766e },
  ];

  buildingSpecs.forEach((spec) => {
    const building = createRealisticBuilding(spec, textures, buildingWindowMats, hvacFans);
    group.add(building);
  });

  // 9. Stylized Multi-Puff Drifting Clouds
  const clouds: EnvironmentHandles['clouds'] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
  });
  const cloudPositions: [number, number, number, number][] = [
    [-22, 16.5, -24, 0.32],
    [1, 18.2, -28, 0.24],
    [22, 15.8, -22, 0.38],
  ];
  cloudPositions.forEach(([cx, cy, cz, spd]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(1.12, 12, 10), cloudMat);
    p2.position.set(1.3, -0.25, 0.1);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), cloudMat);
    p3.position.set(-1.2, -0.3, -0.1);
    cg.add(p1, p2, p3);
    cg.scale.set(1.5, 0.85, 0.95);
    group.add(cg);
    clouds.push({ group: cg, speed: spd, baseX: cx, baseY: cy });
  });

  // 10. Vibrant Sun Sphere, Volumetric Halo & Subtle Solar Light Beams
  const sunGroup = new THREE.Group();
  sunGroup.position.set(-16, 18, -26);
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.85, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.24, depthWrite: false })
  );
  sunGroup.add(sunCore, sunHalo);
  group.add(sunGroup);

  const sunBeams: THREE.Mesh[] = [];
  for (let b = 0; b < 2; b++) {
    const beamGeo = new THREE.CylinderGeometry(0.6 + b * 0.45, 3.2 + b * 1.1, 34, 16, 1, true);
    beamGeo.translate(0, -17, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: b === 0 ? 0xfef08a : 0xfbbf24,
      transparent: true,
      opacity: b === 0 ? 0.065 : 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0.85, 3.8, -2.4);
    group.add(beam);
    sunBeams.push(beam);
  }

  return {
    group,
    rfidWaves,
    rfidBeaconMat,
    roadVoltStrips,
    crosswalkBeaconMats,
    buildingWindowMats,
    hvacFans,
    clouds,
    trees,
    sunGroup,
    sunBeams,
    lampGlowMats,
  };
}
