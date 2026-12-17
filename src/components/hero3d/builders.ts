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
  passengers: THREE.Group[];
  shadowPlane: THREE.Mesh;
}

export interface CarHandles {
  group: THREE.Group;
  wheels: THREE.Group[];
  shadowPlane: THREE.Mesh;
}

export interface SidewalkWalkerHandle {
  model: {
    group: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    headGroup: THREE.Group;
  };
  baseX: number;
  baseZ: number;
  rangeX: number;
  speed: number;
  phase: number;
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
  sidewalkWalkers: SidewalkWalkerHandle[];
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
  backpackColor?: number,
  options?: { hairColor?: number; briefcaseColor?: number }
): {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
} {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.76, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.84, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options?.hairColor ?? 0x271911,
    roughness: 0.86,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.7 });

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
  if (options?.briefcaseColor !== undefined) {
    const caseMat = new THREE.MeshStandardMaterial({
      color: options.briefcaseColor,
      roughness: 0.48,
      metalness: 0.12,
    });
    const briefcase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.28), caseMat);
    briefcase.position.set(0.04, -0.54, 0.02);
    briefcase.castShadow = true;
    rightArm.add(briefcase);
  }
  group.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), skinMat);
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hair.position.set(0, 0.022, -0.016);
  hair.rotation.x = -0.22;

  const browTuft = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), hairMat);
  browTuft.scale.set(1.4, 0.55, 0.7);
  browTuft.position.set(0, 0.12, 0.11);

  [-0.052, 0.052].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eye.position.set(ex, 0.018, 0.146);
    headGroup.add(eye);
  });
  [-0.082, 0.082].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), cheekMat);
    cheek.scale.set(1, 0.65, 0.4);
    cheek.position.set(cx, -0.025, 0.132);
    headGroup.add(cheek);
  });

  headGroup.add(head, hair, browTuft);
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
  style: 'office' | 'brick' | 'blue';
  accentColor: number;
  hasSolarRoof?: boolean;
  hasSpire?: boolean;
  hasStripedAwning?: boolean;
  dualHvac?: boolean;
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

  const floorHeight = 2.05;
  const groundH = 2.55;
  const upperH = spec.floors * floorHeight;

  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.style === 'office' ? 0x334155 : spec.style === 'blue' ? 0x64748b : 0x7c2d12,
    roughness: 0.55,
    metalness: 0.25,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: spec.style === 'office' ? 0xf1f5f9 : spec.style === 'blue' ? 0xe2e8f0 : 0xede5dc,
    roughness: 0.72,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.42,
    metalness: 0.25,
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
  if (spec.hasStripedAwning) {
    const stripedMat = new THREE.MeshStandardMaterial({
      map: textures.awningStriped,
      roughness: 0.52,
    });
    const awningCount = 2;
    for (let a = 0; a < awningCount; a++) {
      const aw = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.38, 0.12, 0.92),
        stripedMat
      );
      aw.position.set(
        -spec.width * 0.24 + a * (spec.width * 0.48),
        groundH + 0.02,
        frontSign * (spec.depth * 0.48 + 0.36)
      );
      aw.rotation.x = frontSign * 0.28;
      aw.castShadow = true;
      bGroup.add(aw);
    }
  } else {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.88, 0.14, 0.85),
      accentMat
    );
    awning.position.set(0, groundH + 0.08, frontSign * (spec.depth * 0.48 + 0.35));
    awning.castShadow = true;
    bGroup.add(awning);
  }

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

  // 3. Upper Stories Main Tower
  const baseTex =
    spec.style === 'office'
      ? textures.buildingOffice
      : spec.style === 'blue'
      ? textures.buildingBlue
      : textures.buildingBrick;
  const baseEmissive =
    spec.style === 'office'
      ? textures.buildingOfficeEmissive
      : spec.style === 'blue'
      ? textures.buildingBlueEmissive
      : textures.buildingBrickEmissive;

  const wallMat = new THREE.MeshStandardMaterial({
    map: baseTex,
    emissive: 0xffffff,
    emissiveMap: baseEmissive,
    emissiveIntensity: 0.22,
    roughness: spec.style === 'office' ? 0.3 : 0.62,
    metalness: spec.style === 'office' ? 0.32 : 0.08,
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
    new THREE.BoxGeometry(spec.width + 0.44, 0.28, spec.depth + 0.44),
    concreteMat
  );
  cornice.position.y = corniceY + 0.14;
  cornice.castShadow = true;
  bGroup.add(cornice);

  // Roof parapet rim + dark tar membrane
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.12, 0.46, spec.depth + 0.12),
    concreteMat
  );
  parapet.position.y = corniceY + 0.41;
  bGroup.add(parapet);

  const roofDeck = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width - 0.3, 0.5, spec.depth - 0.3),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
  );
  roofDeck.position.y = corniceY + 0.41;
  bGroup.add(roofDeck);

  // 4. Stepped Setback / Elevator Penthouse + HVAC Chiller Units
  const roofTopY = corniceY + 0.66;
  if (!spec.dualHvac) {
    const penthouse = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.4, 1.25, spec.depth * 0.4),
      concreteMat
    );
    penthouse.position.set(-spec.width * 0.18, roofTopY + 0.62, -spec.depth * 0.1);
    penthouse.castShadow = true;
    bGroup.add(penthouse);

    const pentTrim = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.42, 0.18, spec.depth * 0.42),
      accentMat
    );
    pentTrim.position.set(-spec.width * 0.18, roofTopY + 1.15, -spec.depth * 0.1);
    bGroup.add(pentTrim);
  }

  // HVAC chiller unit(s) with spinning fan(s)
  if (spec.dualHvac) {
    const hvacHousing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.15, 1.3), concreteMat);
    hvacHousing.position.set(spec.width * 0.18, roofTopY + 0.55, 0.15);
    hvacHousing.castShadow = true;
    bGroup.add(hvacHousing);

    [-0.56, 0.56].forEach((fx) => {
      const fanRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16),
        trimMat
      );
      fanRing.rotation.x = Math.PI / 2;
      fanRing.position.set(spec.width * 0.18 + fx, roofTopY + 0.58, 0.82);
      bGroup.add(fanRing);

      const fanGroup = new THREE.Group();
      fanGroup.position.set(spec.width * 0.18 + fx, roofTopY + 0.58, 0.84);
      const fanBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.03), concreteMat);
      const fanBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.03), concreteMat);
      fanGroup.add(fanBlade1, fanBlade2);
      bGroup.add(fanGroup);
      hvacFans.push(fanGroup);
    });
  } else {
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
  }

  // Optional Eco-Building Rooftop Solar Array
  if (spec.hasSolarRoof) {
    const pvRack = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.44, 0.06, spec.depth * 0.34),
      new THREE.MeshStandardMaterial({ map: textures.solar, roughness: 0.2, metalness: 0.45 })
    );
    pvRack.position.set(
      spec.dualHvac ? -spec.width * 0.2 : spec.width * 0.16,
      roofTopY + 0.34,
      spec.dualHvac ? 0.25 : -spec.depth * 0.2
    );
    pvRack.rotation.x = 0.36;
    bGroup.add(pvRack);
  }

  // Optional Communication Spire
  if (spec.hasSpire) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 3.0, 8), concreteMat);
    mast.position.set(-spec.width * 0.18, roofTopY + 2.6, -spec.depth * 0.1);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xf43f5e,
        emissiveIntensity: 1.4,
      })
    );
    beacon.position.set(-spec.width * 0.18, roofTopY + 4.12, -spec.depth * 0.1);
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
    color: 0x34d399,
    roughness: 0.24,
    metalness: 0.35,
    emissive: 0x10b981,
    emissiveIntensity: 1.05,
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

  // 3. Structural Architectural Columns + Glowing Cyan-Emerald LED Accent Strips + Cantilever Arms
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

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.78, 0.27), accentEmeraldMat);
    trim.position.y = 1.52;
    colGroup.add(trim);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 2.75), steelDarkMat);
    arm.position.set(0, 2.98, 1.12);
    arm.rotation.x = -0.055;
    arm.castShadow = true;
    colGroup.add(arm);

    const armLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.68), accentEmeraldMat);
    armLed.position.set(0, 2.91, 1.12);
    armLed.rotation.x = -0.055;
    colGroup.add(armLed);

    // Angled steel tension strut under arm
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.15), brushedAluminumMat);
    strut.position.set(0, 2.52, 0.5);
    strut.rotation.x = -0.72;
    colGroup.add(strut);

    group.add(colGroup);
  });

  // 4. Sculpted Roof Canopy + Warm Timber Soffit Slats + Warm Amber Underside LED Glow + Textured Fascia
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
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const canopyStrip = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.06, 0.16), canopyStripMat);
  canopyStrip.position.set(0, 2.98, 1.38);
  group.add(canopyStrip);

  const canopyInnerStrip = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.04, 0.16), canopyStripMat);
  canopyInnerStrip.position.set(0, 3.01, 0.45);
  group.add(canopyInnerStrip);

  const canopyWarmLight = new THREE.PointLight(0xffa726, 1.7, 6.2, 1.8);
  canopyWarmLight.position.set(0, 2.75, -0.2);
  group.add(canopyWarmLight);

  // Textured Station Name Fascia Sign
  const fasciaHousing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.48, 0.16), steelDarkMat);
  fasciaHousing.position.set(-0.95, 3.36, 1.44);
  fasciaHousing.castShadow = true;
  const fasciaSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.65, 0.4),
    new THREE.MeshStandardMaterial({
      map: textures.stationFascia,
      emissive: 0xffffff,
      emissiveMap: textures.stationFascia,
      emissiveIntensity: 0.55,
      roughness: 0.24,
    })
  );
  fasciaSign.position.set(-0.95, 3.36, 1.525);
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

  // 9. Station Core Battery & Telemetry Cabinet + Glowing Green RFID Proximity Reader Kiosk (Right flank)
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

  // Illuminated Green RFID Proximity Reader Kiosk flanking right bay
  const rfidKiosk = new THREE.Group();
  rfidKiosk.position.set(3.98, 0.04, 0.42);
  rfidKiosk.rotation.y = 0.42;
  const kioskBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.36), steelDarkMat);
  kioskBase.position.y = 0.05;
  const kioskColumn = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.32, 0.24), steelDarkMat);
  kioskColumn.position.y = 0.72;
  kioskColumn.castShadow = true;
  const kioskScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.48),
    new THREE.MeshStandardMaterial({
      map: textures.rfidReaderScreen,
      emissive: 0xffffff,
      emissiveMap: textures.rfidReaderScreen,
      emissiveIntensity: 1.05,
      roughness: 0.2,
    })
  );
  kioskScreen.position.set(0, 1.02, 0.125);
  const kioskRim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.26), accentEmeraldMat);
  kioskRim.position.y = 1.39;
  rfidKiosk.add(kioskBase, kioskColumn, kioskScreen, kioskRim);
  group.add(rfidKiosk);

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
  const walkingPerson = createPersonModel(0xf59e0b, 0x1e3a8a, 0xd99b72, 0x0f766e, {
    hairColor: 0x3b2214,
  });
  walkingPerson.group.position.set(-2.3, 0.08, 1.08);
  walkingPerson.group.rotation.y = Math.PI / 2;
  group.add(walkingPerson.group);

  const sittingModel = createPersonModel(0xec4899, 0x334155, 0xc6865c, undefined, {
    hairColor: 0x5c3416,
  });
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

  const boardingPerson = createPersonModel(0x0ea5e9, 0x1e293b, 0xe0ac82, 0xf59e0b, {
    hairColor: 0xb45309,
  });
  boardingPerson.group.position.set(1.75, 0.08, 0.25);
  boardingPerson.group.rotation.y = 0;
  group.add(boardingPerson.group);

  // Commuter inspecting the live PID screen before boarding
  const waitingPerson = createPersonModel(0x6366f1, 0x0f172a, 0xd99b72, undefined, {
    hairColor: 0x18181b,
  });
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
    color: 0x93c5fd,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.28,
    depthWrite: false,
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

  // 2. Open-Window Upper Cabin Frame (Roof Crown + Rear Bulkhead + Side Window Pillars so interior & passengers shine!)
  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(7.82, 0.34, 2.3), whiteUpperMat);
  roofCrown.position.set(-0.08, 2.74, 0);
  roofCrown.castShadow = true;
  chassisTiltGroup.add(roofCrown);

  const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.22, 2.28), whiteUpperMat);
  lowerSill.position.set(-0.06, 1.69, 0);
  chassisTiltGroup.add(lowerSill);

  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.12, 2.26), whiteUpperMat);
  rearWall.position.set(-3.88, 2.18, 0);
  rearWall.castShadow = true;
  chassisTiltGroup.add(rearWall);

  // Warm illuminated interior cabin deck & ceiling light strip
  const interiorDeck = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.08, 1.98),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 })
  );
  interiorDeck.position.set(-0.15, 1.64, 0);
  chassisTiltGroup.add(interiorDeck);

  const interiorCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(7.35, 0.06, 2.02),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde68a, emissiveIntensity: 0.35 })
  );
  interiorCeiling.position.set(-0.15, 2.55, 0);
  chassisTiltGroup.add(interiorCeiling);

  // +Z Side Window Pillars
  [-3.68, -1.63, 0.01, 1.65, 3.3, 3.74].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.96, 0.14), whiteUpperMat);
    pillar.position.set(px, 2.18, 1.07);
    pillar.castShadow = true;
    chassisTiltGroup.add(pillar);
  });

  // Curb (-Z) Side Window Pillars framing doors & bays
  [-3.68, -1.68, 0.04, 1.68, 3.3, 3.74].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.96, 0.14), whiteUpperMat);
    pillar.position.set(px, 2.18, -1.07);
    pillar.castShadow = true;
    chassisTiltGroup.add(pillar);
  });

  // Vivid Roofline Accent Stripe + Amber Beltline
  const roofRibbon = new THREE.Mesh(new THREE.BoxGeometry(7.55, 0.13, 2.32), skyAccentMat);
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
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 1.24), darkTrimMat);
  grille.position.set(4.04, 0.84, 0);
  chassisTiltGroup.add(frontBumper, rearBumper, grille);

  // Circular Glowing Cyan RFID Emblem centered on Front Nose Grille
  const rfidBadgePlate = new THREE.Mesh(
    new THREE.CircleGeometry(0.25, 24),
    new THREE.MeshStandardMaterial({
      map: textures.rfidBadge,
      emissive: 0xffffff,
      emissiveMap: textures.rfidBadge,
      emissiveIntensity: 1.3,
      roughness: 0.18,
    })
  );
  rfidBadgePlate.rotation.y = Math.PI / 2;
  rfidBadgePlate.position.set(4.09, 1.14, 0);
  chassisTiltGroup.add(rfidBadgePlate);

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

  // 3. Ergonomic L-Shaped Interior Seats + Warm Cabin Light Strip + Driver + 7 Cheerful Seated Passengers
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 });
  const interiorLightBar = new THREE.Mesh(
    new THREE.BoxGeometry(6.6, 0.045, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );
  interiorLightBar.position.set(-0.15, 2.51, 0);
  chassisTiltGroup.add(interiorLightBar);

  // Subtle warm interior backdrop divider along bus centerline so window passengers pop clearly
  const centerAisleDivider = new THREE.Mesh(
    new THREE.BoxGeometry(6.9, 0.72, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 })
  );
  centerAisleDivider.position.set(-0.15, 1.98, 0.05);
  chassisTiltGroup.add(centerAisleDivider);

  // Bus Driver + Steering Wheel in Front Cabin
  const driverModel = createPersonModel(0x0284c7, 0x1e293b, 0xd99b72, undefined, {
    hairColor: 0x3b2214,
  });
  driverModel.group.position.set(3.22, 1.06, 0.46);
  driverModel.group.rotation.y = Math.PI * 0.42;
  driverModel.group.scale.setScalar(0.84);
  driverModel.leftLeg.rotation.x = -Math.PI / 2.2;
  driverModel.rightLeg.rotation.x = -Math.PI / 2.2;
  driverModel.leftArm.rotation.x = -0.78;
  driverModel.rightArm.rotation.x = -0.78;
  chassisTiltGroup.add(driverModel.group);

  const steeringRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 18), darkTrimMat);
  steeringRim.position.set(3.56, 1.95, 0.48);
  steeringRim.rotation.y = Math.PI / 2;
  steeringRim.rotation.x = -0.35;
  chassisTiltGroup.add(steeringRim);

  // 7 Seated Passengers + Slim L-Shaped Seat Cushions/Backrests Behind Them
  const passengers: THREE.Group[] = [];
  const passengerConfigs: [number, number, number, number, number][] = [
    [-2.95, 0.56, 0xf43f5e, 0xd99b72, 0x5c3416],
    [-2.3, 0.56, 0x10b981, 0xe0ac82, 0x271911],
    [-1.12, 0.56, 0xf59e0b, 0xc6865c, 0x3b2214],
    [-0.45, 0.56, 0xec4899, 0xe8be9e, 0xb45309],
    [0.52, 0.56, 0x38bdf8, 0xd99b72, 0x18181b],
    [1.18, 0.56, 0xfbbf24, 0xc6865c, 0x271911],
    [2.32, 0.56, 0xa855f7, 0xe0ac82, 0x5c3416],
  ];
  passengerConfigs.forEach(([px, pz, shirt, skin, hair]) => {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.4), seatMat);
    cushion.position.set(px + 0.04, 1.72, pz);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.4), seatMat);
    backrest.position.set(px - 0.16, 1.94, pz);
    chassisTiltGroup.add(cushion, backrest);

    const p = createPersonModel(shirt, 0x334155, skin, undefined, { hairColor: hair });
    p.group.position.set(px, 1.06, pz);
    p.group.rotation.y = Math.PI * 0.34;
    p.group.scale.setScalar(0.84);
    p.leftLeg.rotation.x = -Math.PI / 2.2;
    p.rightLeg.rotation.x = -Math.PI / 2.2;
    p.leftArm.rotation.x = -0.45;
    p.rightArm.rotation.x = -0.45;
    chassisTiltGroup.add(p.group);
    passengers.push(p.group);
  });

  // 4. Panoramic Windshield + Twin Wipers + Clear Side Windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.04, 2.02), windowMat);
  windshield.position.set(3.81, 2.18, 0);
  windshield.rotation.z = 0.08;
  windshield.renderOrder = 2;
  chassisTiltGroup.add(windshield);

  [-0.45, 0.45].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.03), darkTrimMat);
    wiper.position.set(3.87, 1.85, wz);
    wiper.rotation.x = 0.25;
    chassisTiltGroup.add(wiper);
  });

  // Far/camera-side panoramic windows (z = +1.13)
  [-2.66, -0.81, 0.83, 2.47].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.88, 0.04), windowMat);
    win.position.set(wx, 2.18, 1.13);
    win.renderOrder = 2;
    chassisTiltGroup.add(win);
  });

  // Curb-side windows (z = -1.13) leaving doorway bays clear
  [-2.68, -0.84, 0.86].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.88, 0.04), windowMat);
    win.position.set(wx, 2.18, -1.13);
    win.renderOrder = 2;
    chassisTiltGroup.add(win);
  });

  // Animated Sliding Boarding Doors on Curb Side (z = -1.15)
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.62,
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

  // 8. Headlights + Feathered Cyan Volumetric Cones + Blinking Turn Indicators
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xfef08a,
    emissiveIntensity: 1.5,
  });
  const headlightCones: THREE.Mesh[] = [];
  const turnSignalMats: THREE.MeshStandardMaterial[] = [];

  [-0.82, 0.82].forEach((lz) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.34), headlightMat);
    lamp.position.set(4.04, 0.86, lz);
    chassisTiltGroup.add(lamp);

    const coneGeo = new THREE.CylinderGeometry(0.14, 0.62, 4.0, 16, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      map: textures.headlightBeam,
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.rotation.z = Math.PI / 2 - 0.06;
    cone.position.set(6.05, 0.66, lz);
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

  // 11. 4 Articulated Detailed Alloy Wheels + Rotors & Calipers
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
    passengers,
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
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4621, roughness: 0.9, metalness: 0.02 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: foliageTint, roughness: 0.68, metalness: 0.02 });
  const leafMat2 = new THREE.MeshStandardMaterial({
    color: new THREE.Color(foliageTint).offsetHSL(0.025, 0.08, 0.09),
    roughness: 0.64,
    metalness: 0.02,
  });
  const leafMat3 = new THREE.MeshStandardMaterial({
    color: new THREE.Color(foliageTint).offsetHSL(-0.02, 0.04, -0.06),
    roughness: 0.72,
    metalness: 0.02,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 1.85, 10), trunkMat);
  trunk.position.y = 0.92;
  trunk.castShadow = true;
  tree.add(trunk);

  // Forked upper boughs
  const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.95, 8), trunkMat);
  branchL.position.set(-0.28, 1.82, 0.1);
  branchL.rotation.z = 0.48;
  const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.9, 8), trunkMat);
  branchR.position.set(0.28, 1.78, -0.1);
  branchR.rotation.z = -0.45;
  tree.add(branchL, branchR);

  const crowns: [number, number, number, number, THREE.MeshStandardMaterial][] = [
    [0, 2.58, 0, 1.1, leafMat1],
    [0.62, 2.22, 0.32, 0.82, leafMat2],
    [-0.58, 2.28, -0.28, 0.78, leafMat2],
    [0.24, 2.86, -0.34, 0.74, leafMat2],
    [-0.32, 2.08, 0.44, 0.7, leafMat3],
  ];
  crowns.forEach(([cx, cy, cz, rad, mat]) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 12), mat);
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

  // 3. RoadVolt Speed-Breaker Kinetic Pad across Bus Approach Lane
  const roadVoltStrips: THREE.MeshStandardMaterial[] = [];
  const padHousing = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.055, 2.9),
    new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.7, metalness: 0.2 })
  );
  padHousing.position.set(-4.85, 0.035, 1.6);
  padHousing.receiveShadow = true;
  group.add(padHousing);

  const padPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 2.74),
    new THREE.MeshStandardMaterial({ map: textures.roadVoltPad, roughness: 0.48, metalness: 0.15 })
  );
  padPlate.rotation.x = -Math.PI / 2;
  padPlate.position.set(-4.85, 0.064, 1.6);
  group.add(padPlate);

  for (let i = 0; i < 4; i++) {
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.35,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 2.45), stripMat);
    strip.position.set(-5.45 + i * 0.4, 0.068, 1.6);
    strip.castShadow = true;
    group.add(strip);
    roadVoltStrips.push(stripMat);
  }

  // 4. Paved Station Plaza Sidewalk (textured concrete pavers + joint bump) + Granite Curb + Continuous Tactile Safety Edge
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.025,
    roughness: 0.94,
    metalness: 0.02,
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
    new THREE.BoxGeometry(36, 0.025, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5, metalness: 0.08 })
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
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.9,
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
      color: 0x38bdf8,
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

  // 6. Transit Departure Totem with Glowing Screen + Steel Bike Rack & Parked Bicycles
  const totemGroup = new THREE.Group();
  totemGroup.position.set(6.15, 0.18, -0.58);
  totemGroup.rotation.y = 0.38;
  const totemBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 2.75, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.72 })
  );
  totemBody.position.y = 1.38;
  totemBody.castShadow = true;
  const totemCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.44, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 })
  );
  totemCap.position.y = 2.55;
  const totemScreenFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 1.34),
    new THREE.MeshStandardMaterial({
      map: textures.totemScreen,
      emissive: 0xffffff,
      emissiveMap: textures.totemScreen,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  totemScreenFace.position.set(0, 1.56, 0.145);
  totemGroup.add(totemBody, totemCap, totemScreenFace);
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
  [-11.5, 7.8, 17.5].forEach((lx) => {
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

  // 7. Boulevard Trees, Foreground Corner Shrubs & Marigold Flower Planters
  const trees: EnvironmentHandles['trees'] = [];
  const treeSpecs: [number, number, number, number][] = [
    [-19.5, -5.8, 1.15, 0x65c143],
    [-6.4, -7.8, 0.96, 0x5ab83e],
    [8.2, -5.6, 1.18, 0x6ac748],
    [14.2, -6.5, 1.02, 0x58b43b],
    [-17.8, 11.4, 1.08, 0x5ab83e],
    [18.2, 11.2, 1.12, 0x6ac748],
  ];
  treeSpecs.forEach(([tx, tz, sc, col], idx) => {
    const t = createTree(sc, col);
    t.position.set(tx, 0.16, tz);
    group.add(t);
    trees.push({ group: t, phase: idx * 1.15 });
  });

  // Foreground bottom-left decorative green shrubs along far sidewalk edge
  const fgBushMat1 = new THREE.MeshStandardMaterial({ color: 0x68c444, roughness: 0.72 });
  const fgBushMat2 = new THREE.MeshStandardMaterial({ color: 0x4ea334, roughness: 0.78 });
  [
    [-1.6, 7.65, 0.92],
    [-0.35, 8.1, 0.76],
  ].forEach(([bx, bz, bsc]) => {
    const bushGroup = new THREE.Group();
    bushGroup.position.set(bx, 0.18, bz);
    [
      [0, 0.45, 0, 0.62, fgBushMat1],
      [-0.42, 0.32, 0.18, 0.44, fgBushMat2],
      [0.38, 0.35, -0.14, 0.46, fgBushMat1],
    ].forEach(([cx, cy, cz, rad, mat]) => {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(rad as number, 14, 10),
        mat as THREE.MeshStandardMaterial
      );
      puff.position.set(cx as number, cy as number, cz as number);
      puff.castShadow = true;
      bushGroup.add(puff);
    });
    bushGroup.scale.setScalar(bsc);
    group.add(bushGroup);
  });

  // Raised Stone Planters with Bright Flowers (near brick cafe + right sidewalk next to totem)
  [
    [-14.2, -4.6],
    [5.2, -2.55],
  ].forEach(([px, pz]) => {
    const planter = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.42, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 })
    );
    planter.position.set(px, 0.39, pz);
    planter.castShadow = true;
    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.06, 0.76),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 })
    );
    soil.position.set(px, 0.59, pz);
    group.add(planter, soil);

    const bloomColors = [0xf59e0b, 0xf43f5e, 0xfbbf24, 0xec4899, 0x38bdf8];
    for (let b = 0; b < 5; b++) {
      const bush = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x4ea334, roughness: 0.75 })
      );
      bush.position.set(px - 0.46 + b * 0.23, 0.72, pz + (b % 2 === 0 ? 0.1 : -0.1));
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        new THREE.MeshStandardMaterial({ color: bloomColors[b % bloomColors.length], roughness: 0.5 })
      );
      flower.position.set(bush.position.x, 0.87, bush.position.z);
      group.add(bush, flower);
    }
  });

  // Lively Animated Sidewalk Commuters (left cafe stroll & right totem/crosswalk commuters)
  const sidewalkWalkers: SidewalkWalkerHandle[] = [];
  const walkerDefs: {
    x: number;
    z: number;
    rangeX: number;
    speed: number;
    phase: number;
    shirt: number;
    pants: number;
    skin: number;
    backpack?: number;
    hairColor?: number;
    briefcaseColor?: number;
  }[] = [
    {
      x: -11.4,
      z: -2.5,
      rangeX: 1.5,
      speed: 0.65,
      phase: 0.2,
      shirt: 0x38bdf8,
      pants: 0x1e293b,
      skin: 0xd99b72,
      backpack: 0xf59e0b,
      hairColor: 0x271911,
    },
    {
      x: -9.8,
      z: -1.8,
      rangeX: 1.2,
      speed: 0.72,
      phase: 2.6,
      shirt: 0xfacc15,
      pants: 0x0f766e,
      skin: 0xe0ac82,
      hairColor: 0x5c3416,
    },
    {
      x: 4.9,
      z: -1.1,
      rangeX: 0.9,
      speed: 0.68,
      phase: 1.1,
      shirt: 0xe11d48,
      pants: 0x334155,
      skin: 0xd99b72,
      hairColor: 0x3b2214,
    },
    {
      x: 7.45,
      z: -1.9,
      rangeX: 1.15,
      speed: 0.78,
      phase: 0.5,
      shirt: 0xf59e0b,
      pants: 0x1e3a8a,
      skin: 0xe0ac82,
      briefcaseColor: 0x92400e,
      hairColor: 0x271911,
    },
    {
      x: 9.0,
      z: -1.2,
      rangeX: 1.1,
      speed: 0.7,
      phase: 3.4,
      shirt: 0xf472b6,
      pants: 0x334155,
      skin: 0xe8be9e,
      hairColor: 0xf59e0b,
    },
  ];
  walkerDefs.forEach((w) => {
    const model = createPersonModel(w.shirt, w.pants, w.skin, w.backpack, {
      hairColor: w.hairColor,
      briefcaseColor: w.briefcaseColor,
    });
    model.group.position.set(w.x, 0.18, w.z);
    group.add(model.group);
    sidewalkWalkers.push({
      model,
      baseX: w.x,
      baseZ: w.z,
      rangeX: w.rangeX,
      speed: w.speed,
      phase: w.phase,
    });
  });

  // 8. REALISTIC MULTI-STORY URBAN BUILDINGS (North Plaza Row, Clear South Avenue Row >= z=21.5, & Skyline)
  const buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  const hvacFans: THREE.Group[] = [];

  const buildingSpecs: BuildingSpec[] = [
    // Far-left Blue Townhome + Striped-Awning Brick Corner Cafe + North Transit Skyline
    { x: -22.2, z: -13.6, width: 5.4, depth: 5.2, floors: 3, style: 'blue', accentColor: 0xe2e8f0 },
    {
      x: -16.0,
      z: -15.0,
      width: 6.2,
      depth: 5.8,
      floors: 3,
      style: 'brick',
      accentColor: 0xdc2626,
      hasSolarRoof: true,
      hasStripedAwning: true,
      dualHvac: true,
    },
    { x: -8.5, z: -16.0, width: 7.4, depth: 6.4, floors: 5, style: 'brick', accentColor: 0xf59e0b, hasSolarRoof: true },
    { x: 0.2, z: -16.8, width: 8.2, depth: 6.5, floors: 6, style: 'office', accentColor: 0x0284c7, hasSolarRoof: true },
    { x: 9.4, z: -15.8, width: 8.4, depth: 6.4, floors: 5, style: 'office', accentColor: 0x10b981, hasSolarRoof: true },
    { x: 18.8, z: -16.2, width: 7.6, depth: 6.4, floors: 5, style: 'brick', accentColor: 0xf59e0b, hasSpire: true },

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
    [-19, 10.8, -22, 0.32],
    [1, 14.5, -28, 0.24],
    [22, 13.0, -22, 0.38],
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
    sidewalkWalkers,
    sunGroup,
    sunBeams,
    lampGlowMats,
  };
}
