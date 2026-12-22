import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {
  COLLISION_GROUPS,
  DEBRIS_CONFIG,
  PHYSICS_CONFIG,
} from './config';
import type { PhysicsWorld } from './physics';
import type { ProceduralTextureSet } from './textures';
import type { GraphicsQuality } from './types';

interface DebrisPiece {
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  age: number;
  baseScaleX: number;
  baseScaleY: number;
  baseScaleZ: number;
}

interface MistPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

const MAX_PARTICLES_BUFFER = 300;
const _tmpColor = new THREE.Color();

function createGlassShardGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.045, -0.025);
  shape.lineTo(0.055, -0.015);
  shape.lineTo(0.012, 0.058);
  shape.lineTo(-0.032, 0.028);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.01,
    bevelEnabled: false,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createCeramicChunkGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.06, -0.04);
  shape.lineTo(0.055, -0.048);
  shape.lineTo(0.072, 0.018);
  shape.lineTo(0.008, 0.065);
  shape.lineTo(-0.055, 0.036);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: false,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export class DestructionManager {
  public readonly group = new THREE.Group();
  private readonly physics: PhysicsWorld;
  private readonly textures: ProceduralTextureSet;
  private readonly pieces: DebrisPiece[] = [];
  private readonly mistPuffs: MistPuff[] = [];
  private quality: GraphicsQuality;

  // Single-draw-call pooled burst particle buffer (zero extra physics bodies for Chromebook speed)
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particleMat: THREE.PointsMaterial;
  private readonly particlePoints: THREE.Points;
  private readonly pPos = new Float32Array(MAX_PARTICLES_BUFFER * 3);
  private readonly pColor = new Float32Array(MAX_PARTICLES_BUFFER * 3);
  private readonly pVel = new Float32Array(MAX_PARTICLES_BUFFER * 3);
  private readonly pAge = new Float32Array(MAX_PARTICLES_BUFFER);
  private readonly pLife = new Float32Array(MAX_PARTICLES_BUFFER);
  private particleCursor = 0;

  // Shared geometries & cached materials to keep draw calls and VRAM tiny
  private readonly glassShardGeo: THREE.BufferGeometry;
  private readonly ceramicChunkGeo: THREE.BufferGeometry;
  private readonly concreteChunkGeo: THREE.BufferGeometry;
  private readonly woodPlankGeo: THREE.BoxGeometry;
  private readonly woodSplinterGeo: THREE.BoxGeometry;
  private readonly pcbChipGeo: THREE.BoxGeometry;
  private readonly plasticChunkGeo: THREE.BoxGeometry;
  private readonly tableLegGeo: THREE.BoxGeometry;
  private readonly paintDropGeo: THREE.DodecahedronGeometry;
  private readonly mistPuffGeo: THREE.SphereGeometry;
  private readonly materialCache = new Map<string, THREE.MeshStandardMaterial>();
  private readonly woodPlankMat: THREE.MeshStandardMaterial;
  private readonly woodSplinterMat: THREE.MeshStandardMaterial;
  private readonly concreteMat: THREE.MeshStandardMaterial;
  private readonly pcbMat: THREE.MeshStandardMaterial;
  private readonly plasticMat: THREE.MeshStandardMaterial;

  constructor(
    physics: PhysicsWorld,
    textures: ProceduralTextureSet,
    initialQuality: GraphicsQuality,
  ) {
    this.group.name = 'debris-pool';
    this.physics = physics;
    this.textures = textures;
    this.quality = initialQuality;

    this.glassShardGeo = createGlassShardGeometry();
    this.ceramicChunkGeo = createCeramicChunkGeometry();
    this.concreteChunkGeo = new THREE.DodecahedronGeometry(0.068, 0);
    this.woodPlankGeo = new THREE.BoxGeometry(0.32, 0.028, 0.095);
    this.woodSplinterGeo = new THREE.BoxGeometry(0.18, 0.016, 0.028);
    this.pcbChipGeo = new THREE.BoxGeometry(0.13, 0.016, 0.1);
    this.plasticChunkGeo = new THREE.BoxGeometry(0.12, 0.045, 0.1);
    this.tableLegGeo = new THREE.BoxGeometry(0.06, 0.56, 0.06);
    this.paintDropGeo = new THREE.DodecahedronGeometry(0.042, 0);
    this.mistPuffGeo = new THREE.SphereGeometry(0.45, 12, 10);

    this.woodPlankMat = new THREE.MeshStandardMaterial({
      map: this.textures.crateWood,
      roughness: 0.88,
      metalness: 0.0,
    });
    this.woodSplinterMat = new THREE.MeshStandardMaterial({
      color: '#bfa074',
      roughness: 0.92,
      metalness: 0.0,
    });
    this.concreteMat = new THREE.MeshStandardMaterial({
      color: '#737880',
      roughness: 0.96,
      metalness: 0.02,
      flatShading: true,
    });
    this.pcbMat = new THREE.MeshStandardMaterial({
      color: '#1e5c3a',
      roughness: 0.45,
      metalness: 0.35,
    });
    this.plasticMat = new THREE.MeshStandardMaterial({
      color: '#20242a',
      roughness: 0.55,
      metalness: 0.12,
    });

    this.pLife.fill(0);
    this.pPos.fill(-999);
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.pColor, 3));
    this.particleMat = new THREE.PointsMaterial({
      size: 0.068,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    this.group.add(this.particlePoints);
  }

  public spawnParticles(
    origin: { x: number; y: number; z: number },
    colorHex: string,
    count: number,
    speed = 4.2,
    life = 0.55,
  ): void {
    const cap = this.quality === 'high' ? MAX_PARTICLES_BUFFER : 140;
    const actualCount = Math.min(count, this.quality === 'high' ? count : Math.ceil(count * 0.65));
    _tmpColor.set(colorHex);

    for (let i = 0; i < actualCount; i++) {
      const idx = this.particleCursor % cap;
      this.particleCursor = (this.particleCursor + 1) % cap;
      const i3 = idx * 3;

      this.pPos[i3] = origin.x + (Math.random() - 0.5) * 0.14;
      this.pPos[i3 + 1] = origin.y + (Math.random() - 0.5) * 0.14;
      this.pPos[i3 + 2] = origin.z + (Math.random() - 0.5) * 0.14;

      const theta = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.pVel[i3] = Math.cos(theta) * spd;
      this.pVel[i3 + 1] = (0.25 + Math.random() * 0.95) * speed * 0.72;
      this.pVel[i3 + 2] = Math.sin(theta) * spd;

      this.pColor[i3] = _tmpColor.r;
      this.pColor[i3 + 1] = _tmpColor.g;
      this.pColor[i3 + 2] = _tmpColor.b;

      this.pAge[idx] = 0;
      this.pLife[idx] = life * (0.65 + Math.random() * 0.7);
    }

    (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.particleGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.enforceCap();
  }

  public getCount(): number {
    return this.pieces.length;
  }

  public spawnGlassShatter(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    colorHex: string,
    count: number,
  ): void {
    const mat = this.getOrCreateGlassMat(colorHex);
    this.spawnParticles(origin, '#e6f2ff', 14, 4.6, 0.48);
    for (let i = 0; i < count; i++) {
      const sx = 0.75 + Math.random() * 0.9;
      const sy = 0.75 + Math.random() * 0.95;
      const sz = 0.85 + Math.random() * 0.5;
      this.spawnPiece(
        this.glassShardGeo,
        mat,
        origin,
        baseVel,
        { x: sx, y: sy, z: sz },
        { hx: 0.045 * sx, hy: 0.04 * sy, hz: 0.012 * sz },
        { spread: 3.8, upward: 1.6, spin: 16, restitution: 0.28, friction: 0.35, density: 2.2 },
      );
    }
  }

  public spawnCeramicBreak(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    colorHex: string,
    count: number,
  ): void {
    const mat = this.getOrCreateCeramicMat(colorHex);
    this.spawnParticles(origin, colorHex, 12, 3.8, 0.52);
    for (let i = 0; i < count; i++) {
      const s = 0.72 + Math.random() * 0.78;
      this.spawnPiece(
        this.ceramicChunkGeo,
        mat,
        origin,
        baseVel,
        { x: s, y: s * (0.8 + Math.random() * 0.4), z: s },
        { hx: 0.055 * s, hy: 0.048 * s, hz: 0.02 * s },
        { spread: 2.8, upward: 1.2, spin: 11, restitution: 0.14, friction: 0.72, density: 2.6 },
      );
    }
  }

  public spawnWoodSplinters(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    count: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const sx = 0.7 + Math.random() * 0.75;
      this.spawnPiece(
        this.woodSplinterGeo,
        this.woodSplinterMat,
        origin,
        baseVel,
        { x: sx, y: 1, z: 1 },
        { hx: 0.09 * sx, hy: 0.012, hz: 0.016 },
        { spread: 3.4, upward: 2.0, spin: 14, restitution: 0.18, friction: 0.65, density: 0.7 },
      );
    }
  }

  public spawnWoodBreak(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    plankCount: number,
    splinterCount: number,
  ): void {
    this.spawnParticles(origin, '#c9aa7c', 14, 3.8, 0.58);
    for (let i = 0; i < plankCount; i++) {
      const sx = 0.8 + Math.random() * 0.45;
      const sz = 0.85 + Math.random() * 0.4;
      this.spawnPiece(
        this.woodPlankGeo,
        this.woodPlankMat,
        origin,
        baseVel,
        { x: sx, y: 1, z: sz },
        { hx: 0.16 * sx, hy: 0.018, hz: 0.048 * sz },
        { spread: 3.2, upward: 1.8, spin: 9.5, restitution: 0.12, friction: 0.72, density: 0.8 },
      );
    }
    this.spawnWoodSplinters(origin, baseVel, splinterCount);
  }

  public spawnConcreteChips(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    count: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const s = 0.42 + Math.random() * 0.3;
      this.spawnPiece(
        this.concreteChunkGeo,
        this.concreteMat,
        origin,
        baseVel,
        { x: s, y: s * 0.85, z: s },
        { hx: 0.055 * s, hy: 0.048 * s, hz: 0.055 * s },
        { spread: 2.9, upward: 1.5, spin: 12, restitution: 0.08, friction: 0.85, density: 2.9 },
      );
    }
  }

  public spawnConcreteBreak(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    chunkCount: number,
  ): void {
    this.spawnParticles(origin, '#9da2a8', 16, 3.6, 0.65);
    for (let i = 0; i < chunkCount; i++) {
      const sx = 0.78 + Math.random() * 0.68;
      const sy = 0.65 + Math.random() * 0.55;
      const sz = 0.78 + Math.random() * 0.65;
      this.spawnPiece(
        this.concreteChunkGeo,
        this.concreteMat,
        origin,
        baseVel,
        { x: sx, y: sy, z: sz },
        { hx: 0.055 * sx, hy: 0.048 * sy, hz: 0.055 * sz },
        { spread: 2.6, upward: 1.1, spin: 7.5, restitution: 0.06, friction: 0.88, density: 3.1 },
      );
    }
  }

  public spawnElectronicsBreak(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    shardCount: number,
    pcbCount: number,
  ): void {
    this.spawnGlassShatter(origin, baseVel, '#354954', shardCount);
    this.spawnParticles(origin, '#fbbf24', 12, 5.4, 0.36);
    this.spawnParticles(origin, '#7dd3fc', 10, 4.8, 0.38);
    for (let i = 0; i < pcbCount; i++) {
      const s = 0.7 + Math.random() * 0.65;
      this.spawnPiece(
        this.pcbChipGeo,
        this.pcbMat,
        origin,
        baseVel,
        { x: s, y: 1, z: s },
        { hx: 0.065 * s, hy: 0.012, hz: 0.05 * s },
        { spread: 3.5, upward: 1.9, spin: 14, restitution: 0.16, friction: 0.62, density: 1.4 },
      );
    }
    this.spawnPiece(
      this.plasticChunkGeo,
      this.plasticMat,
      origin,
      baseVel,
      { x: 1.2, y: 1, z: 1.2 },
      { hx: 0.072, hy: 0.025, hz: 0.06 },
      { spread: 2.8, upward: 1.4, spin: 10, restitution: 0.18, friction: 0.6, density: 1.1 },
    );
  }

  public spawnTableBreak(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    plankCount: number,
    splinterCount: number,
  ): void {
    this.spawnWoodBreak(origin, baseVel, plankCount, splinterCount);
    for (let i = 0; i < 3; i++) {
      this.spawnPiece(
        this.tableLegGeo,
        this.woodPlankMat,
        origin,
        baseVel,
        { x: 1, y: 0.8 + Math.random() * 0.35, z: 1 },
        { hx: 0.032, hy: 0.26, hz: 0.032 },
        { spread: 2.7, upward: 1.6, spin: 8.5, restitution: 0.14, friction: 0.7, density: 0.9 },
      );
    }
  }

  public spawnSprayCanBurst(
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    colorHex: string,
    shardCount: number,
  ): void {
    const canMat = this.getOrCreatePaintMat(colorHex);
    this.spawnParticles(origin, colorHex, 24, 5.6, 0.65);
    for (let i = 0; i < shardCount; i++) {
      const s = 0.65 + Math.random() * 0.75;
      this.spawnPiece(
        this.paintDropGeo,
        canMat,
        origin,
        baseVel,
        { x: s, y: s * 0.72, z: s },
        { hx: 0.036 * s, hy: 0.03 * s, hz: 0.036 * s },
        { spread: 5.2, upward: 2.8, spin: 18, restitution: 0.25, friction: 0.55, density: 1.5 },
      );
    }

    // Add a couple of bright crumpled aluminum shards
    this.spawnPiece(
      this.glassShardGeo,
      this.getOrCreateCanMetalMat(colorHex),
      origin,
      baseVel,
      { x: 1.15, y: 1.0, z: 1.1 },
      { hx: 0.05, hy: 0.04, hz: 0.014 },
      { spread: 4.8, upward: 2.6, spin: 22, restitution: 0.3, friction: 0.45, density: 2.4 },
    );

    // Expanding translucent paint mist cloud
    const puffMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const puffMesh = new THREE.Mesh(this.mistPuffGeo, puffMat);
    puffMesh.position.set(origin.x, origin.y, origin.z);
    puffMesh.scale.setScalar(0.35);
    this.group.add(puffMesh);
    this.mistPuffs.push({
      mesh: puffMesh,
      mat: puffMat,
      age: 0,
      maxAge: 0.52,
      maxScale: this.quality === 'high' ? 3.1 : 2.5,
    });
  }

  private getOrCreatePaintMat(colorHex: string): THREE.MeshStandardMaterial {
    const key = `paint:${colorHex}`;
    let mat = this.materialCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.25,
        metalness: 0.08,
      });
      this.materialCache.set(key, mat);
    }
    return mat;
  }

  private getOrCreateCanMetalMat(colorHex: string): THREE.MeshStandardMaterial {
    const key = `canmetal:${colorHex}`;
    let mat = this.materialCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.3,
        metalness: 0.72,
      });
      this.materialCache.set(key, mat);
    }
    return mat;
  }

  private getOrCreateGlassMat(colorHex: string): THREE.MeshStandardMaterial {
    const key = `glass:${colorHex}`;
    let mat = this.materialCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.8,
      });
      this.materialCache.set(key, mat);
    }
    return mat;
  }

  private getOrCreateCeramicMat(colorHex: string): THREE.MeshStandardMaterial {
    const key = `ceramic:${colorHex}`;
    let mat = this.materialCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.42,
        metalness: 0.04,
      });
      this.materialCache.set(key, mat);
    }
    return mat;
  }

  private spawnPiece(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    origin: { x: number; y: number; z: number },
    baseVel: { x: number; y: number; z: number },
    scale: { x: number; y: number; z: number },
    colliderHalf: { hx: number; hy: number; hz: number },
    phys: {
      spread: number;
      upward: number;
      spin: number;
      restitution: number;
      friction: number;
      density: number;
    },
  ): void {
    const maxCount = PHYSICS_CONFIG.maxDebrisCount[this.quality];
    while (this.pieces.length >= maxCount) {
      this.removePieceAt(0);
    }

    const offsetAngle = Math.random() * Math.PI * 2;
    const offsetDist = 0.04 + Math.random() * 0.11;
    const px = origin.x + Math.cos(offsetAngle) * offsetDist;
    const py = Math.max(0.08, origin.y + (Math.random() - 0.35) * 0.16);
    const pz = origin.z + Math.sin(offsetAngle) * offsetDist;

    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
      ),
    );

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(px, py, pz)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setLinvel(
        baseVel.x * 0.35 + (Math.random() - 0.5) * phys.spread * 2,
        Math.max(0.4, Math.abs(baseVel.y) * 0.25 + phys.upward * (0.4 + Math.random() * 0.9)),
        baseVel.z * 0.35 + (Math.random() - 0.5) * phys.spread * 2,
      )
      .setAngvel({
        x: (Math.random() - 0.5) * phys.spin,
        y: (Math.random() - 0.5) * phys.spin,
        z: (Math.random() - 0.5) * phys.spin,
      })
      .setLinearDamping(0.55)
      .setAngularDamping(0.75)
      .setCcdEnabled(false);

    const body = this.physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      colliderHalf.hx,
      colliderHalf.hy,
      colliderHalf.hz,
    )
      .setDensity(phys.density)
      .setRestitution(phys.restitution)
      .setFriction(phys.friction)
      .setCollisionGroups(COLLISION_GROUPS.debris);
    this.physics.world.createCollider(colliderDesc, body);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.quaternion.copy(q);
    mesh.scale.set(scale.x, scale.y, scale.z);
    mesh.castShadow = this.quality === 'high';
    mesh.receiveShadow = this.quality === 'high';
    this.group.add(mesh);

    this.pieces.push({
      mesh,
      body,
      age: 0,
      baseScaleX: scale.x,
      baseScaleY: scale.y,
      baseScaleZ: scale.z,
    });
  }

  /**
   * Launches an exact copy of a detached prop sub-part (chair leg, table brace, TV knob,
   * monitor stand, bottle cap, etc.) as a real tumbling physics body from its exact world pose.
   */
  public spawnDetachedPart(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    worldPos: THREE.Vector3,
    worldQuat: THREE.Quaternion,
    worldScale: THREE.Vector3,
    velocity: { x: number; y: number; z: number },
    particleColorHex?: string,
  ): void {
    const maxCount = PHYSICS_CONFIG.maxDebrisCount[this.quality];
    while (this.pieces.length >= maxCount) {
      this.removePieceAt(0);
    }

    if (!geometry.boundingBox) {
      geometry.computeBoundingBox();
    }
    const bb = geometry.boundingBox;
    const sizeX = bb ? (bb.max.x - bb.min.x) * Math.abs(worldScale.x) : 0.1;
    const sizeY = bb ? (bb.max.y - bb.min.y) * Math.abs(worldScale.y) : 0.1;
    const sizeZ = bb ? (bb.max.z - bb.min.z) * Math.abs(worldScale.z) : 0.1;
    const hx = Math.max(0.018, sizeX * 0.48);
    const hy = Math.max(0.018, sizeY * 0.48);
    const hz = Math.max(0.018, sizeZ * 0.48);

    const py = Math.max(Math.max(hx, hy, hz) * 0.35 + 0.03, worldPos.y);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(worldPos.x, py, worldPos.z)
      .setRotation({ x: worldQuat.x, y: worldQuat.y, z: worldQuat.z, w: worldQuat.w })
      .setLinvel(velocity.x, Math.max(1.2, velocity.y), velocity.z)
      .setAngvel({
        x: (Math.random() - 0.5) * 14,
        y: (Math.random() - 0.5) * 14,
        z: (Math.random() - 0.5) * 14,
      })
      .setLinearDamping(0.45)
      .setAngularDamping(0.6)
      .setCcdEnabled(false);

    const body = this.physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setDensity(1.8)
      .setRestitution(0.24)
      .setFriction(0.62)
      .setCollisionGroups(COLLISION_GROUPS.debris);
    this.physics.world.createCollider(colliderDesc, body);

    // Shares parent prop geometry & material (not disposed when debris expires)
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(worldPos.x, py, worldPos.z);
    mesh.quaternion.copy(worldQuat);
    mesh.scale.copy(worldScale);
    mesh.castShadow = this.quality === 'high';
    mesh.receiveShadow = this.quality === 'high';
    this.group.add(mesh);

    this.pieces.push({
      mesh,
      body,
      age: 0,
      baseScaleX: worldScale.x,
      baseScaleY: worldScale.y,
      baseScaleZ: worldScale.z,
    });

    if (particleColorHex) {
      this.spawnParticles(worldPos, particleColorHex, 7, 3.2, 0.42);
    }
  }

  private enforceCap(): void {
    const maxCount = PHYSICS_CONFIG.maxDebrisCount[this.quality];
    while (this.pieces.length > maxCount) {
      this.removePieceAt(0);
    }
  }

  private removePieceAt(index: number): void {
    const piece = this.pieces[index];
    this.group.remove(piece.mesh);
    this.physics.world.removeRigidBody(piece.body);
    this.pieces.splice(index, 1);
  }

  public update(deltaSeconds: number): void {
    const maxAge = DEBRIS_CONFIG.maxLifetimeSeconds[this.quality];
    const fadeStart = maxAge - DEBRIS_CONFIG.fadeOutSeconds;

    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      p.age += deltaSeconds;

      if (p.age >= maxAge) {
        this.removePieceAt(i);
        continue;
      }

      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      // Remove anything that somehow escaped below floor
      if (t.y < -1.5) {
        this.removePieceAt(i);
        continue;
      }

      if (p.age > fadeStart) {
        const shrink = Math.max(0.01, (maxAge - p.age) / DEBRIS_CONFIG.fadeOutSeconds);
        p.mesh.scale.set(p.baseScaleX * shrink, p.baseScaleY * shrink, p.baseScaleZ * shrink);
      }
    }

    for (let i = this.mistPuffs.length - 1; i >= 0; i--) {
      const puff = this.mistPuffs[i];
      puff.age += deltaSeconds;
      if (puff.age >= puff.maxAge) {
        this.group.remove(puff.mesh);
        puff.mat.dispose();
        this.mistPuffs.splice(i, 1);
        continue;
      }
      const t = puff.age / puff.maxAge;
      const eased = 1 - (1 - t) * (1 - t);
      puff.mesh.scale.setScalar(0.35 + eased * puff.maxScale);
      puff.mat.opacity = 0.62 * (1 - t);
    }

    let anyParticleActive = false;
    const cap = this.quality === 'high' ? MAX_PARTICLES_BUFFER : 140;
    for (let i = 0; i < cap; i++) {
      if (this.pLife[i] <= 0) continue;
      this.pAge[i] += deltaSeconds;
      const i3 = i * 3;
      if (this.pAge[i] >= this.pLife[i]) {
        this.pLife[i] = 0;
        this.pPos[i3 + 1] = -999;
        anyParticleActive = true;
        continue;
      }
      this.pVel[i3 + 1] -= 14.0 * deltaSeconds;
      const drag = Math.exp(-2.2 * deltaSeconds);
      this.pVel[i3] *= drag;
      this.pVel[i3 + 2] *= drag;
      this.pPos[i3] += this.pVel[i3] * deltaSeconds;
      this.pPos[i3 + 1] += this.pVel[i3 + 1] * deltaSeconds;
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * deltaSeconds;
      if (this.pPos[i3 + 1] < 0.03) {
        this.pPos[i3 + 1] = 0.03;
        this.pVel[i3 + 1] *= -0.25;
      }
      anyParticleActive = true;
    }
    if (anyParticleActive) {
      (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public clearAll(): void {
    while (this.pieces.length > 0) {
      this.removePieceAt(this.pieces.length - 1);
    }
    while (this.mistPuffs.length > 0) {
      const puff = this.mistPuffs.pop()!;
      this.group.remove(puff.mesh);
      puff.mat.dispose();
    }
    this.pLife.fill(0);
    this.pPos.fill(-999);
    (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.clearAll();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.glassShardGeo.dispose();
    this.ceramicChunkGeo.dispose();
    this.concreteChunkGeo.dispose();
    this.woodPlankGeo.dispose();
    this.woodSplinterGeo.dispose();
    this.pcbChipGeo.dispose();
    this.plasticChunkGeo.dispose();
    this.tableLegGeo.dispose();
    this.paintDropGeo.dispose();
    this.mistPuffGeo.dispose();
    this.woodPlankMat.dispose();
    this.woodSplinterMat.dispose();
    this.concreteMat.dispose();
    this.pcbMat.dispose();
    this.plasticMat.dispose();
    for (const mat of this.materialCache.values()) {
      mat.dispose();
    }
    this.materialCache.clear();
  }
}
