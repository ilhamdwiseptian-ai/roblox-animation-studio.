import * as THREE from 'three';
import {
  AnimationActionId,
  CharacterProfile,
  EnvironmentPresetId,
  FacialExpressionId,
  LightingMood,
  SceneProp,
} from '../types/studio';
import {
  createBuildingWindowTexture,
  createContactShadowTexture,
  createFaceTexture,
  createStudFloorTexture,
} from './proceduralTextures';

export interface RobloxRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cape?: THREE.Mesh;
  characterId: string;
}

const shadowGeo = new THREE.CircleGeometry(0.95, 24);

function makeContactShadow(scaleX = 1, scaleZ = 1, opacity = 0.42): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const mesh = new THREE.Mesh(shadowGeo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  mesh.scale.set(scaleX, scaleZ, 1);
  return mesh;
}

export function buildRobloxCharacter(
  profile: CharacterProfile,
  expression: FacialExpressionId
): RobloxRig {
  const root = new THREE.Group();
  root.userData.isActor = true;

  // Grounded contact shadow disc
  root.add(makeContactShadow(0.95, 0.72, 0.45));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: profile.skinColor,
    roughness: 0.48,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: profile.shirtColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: profile.pantsColor,
    roughness: 0.85,
    metalness: 0.02,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: profile.hatColor,
    roughness: profile.hatStyle === 'crown' ? 0.22 : 0.65,
    metalness: profile.hatStyle === 'crown' ? 0.85 : 0.06,
  });

  // Legs (height 1.1, bottom rests exactly at y=0)
  const legGeo = new THREE.BoxGeometry(0.54, 1.1, 0.56);
  const shoeGeo = new THREE.BoxGeometry(0.56, 0.22, 0.62);
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.5,
    metalness: 0.1,
  });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.3, 1.1, 0);
  const llMesh = new THREE.Mesh(legGeo, pantsMat);
  llMesh.position.y = -0.55;
  llMesh.castShadow = true;
  llMesh.receiveShadow = true;
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
  lShoe.position.set(0, -0.99, 0.03);
  leftLeg.add(llMesh, lShoe);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.3, 1.1, 0);
  const rlMesh = new THREE.Mesh(legGeo, pantsMat);
  rlMesh.position.y = -0.55;
  rlMesh.castShadow = true;
  rlMesh.receiveShadow = true;
  const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rShoe.position.set(0, -0.99, 0.03);
  rightLeg.add(rlMesh, rShoe);
  bodyPivot.add(rightLeg);

  // Torso (from y=1.1 to y=2.3)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.2, 0.62), shirtMat);
  torso.position.y = 1.7;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Subtle collar accent
  const collar = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.12, 0.66),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
  );
  collar.position.set(0, 2.26, 0);
  bodyPivot.add(collar);

  // Belt accent
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(1.21, 0.14, 0.65),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.15 })
  );
  belt.position.set(0, 1.15, 0);
  bodyPivot.add(belt);

  // Arms pivoted at shoulder (y=2.22)
  const armGeo = new THREE.BoxGeometry(0.46, 0.96, 0.48);
  const handGeo = new THREE.BoxGeometry(0.44, 0.24, 0.46);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.84, 2.2, 0);
  const laMesh = new THREE.Mesh(armGeo, shirtMat);
  laMesh.position.y = -0.46;
  laMesh.castShadow = true;
  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.y = -1.04;
  leftArm.add(laMesh, lHand);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.84, 2.2, 0);
  const raMesh = new THREE.Mesh(armGeo, shirtMat);
  raMesh.position.y = -0.46;
  raMesh.castShadow = true;
  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.y = -1.04;
  rightArm.add(raMesh, rHand);
  bodyPivot.add(rightArm);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.18, 12), skinMat);
  neck.position.set(0, 2.36, 0);
  bodyPivot.add(neck);

  // Head with crisp Roblox facial CanvasTexture on front (+Z)
  const faceTex = createFaceTexture(
    expression,
    profile.skinColor,
    profile.accessory === 'glasses'
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.02,
  });
  const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.9), headMaterials);
  head.position.set(0, 2.86, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  bodyPivot.add(head);

  // Hats / Hairstyles attached to head
  if (profile.hatStyle === 'spiky') {
    const baseHair = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.28, 0.96), hatMat);
    baseHair.position.set(0, 0.42, -0.02);
    head.add(baseHair);
    for (let i = -1; i <= 1; i += 1) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.44, 4), hatMat);
      spike.position.set(i * 0.26, 0.65, 0.08);
      spike.rotation.z = -i * 0.25;
      spike.rotation.x = 0.2;
      spike.castShadow = true;
      head.add(spike);
    }
  } else if (profile.hatStyle === 'cap') {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.34, 0.98), hatMat);
    crown.position.set(0, 0.45, 0);
    crown.castShadow = true;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.09, 0.56), hatMat);
    brim.position.set(0, 0.31, 0.56);
    brim.castShadow = true;
    head.add(crown, brim);
  } else if (profile.hatStyle === 'crown') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.84), hatMat);
    band.position.set(0, 0.5, 0);
    head.add(band);
    for (let i = -1; i <= 1; i += 1) {
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), hatMat);
      pt.position.set(i * 0.28, 0.72, 0.34);
      head.add(pt);
    }
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1, 0),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', emissiveIntensity: 0.4, roughness: 0.15 })
    );
    gem.position.set(0, 0.5, 0.45);
    head.add(gem);
  } else if (profile.hatStyle === 'beanie') {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.42, 0.96), hatMat);
    dome.position.set(0, 0.46, -0.02);
    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(1.03, 0.18, 1.01),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.9 })
    );
    cuff.position.set(0, 0.33, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), hatMat);
    pom.position.set(0, 0.74, -0.05);
    head.add(dome, cuff, pom);
  } else if (profile.hatStyle === 'headphones') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.22), hatMat);
    band.position.set(0, 0.5, 0);
    const earMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.3, metalness: 0.4 });
    const lEar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 14), earMat);
    lEar.rotation.z = Math.PI / 2;
    lEar.position.set(-0.54, 0.04, 0);
    const rEar = lEar.clone();
    rEar.position.set(0.54, 0.04, 0);
    head.add(band, lEar, rEar);
  } else if (profile.hatStyle === 'helmet') {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 1.06), hatMat);
    shell.position.set(0, 0.36, 0);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.24, 0.12),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.12, metalness: 0.7, transparent: true, opacity: 0.75 })
    );
    visor.position.set(0, 0.16, 0.52);
    head.add(shell, visor);
  }

  // Accessories
  let cape: THREE.Mesh | undefined;
  if (profile.accessory === 'backpack') {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.88, 0.38),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 })
    );
    pack.position.set(0, 1.72, -0.48);
    pack.castShadow = true;
    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.2, 0.4),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.65 })
    );
    flap.position.set(0, 2.08, -0.48);
    bodyPivot.add(pack, flap);
  } else if (profile.accessory === 'sword') {
    const sword = new THREE.Group();
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.36, 0.12),
      new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.8 })
    );
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.1, 0.16),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.85 })
    );
    guard.position.y = 0.2;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.28, 0.06),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.9 })
    );
    blade.position.y = 0.88;
    blade.castShadow = true;
    sword.add(grip, guard, blade);
    sword.position.set(0, -1.04, 0.36);
    sword.rotation.x = Math.PI / 2.2;
    rightArm.add(sword);
  } else if (profile.accessory === 'cape') {
    cape = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 1.52, 0.08),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.88 })
    );
    cape.position.set(0, 1.48, -0.36);
    cape.rotation.x = 0.12;
    cape.castShadow = true;
    bodyPivot.add(cape);
  }

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cape,
    characterId: profile.id,
  };
}

export function applyCharacterAnimation(
  rig: RobloxRig,
  action: AnimationActionId,
  t: number,
  isSpeaking: boolean
): void {
  // Reset baseline pose
  rig.bodyPivot.position.y = 0;
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  if (rig.cape) rig.cape.rotation.x = 0.12;

  switch (action) {
    case 'walk': {
      const swing = Math.sin(t * 6.5) * 0.55;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.8;
      rig.rightArm.rotation.x = swing * 0.8;
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 6.5)) * 0.1;
      if (rig.cape) rig.cape.rotation.x = 0.25 + Math.abs(swing) * 0.18;
      break;
    }
    case 'run': {
      const swing = Math.sin(t * 11) * 0.9;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 1.05;
      rig.rightArm.rotation.x = swing * 1.05;
      rig.bodyPivot.rotation.x = 0.16;
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 11)) * 0.22;
      if (rig.cape) rig.cape.rotation.x = 0.55 + Math.sin(t * 14) * 0.12;
      break;
    }
    case 'wave': {
      rig.rightArm.rotation.z = 2.65 + Math.sin(t * 9) * 0.28;
      rig.leftArm.rotation.z = -0.15;
      rig.bodyPivot.position.y = Math.sin(t * 2.4) * 0.04;
      rig.head.rotation.z = Math.sin(t * 3) * 0.08;
      break;
    }
    case 'jump': {
      const cycle = Math.abs(Math.sin(t * 4.2));
      rig.bodyPivot.position.y = cycle * 1.35;
      rig.leftArm.rotation.z = -0.5 - cycle * 1.6;
      rig.rightArm.rotation.z = 0.5 + cycle * 1.6;
      rig.leftLeg.rotation.x = -cycle * 0.45;
      rig.rightLeg.rotation.x = cycle * 0.35;
      if (rig.cape) rig.cape.rotation.x = 0.2 + cycle * 0.45;
      break;
    }
    case 'dance': {
      const beat = t * 7;
      rig.bodyPivot.position.y = Math.abs(Math.sin(beat)) * 0.28;
      rig.bodyPivot.rotation.z = Math.sin(beat * 0.5) * 0.12;
      rig.bodyPivot.rotation.y = Math.sin(beat * 0.5) * 0.28;
      rig.leftArm.rotation.z = -1.2 - Math.sin(beat) * 0.8;
      rig.rightArm.rotation.z = 1.2 - Math.sin(beat) * 0.8;
      rig.leftLeg.rotation.x = Math.sin(beat) * 0.28;
      rig.rightLeg.rotation.x = -Math.sin(beat) * 0.28;
      break;
    }
    case 'talk': {
      rig.rightArm.rotation.x = -0.55 + Math.sin(t * 5.2) * 0.28;
      rig.leftArm.rotation.x = -0.35 + Math.cos(t * 4.1) * 0.2;
      rig.head.rotation.y = Math.sin(t * 2.2) * 0.15;
      rig.head.rotation.x = Math.sin(t * 6.5) * 0.08;
      rig.bodyPivot.position.y = Math.sin(t * 2.5) * 0.03;
      break;
    }
    case 'point': {
      rig.rightArm.rotation.x = -1.45;
      rig.rightArm.rotation.z = 0.1 + Math.sin(t * 4) * 0.06;
      rig.leftArm.rotation.z = -0.18;
      rig.bodyPivot.rotation.y = -0.15;
      rig.head.rotation.y = 0.12;
      break;
    }
    case 'celebrate': {
      const hop = Math.abs(Math.sin(t * 6));
      rig.bodyPivot.position.y = hop * 0.55;
      rig.leftArm.rotation.z = -2.55 + Math.sin(t * 10) * 0.2;
      rig.rightArm.rotation.z = 2.55 - Math.sin(t * 10) * 0.2;
      rig.head.rotation.x = -0.15;
      rig.bodyPivot.rotation.y = Math.sin(t * 2.5) * 0.3;
      break;
    }
    default: {
      // idle breathing
      rig.bodyPivot.position.y = Math.sin(t * 2) * 0.035;
      rig.leftArm.rotation.z = -0.08 - Math.sin(t * 1.8) * 0.04;
      rig.rightArm.rotation.z = 0.08 + Math.sin(t * 1.8) * 0.04;
      rig.head.rotation.y = Math.sin(t * 0.9) * 0.1;
      break;
    }
  }

  if (isSpeaking && action !== 'talk') {
    rig.head.rotation.x += Math.sin(t * 9) * 0.06;
  }
}

export function buildSceneProp(prop: SceneProp): THREE.Group {
  const g = new THREE.Group();
  g.userData.assetType = prop.assetType;

  const barkMat = new THREE.MeshStandardMaterial({ color: '#6c4f3d', roughness: 0.9 });
  const leafColor = prop.color || '#3f9d5a';
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.78 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.2, metalness: 0.88 });

  switch (prop.assetType) {
    case 'tree': {
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.65), barkMat);
      trunk.position.y = 1.1;
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 2.4), leafMat);
      c1.position.y = 2.6;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.6), leafMat);
      c2.position.y = 3.55;
      c2.castShadow = true;
      g.add(makeContactShadow(1.4, 1.4, 0.32), trunk, c1, c2);
      break;
    }
    case 'pine_tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.8, 8), barkMat);
      trunk.position.y = 0.9;
      trunk.castShadow = true;
      const pineMat = new THREE.MeshStandardMaterial({ color: prop.color || '#2d6a4f', roughness: 0.82 });
      const l1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.8, 6), pineMat);
      l1.position.y = 2.2;
      l1.castShadow = true;
      const l2 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.5, 6), pineMat);
      l2.position.y = 3.1;
      l2.castShadow = true;
      const l3 = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.1, 6), pineMat);
      l3.position.y = 3.9;
      l3.castShadow = true;
      g.add(makeContactShadow(1.3, 1.3, 0.32), trunk, l1, l2, l3);
      break;
    }
    case 'rock': {
      const rMat = new THREE.MeshStandardMaterial({ color: prop.color || '#64748b', roughness: 0.88 });
      const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), rMat);
      r1.position.set(0, 0.55, 0);
      r1.scale.set(1.2, 0.8, 1);
      r1.castShadow = true;
      const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), rMat);
      r2.position.set(0.72, 0.36, 0.28);
      r2.castShadow = true;
      const r3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), rMat);
      r3.position.set(-0.62, 0.3, -0.25);
      g.add(makeContactShadow(1.35, 1.0, 0.34), r1, r2, r3);
      break;
    }
    case 'bush': {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.9), leafMat);
      b1.position.y = 0.36;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.75), leafMat);
      b2.position.set(0.55, 0.28, 0.15);
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.65), leafMat);
      b3.position.set(-0.52, 0.24, -0.1);
      g.add(makeContactShadow(1.1, 0.85, 0.28), b1, b2, b3);
      break;
    }
    case 'house': {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.5, 2.8),
        new THREE.MeshStandardMaterial({ color: prop.color || '#f1f5f9', roughness: 0.78 })
      );
      wall.position.y = 1.25;
      wall.castShadow = true;
      wall.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.85, 1.6, 4),
        new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.7 })
      );
      roof.position.y = 3.3;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.45, 0.12), barkMat);
      door.position.set(0, 0.725, 1.42);
      const winMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15, metalness: 0.3 });
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.65, 0.12), winMat);
      w1.position.set(-0.98, 1.5, 1.42);
      const w2 = w1.clone();
      w2.position.x = 0.98;
      g.add(makeContactShadow(2.4, 2.0, 0.35), wall, roof, door, w1, w2);
      break;
    }
    case 'tower_block': {
      const tex = createBuildingWindowTexture();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 7.2, 2.8),
        new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.62, metalness: 0.15 })
      );
      body.position.y = 3.6;
      body.castShadow = true;
      body.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.38, 3.0), darkMetal);
      cap.position.y = 7.39;
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.6, 6), darkMetal);
      antenna.position.y = 8.3;
      g.add(makeContactShadow(2.2, 2.2, 0.38), body, cap, antenna);
      break;
    }
    case 'car': {
      const paint = new THREE.MeshStandardMaterial({
        color: prop.color || '#ef4444',
        roughness: 0.28,
        metalness: 0.45,
      });
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 3.8), paint);
      chassis.position.y = 0.76;
      chassis.castShadow = true;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.76, 1.9), paint);
      cabin.position.set(0, 1.48, -0.2);
      cabin.castShadow = true;
      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.56, 1.96),
        new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.12, metalness: 0.7 })
      );
      windshield.position.set(0, 1.46, -0.2);
      const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
      const wheelCoords: Array<[number, number]> = [
        [-1.08, 1.15],
        [1.08, 1.15],
        [-1.08, -1.15],
        [1.08, -1.15],
      ];
      g.add(makeContactShadow(1.85, 2.7, 0.4), chassis, cabin, windshield);
      for (const [wx, wz] of wheelCoords) {
        const wheel = new THREE.Mesh(wheelGeo, darkMetal);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.42, wz);
        wheel.castShadow = true;
        g.add(wheel);
      }
      const headMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#facc15', emissiveIntensity: 0.8 });
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), headMat);
      h1.position.set(-0.68, 0.82, 1.92);
      const h2 = h1.clone();
      h2.position.x = 0.68;
      g.add(h1, h2);
      break;
    }
    case 'skateboard': {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.09, 1.9),
        new THREE.MeshStandardMaterial({ color: prop.color || '#f59e0b', roughness: 0.55 })
      );
      deck.position.y = 0.22;
      deck.castShadow = true;
      const wGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10);
      g.add(makeContactShadow(0.65, 1.2, 0.25), deck);
      for (const [wx, wz] of [[-0.26, 0.6], [0.26, 0.6], [-0.26, -0.6], [0.26, -0.6]]) {
        const w = new THREE.Mesh(wGeo, darkMetal);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.11, wz);
        g.add(w);
      }
      break;
    }
    case 'chest': {
      const wood = new THREE.MeshStandardMaterial({ color: prop.color || '#92400e', roughness: 0.78 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.0), wood);
      base.position.y = 0.36;
      base.castShadow = true;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, 1.06), wood);
      lid.position.y = 0.88;
      lid.castShadow = true;
      const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.06, 1.08), goldMat);
      bandL.position.set(-0.56, 0.53, 0);
      const bandR = bandL.clone();
      bandR.position.x = 0.56;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), goldMat);
      lock.position.set(0, 0.72, 0.56);
      g.add(makeContactShadow(1.15, 0.85, 0.35), base, lid, bandL, bandR, lock);
      break;
    }
    case 'trophy': {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.9), darkMetal);
      plinth.position.y = 0.225;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.6, 12), goldMat);
      stem.position.y = 0.74;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.26, 0.78, 14), goldMat);
      cup.position.y = 1.42;
      cup.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.07, 8, 16), goldMat);
      ring.position.set(0, 1.42, 0);
      g.add(makeContactShadow(0.7, 0.7, 0.3), plinth, stem, cup, ring);
      break;
    }
    case 'table': {
      const wood = new THREE.MeshStandardMaterial({ color: prop.color || '#8d6e63', roughness: 0.78 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 1.3), wood);
      top.position.y = 1.05;
      top.castShadow = true;
      g.add(makeContactShadow(1.5, 0.95, 0.28), top);
      for (const [lx, lz] of [[-1.0, -0.45], [1.0, -0.45], [-1.0, 0.45], [1.0, 0.45]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), darkMetal);
        leg.position.set(lx, 0.5, lz);
        g.add(leg);
      }
      break;
    }
    case 'street_lamp': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 4.2, 10), darkMetal);
      pole.position.y = 2.1;
      pole.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.14), darkMetal);
      arm.position.set(0.38, 4.15, 0);
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.3, 0.42),
        new THREE.MeshStandardMaterial({
          color: '#fef3c7',
          emissive: '#fbbf24',
          emissiveIntensity: 1.4,
          roughness: 0.2,
        })
      );
      bulb.position.set(0.72, 3.92, 0);
      g.add(makeContactShadow(0.6, 0.6, 0.28), pole, arm, bulb);
      break;
    }
    case 'fence': {
      const wood = new THREE.MeshStandardMaterial({ color: prop.color || '#a47148', roughness: 0.85 });
      for (let i = -1; i <= 1; i += 1) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.24), wood);
        post.position.set(i * 1.15, 0.625, 0);
        post.castShadow = true;
        g.add(post);
      }
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.12), wood);
      r1.position.y = 0.45;
      const r2 = r1.clone();
      r2.position.y = 0.92;
      g.add(r1, r2);
      break;
    }
    case 'flag': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8), darkMetal);
      pole.position.y = 1.8;
      pole.castShadow = true;
      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.78, 0.08),
        new THREE.MeshStandardMaterial({ color: prop.color || '#f97316', roughness: 0.7 })
      );
      cloth.position.set(0.68, 3.16, 0);
      cloth.name = 'animatedFlag';
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
      finial.position.y = 3.68;
      g.add(makeContactShadow(0.55, 0.55, 0.26), pole, cloth, finial);
      break;
    }
    case 'portal': {
      const pillarMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.65 });
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.65, 0.28, 10, 20),
        pillarMat
      );
      ring.position.y = 1.95;
      ring.castShadow = true;
      const core = new THREE.Mesh(
        new THREE.CircleGeometry(1.42, 20),
        new THREE.MeshStandardMaterial({
          color: prop.color || '#6366f1',
          emissive: prop.color || '#4f46e5',
          emissiveIntensity: 1.2,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          roughness: 0.15,
        })
      );
      core.position.y = 1.95;
      core.name = 'animatedPortalCore';
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.34, 1.1), pillarMat);
      base.position.y = 0.17;
      g.add(makeContactShadow(2.0, 1.1, 0.36), base, ring, core);
      break;
    }
    case 'campfire': {
      const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 8), barkMat);
      log1.rotation.z = Math.PI / 2;
      log1.rotation.y = 0.5;
      log1.position.y = 0.18;
      const log2 = log1.clone();
      log2.rotation.y = -0.5;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.48, 1.25, 6),
        new THREE.MeshStandardMaterial({
          color: '#fb923c',
          emissive: '#f97316',
          emissiveIntensity: 1.5,
          roughness: 0.3,
        })
      );
      flame.position.y = 0.72;
      flame.name = 'animatedFlame';
      g.add(makeContactShadow(1.0, 1.0, 0.32), log1, log2, flame);
      break;
    }
    case 'grass_patch': {
      const grassMat = new THREE.MeshStandardMaterial({ color: prop.color || '#4caf50', roughness: 1 });
      for (let i = 0; i < 9; i += 1) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38 + (i % 3) * 0.08, 0.12), grassMat);
        blade.position.set(((i % 3) - 1) * 0.42, 0.2, (Math.floor(i / 3) - 1) * 0.42);
        blade.rotation.z = (i % 2 ? 1 : -1) * 0.12;
        g.add(blade);
      }
      g.add(makeContactShadow(0.8, 0.8, 0.18));
      break;
    }
    case 'flower': {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), leafMat);
      stem.position.y = 0.45;
      const petalMat = new THREE.MeshStandardMaterial({ color: prop.color || '#ec4899', roughness: 0.6 });
      const centerMat = new THREE.MeshStandardMaterial({ color: '#facc15' });
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), centerMat);
      center.position.y = 1;
      g.add(stem, center, makeContactShadow(0.35, 0.35, 0.2));
      for (let i = 0; i < 5; i += 1) {
        const petal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.18), petalMat);
        const a = (i / 5) * Math.PI * 2;
        petal.position.set(Math.cos(a) * 0.24, 1, Math.sin(a) * 0.24);
        g.add(petal);
      }
      break;
    }
    case 'mushroom': {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.9, 0.65, 8), new THREE.MeshStandardMaterial({ color: prop.color || '#ef4444', roughness: 0.7 }));
      cap.position.y = 1.45;
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.0, 0.52), new THREE.MeshStandardMaterial({ color: '#fef3c7' }));
      stem.position.y = 0.55;
      g.add(makeContactShadow(0.8, 0.8, 0.2), stem, cap);
      break;
    }
    case 'tent': {
      const fabric = new THREE.MeshStandardMaterial({ color: prop.color || '#d97706', roughness: 0.9 });
      const front = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.4, 4), fabric);
      front.rotation.y = Math.PI / 4;
      front.position.y = 1.2;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.08), barkMat);
      door.position.set(0, 0.55, 0.9);
      g.add(makeContactShadow(1.6, 1.4, 0.3), front, door);
      break;
    }
    case 'bench': {
      const wood = new THREE.MeshStandardMaterial({ color: prop.color || '#a47148', roughness: 0.8 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.72), wood);
      seat.position.y = 0.75;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 0.16), wood);
      back.position.set(0, 1.18, -0.28);
      g.add(makeContactShadow(1.5, 0.65, 0.25), seat, back);
      for (const x of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.55), darkMetal);
        leg.position.set(x, 0.35, 0);
        g.add(leg);
      }
      break;
    }
    case 'signpost': {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.18), barkMat);
      post.position.y = 1.4;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 0.16), new THREE.MeshStandardMaterial({ color: prop.color || '#facc15' }));
      board.position.y = 2.35;
      g.add(makeContactShadow(0.45, 0.45, 0.2), post, board);
      break;
    }
    case 'bridge': {
      const wood = new THREE.MeshStandardMaterial({ color: prop.color || '#a47148', roughness: 0.85 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 2.0), wood);
      deck.position.y = 0.55;
      g.add(deck);
      for (let i = -2; i <= 2; i += 1) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.16), barkMat);
        rail.position.set(i * 1.15, 0.95, 0.82);
        g.add(rail);
      }
      break;
    }
    case 'mountain': {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6.5, 7), new THREE.MeshStandardMaterial({ color: prop.color || '#64748b', roughness: 1 }));
      peak.position.y = 3.2;
      const snow = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.5, 7), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.95 }));
      snow.position.y = 5.1;
      g.add(peak, snow);
      break;
    }
    case 'waterfall': {
      const waterMat = new THREE.MeshStandardMaterial({ color: prop.color || '#38bdf8', transparent: true, opacity: 0.82, roughness: 0.18, metalness: 0.15 });
      const water = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.4, 0.35), waterMat);
      water.position.y = 2.2;
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 0.22, 16), waterMat);
      pool.position.y = 0.12;
      g.add(water, pool);
      break;
    }
    case 'boat': {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 3.2), new THREE.MeshStandardMaterial({ color: prop.color || '#0ea5e9', roughness: 0.5 }));
      hull.position.y = 0.45;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.5), barkMat);
      seat.position.y = 0.82;
      g.add(hull, seat);
      break;
    }
    case 'airplane': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 4.2), new THREE.MeshStandardMaterial({ color: prop.color || '#e2e8f0', metalness: 0.25, roughness: 0.45 }));
      const wing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.1), body.material);
      wing.position.z = 0.3;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.65), body.material);
      tail.position.set(0, 0.35, -1.65);
      g.add(body, wing, tail);
      break;
    }
    case 'robot_npc': {
      const metal = new THREE.MeshStandardMaterial({ color: prop.color || '#94a3b8', metalness: 0.65, roughness: 0.35 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.55), metal);
      torso.position.y = 1.55;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.72), metal);
      head.position.y = 2.55;
      const eyeMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.2 });
      for (const x of [-0.2, 0.2]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.08), eyeMat);
        eye.position.set(x, 2.58, 0.4);
        g.add(eye);
      }
      g.add(makeContactShadow(0.8, 0.7, 0.3), torso, head);
      break;
    }
    case 'traffic_light': {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.16), darkMetal);
      pole.position.y = 1.8;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.9, 0.5), darkMetal);
      housing.position.y = 3.0;
      g.add(pole, housing);
      ['#ef4444', '#facc15', '#22c55e'].forEach((color, i) => {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.3 }));
        lamp.position.set(0, 3.55 - i * 0.55, 0.28);
        g.add(lamp);
      });
      break;
    }
    case 'storefront': {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 2.5), new THREE.MeshStandardMaterial({ color: prop.color || '#f97316', roughness: 0.8 }));
      wall.position.y = 1.4;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.2, 0.08), new THREE.MeshStandardMaterial({ color: '#bae6fd', metalness: 0.2, roughness: 0.15 }));
      glass.position.set(0, 1.35, 1.28);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 0.9), new THREE.MeshStandardMaterial({ color: '#fef3c7' }));
      canopy.position.set(0, 2.65, 1.35);
      g.add(makeContactShadow(2.2, 1.7, 0.3), wall, glass, canopy);
      break;
    }
    case 'street_food': {
      const cart = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: prop.color || '#f59e0b', roughness: 0.65 }));
      cart.position.y = 0.95;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 1.5), new THREE.MeshStandardMaterial({ color: '#ef4444' }));
      roof.position.y = 1.75;
      g.add(makeContactShadow(1.4, 1.0, 0.28), cart, roof);
      for (const x of [-0.65, 0.65]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12), darkMetal);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.22, 0.45);
        g.add(wheel);
      }
      break;
    }
    case 'dog':
    case 'cat':
    case 'deer':
    case 'bird':
    case 'wolf':
    case 'cow':
    case 'pig':
    case 'chicken':
    case 'sheep':
    case 'horse': {
      const animalColor = prop.color || (
        prop.assetType === 'dog' ? '#c08457' :
        prop.assetType === 'cat' ? '#94a3b8' :
        prop.assetType === 'deer' ? '#b77945' :
        prop.assetType === 'bird' ? '#38bdf8' :
        prop.assetType === 'cow' ? '#f8fafc' :
        prop.assetType === 'pig' ? '#f9a8d4' :
        prop.assetType === 'chicken' ? '#fef3c7' :
        prop.assetType === 'sheep' ? '#f1f5f9' :
        prop.assetType === 'horse' ? '#92400e' : '#64748b'
      );
      const coat = new THREE.MeshStandardMaterial({ color: animalColor, roughness: 0.82 });
      const darkCoat = new THREE.MeshStandardMaterial({ color: prop.assetType === 'cat' ? '#475569' : prop.assetType === 'cow' ? '#1f2937' : '#6b4428', roughness: 0.9 });
      const muzzle = new THREE.MeshStandardMaterial({ color: '#f1d5b8', roughness: 0.9 });
      const eye = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.25 });
      const body = new THREE.Mesh(
        prop.assetType === 'bird' || prop.assetType === 'chicken'
          ? new THREE.BoxGeometry(0.8, 0.72, 1.05)
          : prop.assetType === 'horse'
            ? new THREE.BoxGeometry(0.95, 1.0, 1.9)
            : new THREE.BoxGeometry(1.05, prop.assetType === 'sheep' ? 1.05 : 0.85, 1.55),
        coat
      );
      body.position.y = prop.assetType === 'bird' || prop.assetType === 'chicken' ? 1.05 : prop.assetType === 'sheep' ? 1.05 : 0.95;
      body.castShadow = true;
      g.add(makeContactShadow(0.9, 0.75, 0.3), body);
      if (prop.assetType === 'bird' || prop.assetType === 'chicken') {
        const wingGeo = new THREE.BoxGeometry(0.12, 0.5, 0.78);
        for (const side of [-1, 1]) {
          const wing = new THREE.Mesh(wingGeo, darkCoat);
          wing.name = `animalWing_${side}`;
          wing.position.set(side * 0.43, 1.12, 0);
          wing.rotation.z = side * -0.18;
          g.add(wing);
        }
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), new THREE.MeshStandardMaterial({ color: '#f59e0b' }));
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 1.12, 0.72);
        g.add(beak);
        if (prop.assetType === 'chicken') {
          const comb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.16), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
          comb.position.set(0, 1.48, 0.35);
          g.add(comb);
        }
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.58, 4), darkCoat);
        tail.rotation.x = -Math.PI / 2;
        tail.position.set(0, 1.15, -0.78);
        g.add(tail);
      } else {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.72, 0.72), coat);
        head.position.set(0, 1.55, 0.72);
        head.castShadow = true;
        g.add(head);
        const nose = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.3), muzzle);
        nose.position.set(0, 1.38, 1.18);
        g.add(nose);
        for (const side of [-1, 1]) {
          const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eye);
          eyeMesh.position.set(side * 0.2, 1.66, 1.095);
          g.add(eyeMesh);
          const ear = new THREE.Mesh(
            prop.assetType === 'deer' || prop.assetType === 'cow' || prop.assetType === 'horse' ? new THREE.ConeGeometry(0.16, 0.7, 5) : new THREE.BoxGeometry(0.22, prop.assetType === 'cat' || prop.assetType === 'wolf' ? 0.5 : 0.36, 0.18),
            prop.assetType === 'deer' ? darkCoat : coat
          );
          ear.position.set(side * 0.28, prop.assetType === 'deer' ? 2.0 : 1.98, 0.68);
          if (prop.assetType === 'deer') ear.rotation.z = side * -0.42;
          g.add(ear);
        }
        for (const side of [-1, 1]) {
          for (const z of [-0.48, 0.48]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.58, 0.24), darkCoat);
            leg.name = `animalLeg_${side}_${z}`;
            leg.position.set(side * 0.32, 0.32, z);
            g.add(leg);
          }
        }
        if (prop.assetType === 'deer' || prop.assetType === 'cow') {
          for (const side of [-1, 1]) {
            const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.62, 6), darkCoat);
            antler.position.set(side * 0.22, 2.18, 0.64);
            antler.rotation.z = side * -0.35;
            g.add(antler);
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.38, 6), darkCoat);
            branch.position.set(side * 0.42, 2.36, 0.64);
            branch.rotation.z = side * 0.9;
            g.add(branch);
          }
        }
        const tail = new THREE.Mesh(
          prop.assetType === 'cat' || prop.assetType === 'horse' ? new THREE.CylinderGeometry(0.06, 0.1, 0.9, 7) : new THREE.BoxGeometry(0.18, 0.18, 0.72),
          darkCoat
        );
        tail.name = 'animalTail';
        tail.position.set(0, 1.15, -1.02);
        tail.rotation.x = -0.45;
        g.add(tail);
        if (prop.assetType === 'cow') {
          for (const [x, z] of [[-0.34, 0.12], [0.32, -0.25]] as Array<[number, number]>) {
            const spot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.12), darkCoat);
            spot.position.set(x, 1.02, z);
            g.add(spot);
          }
          const udder = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.42), muzzle);
          udder.position.set(0, 0.48, -0.12);
          g.add(udder);
        } else if (prop.assetType === 'pig') {
          const snout = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.2), new THREE.MeshStandardMaterial({ color: '#f472b6' }));
          snout.position.set(0, 1.38, 1.25);
          g.add(snout);
        } else if (prop.assetType === 'sheep') {
          for (const [x, y, z] of [[-0.48, 1.35, 0], [0.48, 1.35, 0], [0, 1.5, -0.42], [0, 1.5, 0.42], [0, 1.5, 0]] as Array<[number, number, number]>) {
            const wool = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), coat);
            wool.position.set(x, y, z);
            g.add(wool);
          }
        } else if (prop.assetType === 'horse') {
          const mane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.35), darkCoat);
          mane.position.set(0, 1.9, 0.5);
          g.add(mane);
        }
      }
      break;
    }
    case 'barn': {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.4, 3.8), new THREE.MeshStandardMaterial({ color: prop.color || '#b91c1c', roughness: 0.9 }));
      wall.position.y = 1.7;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.0, 4), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 4.2;
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.35, 0.12), barkMat);
      door.position.set(0, 1.15, 1.96);
      g.add(makeContactShadow(2.8, 2.3, 0.3), wall, roof, door);
      break;
    }
    case 'tractor': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 2.4), new THREE.MeshStandardMaterial({ color: prop.color || '#eab308', roughness: 0.55 }));
      body.position.y = 1.0;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 1.1), body.material);
      hood.position.set(0, 1.45, 0.9);
      g.add(makeContactShadow(1.7, 1.7, 0.3), body, hood);
      for (const z of [-0.75, 0.85]) for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(z < 0 ? 0.62 : 0.42, z < 0 ? 0.62 : 0.42, 0.28, 12), darkMetal);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * 0.82, z < 0 ? 0.62 : 0.42, z);
        g.add(wheel);
      }
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8), darkMetal);
      exhaust.position.set(0.42, 2.05, 0.7);
      g.add(exhaust);
      break;
    }
    case 'hay_bale': {
      const hay = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: prop.color || '#eab308', roughness: 1 }));
      hay.position.y = 0.58;
      g.add(makeContactShadow(1.0, 0.8, 0.25), hay);
      break;
    }
    case 'silo': {
      const metal = new THREE.MeshStandardMaterial({ color: prop.color || '#cbd5e1', metalness: 0.35, roughness: 0.5 });
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 4.6, 12), metal);
      tank.position.y = 2.3;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.9, 12), darkMetal);
      roof.position.y = 5.05;
      g.add(makeContactShadow(1.25, 1.25, 0.25), tank, roof);
      break;
    }
    case 'windmill': {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 4.6, 8), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
      tower.position.y = 2.3;
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), goldMat);
      hub.position.set(0, 4.1, 0.4);
      g.add(makeContactShadow(0.8, 0.8, 0.2), tower, hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.1, 0.12), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
        blade.position.set(0, 4.1, 0.48);
        blade.rotation.z = (i * Math.PI) / 2;
        blade.name = 'farmWindmillBlade';
        g.add(blade);
      }
      break;
    }
    case 'water_trough': {
      const tub = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.9), new THREE.MeshStandardMaterial({ color: prop.color || '#64748b', metalness: 0.35, roughness: 0.45 }));
      tub.position.y = 0.55;
      const water = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.68), new THREE.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 }));
      water.position.set(0, 0.9, 0);
      g.add(makeContactShadow(1.6, 0.7, 0.2), tub, water);
      break;
    }
    case 'milk_can': {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.2, 10), new THREE.MeshStandardMaterial({ color: prop.color || '#cbd5e1', metalness: 0.7, roughness: 0.28 }));
      can.position.y = 0.7;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 10), goldMat);
      lid.position.y = 1.38;
      g.add(makeContactShadow(0.55, 0.55, 0.2), can, lid);
      break;
    }
    case 'vegetable_crate': {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.2), new THREE.MeshStandardMaterial({ color: prop.color || '#16a34a', roughness: 0.9 }));
      crate.position.y = 0.48;
      g.add(makeContactShadow(1.0, 0.8, 0.2), crate);
      for (let i = 0; i < 5; i++) {
        const veg = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 7), new THREE.MeshStandardMaterial({ color: i % 2 ? '#ef4444' : '#f97316' }));
        veg.position.set(-0.55 + i * 0.27, 1.0, 0.08);
        g.add(veg);
      }
      break;
    }
    case 'star_orb': {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.62, 0),
        new THREE.MeshStandardMaterial({
          color: '#fde047',
          emissive: '#eab308',
          emissiveIntensity: 0.9,
          roughness: 0.15,
          metalness: 0.7,
        })
      );
      orb.position.y = 1.85;
      orb.name = 'animatedOrb';
      orb.castShadow = true;
      g.add(makeContactShadow(0.6, 0.6, 0.2), orb);
      break;
    }
  }

  g.position.set(prop.x, 0, prop.z);
  g.rotation.y = THREE.MathUtils.degToRad(prop.rotationY || 0);
  const s = prop.scale || 1;
  g.scale.set(s, s, s);
  return g;
}

export function getLightingColors(mood: LightingMood): {
  sky: string;
  fog: string;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: number;
  rimIntensity: number;
} {
  switch (mood) {
    case 'sunset':
      return {
        sky: '#f4a261',
        fog: '#e9b07d',
        hemiSky: 0xffd6a5,
        hemiGround: 0x3b4252,
        hemiIntensity: 0.85,
        keyColor: 0xffcf86,
        keyIntensity: 1.9,
        keyPos: [-12, 9, 10],
        rimColor: 0x7dd3fc,
        rimIntensity: 0.7,
      };
    case 'night':
      return {
        sky: '#111827',
        fog: '#141c2f',
        hemiSky: 0x64748b,
        hemiGround: 0x0f172a,
        hemiIntensity: 0.65,
        keyColor: 0x93c5fd,
        keyIntensity: 1.15,
        keyPos: [10, 14, 10],
        rimColor: 0xa78bfa,
        rimIntensity: 0.9,
      };
    case 'studio':
      return {
        sky: '#1e2430',
        fog: '#1e2430',
        hemiSky: 0xe2e8f0,
        hemiGround: 0x1e293b,
        hemiIntensity: 0.95,
        keyColor: 0xfff7ed,
        keyIntensity: 1.85,
        keyPos: [9, 13, 11],
        rimColor: 0x93c5fd,
        rimIntensity: 0.85,
      };
    default:
      return {
        sky: '#8ecae6',
        fog: '#b6dcee',
        hemiSky: 0xbae6fd,
        hemiGround: 0x4b5563,
        hemiIntensity: 1.0,
        keyColor: 0xfff5db,
        keyIntensity: 2.0,
        keyPos: [11, 16, 12],
        rimColor: 0x93c5fd,
        rimIntensity: 0.55,
      };
  }
}

export function buildEnvironmentGroup(
  preset: EnvironmentPresetId,
  maxAnisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  let floorHex = '#6b7280';
  let repeat = 16;

  if (preset === 'school_yard') floorHex = '#52b788';
  else if (preset === 'forest_camp') floorHex = '#4a7c59';
  else if (preset === 'night_mystery') floorHex = '#2c3545';
  else if (preset === 'sunset_obby') floorHex = '#475569';
  else if (preset === 'stage_studio') floorHex = '#323947';

  const floorTex = createStudFloorTexture(floorHex, repeat, maxAnisotropy);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      color: 0xffffff,
      roughness: preset === 'stage_studio' ? 0.52 : 0.84,
      metalness: 0.05,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle decorative path/stage pad slightly offset to prevent Z-fighting
  if (preset === 'city_day' || preset === 'night_mystery') {
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 6.4),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.025, 0);
    road.receiveShadow = true;
    group.add(road);
    for (let i = -3; i <= 3; i += 1) {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 0.28),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.7 })
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(i * 5, 0.045, 0);
      group.add(stripe);
    }
  } else if (preset === 'sunset_obby') {
    const obbyColors = ['#f97316', '#facc15', '#38bdf8', '#22c55e', '#a855f7'];
    for (let i = 0; i < 6; i += 1) {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.55, 2.4),
        new THREE.MeshStandardMaterial({ color: obbyColors[i % obbyColors.length], roughness: 0.5 })
      );
      pad.position.set(-7 + i * 2.8, 0.275, -5.5 - (i % 2) * 1.4);
      pad.castShadow = true;
      pad.receiveShadow = true;
      group.add(pad);
    }
  } else if (preset === 'stage_studio') {
    const stageDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.9, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.3 })
    );
    stageDisc.position.y = 0.07;
    stageDisc.receiveShadow = true;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(5.62, 0.06, 8, 48),
      new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.45, roughness: 0.25 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.14;
    group.add(stageDisc, rim);
  }

  // Distant natural / city skyline perimeter so world feels grounded (never an empty box)
  const blockCount = 18;
  const skylineGeo =
    preset === 'forest_camp' || preset === 'school_yard'
      ? new THREE.ConeGeometry(4.5, 11, 6)
      : new THREE.BoxGeometry(4.8, 12, 4.8);
  const skylineMat = new THREE.MeshStandardMaterial({
    color: preset === 'forest_camp' ? '#365e46' : preset === 'night_mystery' ? '#1e293b' : '#64748b',
    roughness: 0.9,
  });
  const inst = new THREE.InstancedMesh(skylineGeo, skylineMat, blockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < blockCount; i += 1) {
    const angle = (i / blockCount) * Math.PI * 2;
    const dist = 24 + (i % 3) * 6;
    const hScale = 0.65 + (i % 4) * 0.35;
    dummy.position.set(
      Math.cos(angle) * dist,
      (preset === 'forest_camp' || preset === 'school_yard' ? 5.5 : 6) * hScale,
      Math.sin(angle) * dist
    );
    dummy.scale.set(0.85 + (i % 3) * 0.2, hScale, 0.85 + ((i + 1) % 3) * 0.2);
    dummy.rotation.y = angle * 0.5;
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  if (preset !== 'stage_studio') {
    group.add(inst);
  }

  // Blocky clouds overhead (outdoor presets)
  if (preset !== 'stage_studio') {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: preset === 'night_mystery' ? '#334155' : preset === 'sunset_obby' ? '#fde68a' : '#f8fafc',
      roughness: 0.95,
    });
    const cloudPositions: Array<[number, number, number]> = [
      [-12, 13, -16],
      [8, 14.5, -18],
      [16, 12, -10],
      [-18, 11.5, -8],
    ];
    for (const [cx, cy, cz] of cloudPositions) {
      const cGroup = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(5, 1.3, 2.8), cloudMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.2), cloudMat);
      b2.position.set(0.8, 0.8, 0);
      cGroup.add(b1, b2);
      cGroup.position.set(cx, cy, cz);
      group.add(cGroup);
    }
  }

  return group;
}
