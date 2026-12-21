import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { COLLISION_GROUPS } from './config';
import type { PhysicsWorld } from './physics';
import type { ProceduralTextureSet } from './textures';

export interface RagdollPart {
  id: string;
  name: string;
  ragdollId: string;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  mesh: THREE.Mesh;
  halfExtent: number;
  spawnPos: [number, number, number];
  spawnRot: [number, number, number];
  mat: THREE.MeshStandardMaterial;
  baseEmissive: number;
}

interface RagdollSpawn {
  id: string;
  label: string;
  pos: [number, number, number];
  yaw: number;
  shirtColor: string;
}

const RAGDOLL_SPAWNS: RagdollSpawn[] = [
  // Slumped eerily near the back-right crate stack
  { id: 'dummy-1', label: 'Test Dummy', pos: [1.92, 0.92, -3.28], yaw: -0.65, shirtColor: '#5c4b3a' },
  // Slumped near the front-left corner beneath the exit/observation wall
  { id: 'dummy-2', label: 'Crash Dummy', pos: [-3.85, 0.92, -2.55], yaw: 1.05, shirtColor: '#3d4c54' },
];

export class RagdollManager {
  public readonly group = new THREE.Group();
  public readonly parts: RagdollPart[] = [];
  private readonly byColliderHandle = new Map<number, RagdollPart>();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly joints: RAPIER.ImpulseJoint[] = [];

  constructor(physics: PhysicsWorld, textures: ProceduralTextureSet) {
    this.group.name = 'ragdolls';

    const headGeo = new THREE.BoxGeometry(0.24, 0.26, 0.24);
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.52, 0.22);
    const armGeo = new THREE.CapsuleGeometry(0.068, 0.34, 4, 8);
    const legGeo = new THREE.CapsuleGeometry(0.08, 0.42, 4, 8);
    this.geometries.push(headGeo, torsoGeo, armGeo, legGeo);

    const burlapBase = new THREE.MeshStandardMaterial({
      color: '#bfa17a',
      roughness: 0.92,
      metalness: 0.0,
    });
    const headBase = new THREE.MeshStandardMaterial({
      map: textures.dummyFace,
      roughness: 0.92,
      metalness: 0.0,
    });
    const pantsBase = new THREE.MeshStandardMaterial({
      color: '#2c3138',
      roughness: 0.94,
      metalness: 0.0,
    });

    for (const spawn of RAGDOLL_SPAWNS) {
      const shirtMat = new THREE.MeshStandardMaterial({
        color: spawn.shirtColor,
        roughness: 0.9,
        metalness: 0.02,
      });

      const cosY = Math.cos(spawn.yaw);
      const sinY = Math.sin(spawn.yaw);
      const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
        spawn.pos[0] + lx * cosY + lz * sinY,
        spawn.pos[1] + ly,
        spawn.pos[2] - lx * sinY + lz * cosY,
      ];

      const makeLimb = (
        suffix: string,
        label: string,
        geo: THREE.BufferGeometry,
        baseMat: THREE.MeshStandardMaterial,
        localPos: [number, number, number],
        colliderDesc: RAPIER.ColliderDesc,
        halfExtent: number,
        density: number,
      ): RagdollPart => {
        const wPos = toWorld(localPos[0], localPos[1], localPos[2]);
        const mat = baseMat.clone();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(wPos[0], wPos[1], wPos[2]);
        mesh.rotation.y = spawn.yaw;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);

        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spawn.yaw, 0));
        const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(wPos[0], wPos[1], wPos[2])
          .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
          .setLinearDamping(0.45)
          .setAngularDamping(1.2)
          .setCcdEnabled(true);
        const body = physics.world.createRigidBody(bodyDesc);

        colliderDesc
          .setDensity(density)
          .setFriction(0.75)
          .setRestitution(0.08)
          .setCollisionGroups(COLLISION_GROUPS.prop)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
        const collider = physics.world.createCollider(colliderDesc, body);

        const part: RagdollPart = {
          id: `${spawn.id}-${suffix}`,
          name: `${spawn.label} (${label})`,
          ragdollId: spawn.id,
          body,
          collider,
          mesh,
          halfExtent,
          spawnPos: wPos,
          spawnRot: [0, spawn.yaw, 0],
          mat,
          baseEmissive: mat.emissive.getHex(),
        };
        this.parts.push(part);
        this.byColliderHandle.set(collider.handle, part);
        return part;
      };

      const torso = makeLimb(
        'torso',
        'Torso',
        torsoGeo,
        shirtMat,
        [0, 0, 0],
        RAPIER.ColliderDesc.cuboid(0.18, 0.26, 0.11),
        0.26,
        1.1,
      );
      const head = makeLimb(
        'head',
        'Head',
        headGeo,
        headBase,
        [0, 0.42, 0],
        RAPIER.ColliderDesc.cuboid(0.12, 0.13, 0.12),
        0.14,
        0.8,
      );
      const armL = makeLimb(
        'arm-l',
        'Arm',
        armGeo,
        burlapBase,
        [-0.27, 0.04, 0],
        RAPIER.ColliderDesc.capsule(0.17, 0.068),
        0.2,
        0.7,
      );
      const armR = makeLimb(
        'arm-r',
        'Arm',
        armGeo,
        burlapBase,
        [0.27, 0.04, 0],
        RAPIER.ColliderDesc.capsule(0.17, 0.068),
        0.2,
        0.7,
      );
      const legL = makeLimb(
        'leg-l',
        'Leg',
        legGeo,
        pantsBase,
        [-0.11, -0.58, 0],
        RAPIER.ColliderDesc.capsule(0.21, 0.08),
        0.24,
        0.9,
      );
      const legR = makeLimb(
        'leg-r',
        'Leg',
        legGeo,
        pantsBase,
        [0.11, -0.58, 0],
        RAPIER.ColliderDesc.capsule(0.21, 0.08),
        0.24,
        0.9,
      );

      // Connect limbs with spherical impulse joints for natural floppy ragdoll physics
      const link = (
        a: RAPIER.RigidBody,
        b: RAPIER.RigidBody,
        anchorA: { x: number; y: number; z: number },
        anchorB: { x: number; y: number; z: number },
      ) => {
        const params = RAPIER.JointData.spherical(anchorA, anchorB);
        const joint = physics.world.createImpulseJoint(params, a, b, true);
        this.joints.push(joint);
      };

      link(torso.body, head.body, { x: 0, y: 0.28, z: 0 }, { x: 0, y: -0.14, z: 0 });
      link(torso.body, armL.body, { x: -0.21, y: 0.2, z: 0 }, { x: 0.05, y: 0.22, z: 0 });
      link(torso.body, armR.body, { x: 0.21, y: 0.2, z: 0 }, { x: -0.05, y: 0.22, z: 0 });
      link(torso.body, legL.body, { x: -0.1, y: -0.28, z: 0 }, { x: 0, y: 0.27, z: 0 });
      link(torso.body, legR.body, { x: 0.1, y: -0.28, z: 0 }, { x: 0, y: 0.27, z: 0 });

      shirtMat.dispose();
    }

    burlapBase.dispose();
    headBase.dispose();
    pantsBase.dispose();
  }

  public getPartByColliderHandle(handle: number): RagdollPart | undefined {
    return this.byColliderHandle.get(handle);
  }

  public isSoftSurfaceHandle(handle: number): boolean {
    return this.byColliderHandle.has(handle);
  }

  public setPartHighlight(part: RagdollPart | null, active: boolean): void {
    if (!part) return;
    if (active) {
      part.mat.emissive.setHex(0x6e4716);
      part.mat.emissiveIntensity = 0.85;
    } else {
      part.mat.emissive.setHex(part.baseEmissive);
      part.mat.emissiveIntensity = 1.0;
    }
  }

  public syncMeshes(): void {
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  public pushAwayFromPlayer(
    px: number,
    footY: number,
    pz: number,
    height: number,
    radius: number,
    dt: number,
  ): void {
    const minDist = radius + 0.16;
    const impulseStrength = 10.5 * Math.min(dt, 0.05);
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      const pos = p.body.translation();
      if (pos.y < footY - 0.25 || pos.y > footY + height + 0.15) continue;
      const dx = pos.x - px;
      const dz = pos.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq > minDist * minDist || distSq < 0.0001) continue;
      const dist = Math.sqrt(distSq);
      const push = ((minDist - dist) / minDist) * impulseStrength;
      p.body.wakeUp();
      p.body.applyImpulse(
        { x: (dx / dist) * push * 8, y: 0.02, z: (dz / dist) * push * 8 },
        true,
      );
    }
  }

  public resetAll(): void {
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const p of this.parts) {
      e.set(p.spawnRot[0], p.spawnRot[1], p.spawnRot[2]);
      q.setFromEuler(e);
      p.body.setGravityScale(1, true);
      p.body.setTranslation({ x: p.spawnPos[0], y: p.spawnPos[1], z: p.spawnPos[2] }, true);
      p.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      p.collider.setCollisionGroups(COLLISION_GROUPS.prop);
      this.setPartHighlight(p, false);
    }
    this.syncMeshes();
  }

  public dispose(): void {
    for (const p of this.parts) {
      p.mat.dispose();
    }
    for (const g of this.geometries) {
      g.dispose();
    }
  }
}
