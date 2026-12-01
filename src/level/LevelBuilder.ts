import RAPIER from '@dimforge/rapier2d';
import * as THREE from 'three';
import { CollisionLayer, makeCollisionGroups } from '../physics/CollisionLayers';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { LevelData } from './Level01';

export interface CheckpointInstance {
  id: string;
  x: number;
  y: number;
  activated: boolean;
  beaconMesh: THREE.Mesh;
  glowMesh: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
}

export interface BuiltLevel {
  root: THREE.Group;
  checkpoints: Map<string, CheckpointInstance>;
  exitGlow: THREE.Mesh;
  updateVisuals: (time: number) => void;
  dispose: () => void;
}

export function buildLevel(
  data: LevelData,
  physics: PhysicsWorld
): BuiltLevel {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const checkpoints = new Map<string, CheckpointInstance>();

  const solidMat = new THREE.MeshStandardMaterial({
    color: 0x0a0c10,
    roughness: 0.9,
    metalness: 0.05,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x525866,
    roughness: 0.75,
    metalness: 0.1,
  });
  const spikeBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.55,
    metalness: 0.35,
  });
  const spikeTipMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.35,
    metalness: 0.45,
  });
  materials.push(solidMat, edgeMat, spikeBodyMat, spikeTipMat);

  // 1. Solids (ground, platforms, walls)
  for (const box of data.solids) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(box.x, box.y);
    const body = physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      box.width / 2,
      box.height / 2
    )
      .setFriction(0)
      .setRestitution(0)
      .setCollisionGroups(
        makeCollisionGroups(CollisionLayer.WORLD, CollisionLayer.PLAYER)
      );

    const collider = physics.world.createCollider(colliderDesc, body);
    physics.registerTag(collider, { kind: box.kind });

    // Visual mesh
    const geo = new THREE.BoxGeometry(box.width, box.height, 2.2);
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, solidMat);
    mesh.position.set(box.x, box.y, 0);
    root.add(mesh);

    // Top edge highlight for clear platform readability
    if (box.kind !== 'wall' || box.height < 5) {
      const edgeGeo = new THREE.BoxGeometry(box.width, 0.08, 2.22);
      geometries.push(edgeGeo);
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.position.set(box.x, box.y + box.height / 2 - 0.04, 0);
      root.add(edge);
    }
  }

  // 2. Hazards (Spikes)
  for (const haz of data.hazards) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
      haz.x,
      haz.y + haz.height * 0.42
    );
    const body = physics.world.createRigidBody(bodyDesc);
    // Slightly inset hitbox so grazing the air near a spike doesn't feel unfair
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      Math.max(0.2, haz.width * 0.44),
      haz.height * 0.38
    )
      .setSensor(true)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
      .setCollisionGroups(
        makeCollisionGroups(CollisionLayer.HAZARD, CollisionLayer.PLAYER)
      );

    const collider = physics.world.createCollider(colliderDesc, body);
    physics.registerTag(collider, { kind: 'hazard', id: haz.id });

    // Visual spikes
    const count = Math.max(3, Math.round(haz.width / 0.36));
    const step = haz.width / count;
    const startX = haz.x - haz.width / 2 + step / 2;
    const spikeGeo = new THREE.ConeGeometry(step * 0.46, haz.height, 4);
    const tipGeo = new THREE.ConeGeometry(step * 0.22, haz.height * 0.38, 4);
    geometries.push(spikeGeo, tipGeo);

    for (let i = 0; i < count; i++) {
      const sx = startX + i * step;
      const spike = new THREE.Mesh(spikeGeo, spikeBodyMat);
      spike.position.set(sx, haz.y + haz.height / 2, 0.05);
      spike.rotation.y = Math.PI * 0.25;
      root.add(spike);

      const tip = new THREE.Mesh(tipGeo, spikeTipMat);
      tip.position.set(sx, haz.y + haz.height * 0.81, 0.08);
      tip.rotation.y = Math.PI * 0.25;
      root.add(tip);
    }
  }

  // 3. Checkpoints
  for (const cp of data.checkpoints) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
      cp.x,
      cp.y + 1.1
    );
    const body = physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(0.65, 1.1)
      .setSensor(true)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
      .setCollisionGroups(
        makeCollisionGroups(CollisionLayer.SENSOR, CollisionLayer.PLAYER)
      );

    const collider = physics.world.createCollider(colliderDesc, body);
    physics.registerTag(collider, { kind: 'checkpoint', id: cp.id });

    // Lantern post visual
    const postGeo = new THREE.BoxGeometry(0.14, 2.0, 0.14);
    const armGeo = new THREE.BoxGeometry(0.55, 0.1, 0.1);
    const beaconGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const glowGeo = new THREE.CircleGeometry(0.65, 20);
    geometries.push(postGeo, armGeo, beaconGeo, glowGeo);

    const post = new THREE.Mesh(postGeo, solidMat);
    post.position.set(cp.x, cp.y + 1.0, -0.35);
    root.add(post);

    const arm = new THREE.Mesh(armGeo, solidMat);
    arm.position.set(cp.x + 0.2, cp.y + 1.95, -0.35);
    root.add(arm);

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x374151 });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xf3f4f6,
      transparent: true,
      opacity: 0.0,
    });
    materials.push(beaconMat, glowMat);

    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.position.set(cp.x + 0.4, cp.y + 1.75, -0.35);
    root.add(beaconMesh);

    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.position.set(cp.x + 0.4, cp.y + 1.75, -0.4);
    root.add(glowMesh);

    checkpoints.set(cp.id, {
      id: cp.id,
      x: cp.x,
      y: cp.y + 1.0,
      activated: false,
      beaconMesh,
      glowMesh,
      beaconMat,
      glowMat,
    });
  }

  // 4. Exit Archway
  const exitBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
    data.exit.x,
    data.exit.y + 1.3
  );
  const exitBody = physics.world.createRigidBody(exitBodyDesc);
  const exitColliderDesc = RAPIER.ColliderDesc.cuboid(0.8, 1.3)
    .setSensor(true)
    .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
    .setCollisionGroups(
      makeCollisionGroups(CollisionLayer.SENSOR, CollisionLayer.PLAYER)
    );
  const exitCollider = physics.world.createCollider(exitColliderDesc, exitBody);
  physics.registerTag(exitCollider, { kind: 'exit', id: 'level-exit' });

  const pillarGeo = new THREE.BoxGeometry(0.32, 2.8, 0.4);
  const lintelGeo = new THREE.BoxGeometry(2.1, 0.35, 0.45);
  const portalGeo = new THREE.PlaneGeometry(1.3, 2.55);
  const portalMat = new THREE.MeshBasicMaterial({
    color: 0xe5e7eb,
    transparent: true,
    opacity: 0.72,
  });
  geometries.push(pillarGeo, lintelGeo, portalGeo);
  materials.push(portalMat);

  const leftPillar = new THREE.Mesh(pillarGeo, solidMat);
  leftPillar.position.set(data.exit.x - 0.8, data.exit.y + 1.4, -0.2);
  const rightPillar = new THREE.Mesh(pillarGeo, solidMat);
  rightPillar.position.set(data.exit.x + 0.8, data.exit.y + 1.4, -0.2);
  const lintel = new THREE.Mesh(lintelGeo, solidMat);
  lintel.position.set(data.exit.x, data.exit.y + 2.85, -0.2);

  const exitGlow = new THREE.Mesh(portalGeo, portalMat);
  exitGlow.position.set(data.exit.x, data.exit.y + 1.3, -0.3);
  root.add(leftPillar, rightPillar, lintel, exitGlow);

  const updateVisuals = (time: number): void => {
    const pulse = 0.62 + Math.sin(time * 2.6) * 0.14;
    portalMat.opacity = pulse;

    for (const cp of checkpoints.values()) {
      if (cp.activated) {
        cp.glowMat.opacity = 0.28 + Math.sin(time * 4.0) * 0.08;
        const s = 1.0 + Math.sin(time * 3.5) * 0.1;
        cp.glowMesh.scale.set(s, s, 1);
      }
    }
  };

  const dispose = (): void => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    root,
    checkpoints,
    exitGlow,
    updateVisuals,
    dispose,
  };
}
