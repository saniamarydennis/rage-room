import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {
  COLLISION_GROUPS,
  GRAFFITI_CONFIG,
  INTERACTION_CONFIG,
  KNIFE_CONFIG,
  MELEE_CONFIG,
  PHYSICS_CONFIG,
} from './config';
import type { SoundEngine } from './audio';
import type { DestructionManager } from './destruction';
import type { GraffitiManager } from './graffiti';
import type { PhysicsWorld } from './physics';
import type { PlayerController } from './playerController';
import type { DynamicProp, PropManager } from './props';
import type { RagdollManager, RagdollPart } from './ragdoll';
import type { GraphicsQuality, MeleeWeaponKind } from './types';

const MELEE_SET = new Set<string>(['bat', 'hammer', 'crowbar', 'pipe', 'katana']);

// Pre-allocated math helpers (zero GC inside update loop)
const _camDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _objPos = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _throwDir = new THREE.Vector3();
const _launchVel = new THREE.Vector3();
const _dotPos = new THREE.Vector3();
const _rightAxis = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _bladeForward = new THREE.Vector3(0, 0, -1);
const _throwQuat = new THREE.Quaternion();
const _weaponEuler = new THREE.Euler();
const _weaponLocalQuat = new THREE.Quaternion();
const _weaponWorldQuat = new THREE.Quaternion();
const _toTarget = new THREE.Vector3();

export class InteractionSystem {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly physics: PhysicsWorld;
  private readonly player: PlayerController;
  private readonly propManager: PropManager;
  private readonly ragdollManager: RagdollManager;
  private readonly graffitiManager: GraffitiManager;
  private readonly destruction: DestructionManager;
  private readonly sound: SoundEngine;
  private readonly onShake: (amount: number) => void;
  private readonly onDummyHit: () => void;
  private readonly getQuality: () => GraphicsQuality;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: THREE.Scene;

  private isActive = false;
  private targetedProp: DynamicProp | null = null;
  private targetedRagdoll: RagdollPart | null = null;
  private heldProp: DynamicProp | null = null;
  private heldRagdoll: RagdollPart | null = null;
  private holdDistance: number = INTERACTION_CONFIG.defaultHoldDistance;
  private isCharging = false;
  private charge = 0;
  private isSpraying = false;
  private sprayCooldown = 0;
  private isSwinging = false;
  private swingTimer = 0;
  private swingHitFired = false;
  private pointerDownPos: { x: number; y: number } | null = null;
  private pendingClickPickup = false;

  // Lightweight 3D dotted aim arc preview shown while charging a throw
  private readonly arcGroup = new THREE.Group();
  private readonly arcDots: THREE.Mesh[] = [];
  private readonly arcDotGeo: THREE.SphereGeometry;
  private readonly arcDotMat: THREE.MeshBasicMaterial;

  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundKeyUp: (e: KeyboardEvent) => void;
  private readonly boundPointerDown: (e: PointerEvent) => void;
  private readonly boundPointerUp: (e: PointerEvent) => void;
  private readonly boundWheel: (e: WheelEvent) => void;
  private readonly boundContextMenu: (e: MouseEvent) => void;
  private readonly boundBlur: () => void;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    physics: PhysicsWorld,
    player: PlayerController,
    propManager: PropManager,
    ragdollManager: RagdollManager,
    graffitiManager: GraffitiManager,
    destruction: DestructionManager,
    sound: SoundEngine,
    onShake: (amount: number) => void,
    onDummyHit: () => void,
    getQuality: () => GraphicsQuality,
    canvas: HTMLCanvasElement,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.physics = physics;
    this.player = player;
    this.propManager = propManager;
    this.ragdollManager = ragdollManager;
    this.graffitiManager = graffitiManager;
    this.destruction = destruction;
    this.sound = sound;
    this.onShake = onShake;
    this.onDummyHit = onDummyHit;
    this.getQuality = getQuality;
    this.canvas = canvas;

    this.arcDotGeo = new THREE.SphereGeometry(0.024, 8, 8);
    this.arcDotMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    for (let i = 0; i < INTERACTION_CONFIG.aimArcSegments; i++) {
      const dot = new THREE.Mesh(this.arcDotGeo, this.arcDotMat);
      dot.visible = false;
      const scale = 1 - (i / INTERACTION_CONFIG.aimArcSegments) * 0.55;
      dot.scale.setScalar(scale);
      this.arcGroup.add(dot);
      this.arcDots.push(dot);
    }
    this.arcGroup.visible = false;
    this.scene.add(this.arcGroup);

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundWheel = this.handleWheel.bind(this);
    this.boundContextMenu = this.handleContextMenu.bind(this);
    this.boundBlur = this.cancelCharge.bind(this);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('wheel', this.boundWheel, { passive: true });
    canvas.addEventListener('contextmenu', this.boundContextMenu);
    window.addEventListener('blur', this.boundBlur);
  }

  private hasHeld(): boolean {
    return this.heldProp !== null || this.heldRagdoll !== null;
  }

  private hasTarget(): boolean {
    return this.targetedProp !== null || this.targetedRagdoll !== null;
  }

  private isMeleeWeapon(prop: DynamicProp | null): prop is DynamicProp & { kind: MeleeWeaponKind } {
    return prop !== null && MELEE_SET.has(prop.kind);
  }

  public setActive(active: boolean): void {
    this.isActive = active;
    if (!active) {
      this.cancelCharge();
      this.setTarget(null, null);
      this.arcGroup.visible = false;
    }
  }

  public getTargetedName(): string | null {
    if (this.hasHeld()) return null;
    if (this.targetedProp) return this.targetedProp.name;
    if (this.targetedRagdoll) return this.targetedRagdoll.name;
    return null;
  }

  public getHeldName(): string | null {
    if (this.heldProp) return this.heldProp.name;
    if (this.heldRagdoll) return this.heldRagdoll.name;
    return null;
  }

  public getHeldId(): string | null {
    if (this.heldProp) return this.heldProp.id;
    return null;
  }

  public getThrowCharge(): number {
    return this.charge;
  }

  public getIsCharging(): boolean {
    return this.isCharging && this.hasHeld();
  }

  public releaseHeld(): void {
    if (!this.hasHeld()) return;
    this.dropHeld(false);
  }

  public clearHeldIfMatches(propId: string): void {
    if (this.heldProp?.id === propId) {
      this.heldProp = null;
      this.cancelCharge();
    }
  }

  public touchGrabOrDrop(): void {
    if (!this.isActive) return;
    if (this.hasHeld()) {
      this.dropHeld(false);
    } else if (this.hasTarget()) {
      this.pickUpCurrentTarget();
    }
  }

  public touchPrimaryDown(): void {
    if (!this.isActive || !this.hasHeld()) return;
    if (this.isMeleeWeapon(this.heldProp)) {
      if (!this.isSwinging) {
        this.isCharging = false;
        this.charge = 0;
        this.isSwinging = true;
        this.swingTimer = 0;
        this.swingHitFired = false;
        this.sound.playSwing(this.heldProp.kind);
      }
      return;
    }
    if (this.heldProp?.kind === 'spraycan') {
      this.isSpraying = true;
      this.sprayCooldown = 0;
      return;
    }
    this.isCharging = true;
    this.charge = 0.05;
  }

  public touchPrimaryUp(): void {
    if (!this.isActive) return;
    if (this.isSpraying) {
      this.isSpraying = false;
      this.sprayCooldown = 0;
      return;
    }
    if (this.isCharging && this.hasHeld() && !this.isMeleeWeapon(this.heldProp)) {
      this.dropHeld(true);
    }
  }

  public touchThrowStart(): void {
    if (!this.isActive || !this.hasHeld()) return;
    this.isSpraying = false;
    this.isSwinging = false;
    this.isCharging = true;
    this.charge = 0.05;
  }

  public touchThrowRelease(): void {
    if (!this.isActive) return;
    if (this.isCharging && this.hasHeld()) {
      this.dropHeld(true);
    }
  }

  public update(deltaSeconds: number): void {
    if (!this.isActive) {
      this.arcGroup.visible = false;
      return;
    }

    const dt = Math.min(deltaSeconds, 0.05);
    this.camera.getWorldDirection(_camDir);

    // Crisp first-person melee weapon hold & swing animation (Bat / Sledgehammer)
    if (this.isMeleeWeapon(this.heldProp)) {
      this.setTarget(null, null);
      if (this.isCharging) {
        this.charge = Math.min(1, this.charge + dt / INTERACTION_CONFIG.chargeDuration);
      }
      this.updateMeleeWeapon(this.heldProp, dt);
      this.updateAimArc();
      return;
    }

    const heldBody = this.heldProp?.body ?? this.heldRagdoll?.body ?? null;
    const heldCollider = this.heldProp?.collider ?? this.heldRagdoll?.collider ?? null;
    const heldHalfExtent = this.heldProp?.halfExtent ?? this.heldRagdoll?.halfExtent ?? 0.2;

    if (heldBody && heldCollider) {
      this.setTarget(null, null);

      // Live graffiti spraying while holding a spray can and holding Left-Click
      if (this.heldProp?.kind === 'spraycan' && this.isSpraying) {
        this.sprayCooldown -= dt;
        if (this.sprayCooldown <= 0) {
          this.sprayCooldown = GRAFFITI_CONFIG.sprayInterval;
          const hit = this.physics.castRayAndNormal(
            { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
            { x: _camDir.x, y: _camDir.y, z: _camDir.z },
            GRAFFITI_CONFIG.sprayRange,
            this.player.getCollider(),
            heldCollider,
          );
          if (hit) {
            this.sound.playSprayHiss();
            const color = this.heldProp.sprayColor ?? '#ef4444';
            const ragPart = this.ragdollManager.getPartByColliderHandle(hit.colliderHandle);
            if (ragPart) {
              const partScale = ragPart.halfExtent < 0.2 ? 0.44 : 0.65;
              this.graffitiManager.spray(hit.point, hit.normal, color, ragPart.mesh, partScale);
            } else {
              const hitProp = this.propManager.getPropByColliderHandle(hit.colliderHandle);
              if (hitProp) {
                const propScale = Math.min(1.0, Math.max(0.38, hitProp.halfExtent * 2.0));
                this.graffitiManager.spray(hit.point, hit.normal, color, hitProp.mesh, propScale);
              } else {
                this.graffitiManager.spray(hit.point, hit.normal, color);
              }
            }
          }
        }
      }

      // Charge throw power smoothly while held throw button is down
      if (this.isCharging) {
        this.charge = Math.min(1, this.charge + dt / INTERACTION_CONFIG.chargeDuration);
      }

      // Subtle pullback while charging for clear visual weight
      const pullback = this.isCharging ? this.charge * 0.28 : 0;
      const desiredDist = Math.max(0.85, this.holdDistance + heldHalfExtent * 0.55 - pullback);

      // Raycast along aim direction (ignoring player & held item) so objects never shove INTO walls/tables
      const obstacleHit = this.physics.castRay(
        { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
        { x: _camDir.x, y: _camDir.y, z: _camDir.z },
        desiredDist + heldHalfExtent + 0.08,
        this.player.getCollider(),
        heldCollider,
      );
      const safeDist = obstacleHit
        ? Math.max(0.48, obstacleHit.toi - heldHalfExtent - 0.08)
        : desiredDist;

      _targetPos.copy(this.camera.position).addScaledVector(_camDir, safeDist);
      // Slight downward offset so the center crosshair stays unobstructed for aiming
      _targetPos.y -= 0.1 + (this.isCharging ? this.charge * 0.04 : 0);
      // Prevent shoving held items below the floor / rubber mat
      const minY = heldHalfExtent + 0.04;
      if (_targetPos.y < minY) {
        _targetPos.y = minY;
      }

      const t = heldBody.translation();
      _objPos.set(t.x, t.y, t.z);
      _delta.subVectors(_targetPos, _objPos);

      const distToTarget = _delta.length();
      if (distToTarget > INTERACTION_CONFIG.holdDropDistance) {
        this.dropHeld(false);
        return;
      }

      // Gentle velocity spring keeps held objects responsive without overpowering Rapier contacts
      const speed = Math.min(
        INTERACTION_CONFIG.holdMaxSpeed,
        distToTarget * INTERACTION_CONFIG.holdSpringStrength,
      );
      if (distToTarget > 0.001) {
        _delta.multiplyScalar(speed / distToTarget);
      } else {
        _delta.set(0, 0, 0);
      }

      heldBody.setLinvel({ x: _delta.x, y: _delta.y, z: _delta.z }, true);
      // Damp spin while holding so it feels steady in your hands
      const av = heldBody.angvel();
      const angDamp = Math.exp(-INTERACTION_CONFIG.holdAngularDamp * dt);
      heldBody.setAngvel(
        { x: av.x * angDamp, y: av.y * angDamp, z: av.z * angDamp },
        true,
      );
      heldBody.wakeUp();

      this.updateAimArc();
      return;
    }

    this.arcGroup.visible = false;

    // Raycast through Rapier so walls & tables properly block grabbing behind them
    const hit = this.physics.castRay(
      { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
      { x: _camDir.x, y: _camDir.y, z: _camDir.z },
      INTERACTION_CONFIG.reachDistance,
      this.player.getCollider(),
    );

    if (hit) {
      const prop = this.propManager.getPropByColliderHandle(hit.colliderHandle);
      if (prop) {
        this.setTarget(prop, null);
        return;
      }
      const ragdoll = this.ragdollManager.getPartByColliderHandle(hit.colliderHandle);
      this.setTarget(null, ragdoll ?? null);
    } else {
      this.setTarget(null, null);
    }
  }

  private updateMeleeWeapon(
    weapon: DynamicProp & { kind: MeleeWeaponKind },
    dt: number,
  ): void {
    const cfg = MELEE_CONFIG[weapon.kind];
    _camRight.crossVectors(_camDir, _worldUp);
    if (_camRight.lengthSq() < 0.0001) {
      _camRight.set(1, 0, 0);
    } else {
      _camRight.normalize();
    }
    _camUp.crossVectors(_camRight, _camDir).normalize();

    let ox = 0.36;
    let oy = -0.25;
    let oz = 0.62;
    let rx = weapon.kind === 'hammer' || weapon.kind === 'pipe' ? 1.25 : 1.1;
    let ry = 0.12;
    let rz = -0.18;

    if (this.isCharging) {
      ox += this.charge * 0.1;
      oy -= this.charge * 0.05;
      oz -= this.charge * 0.14;
      rx += this.charge * 0.25;
    }

    if (this.isSwinging) {
      this.swingTimer += dt;
      const p = Math.min(1, this.swingTimer / cfg.swingDuration);

      if (!this.swingHitFired && this.swingTimer >= cfg.hitTime) {
        this.swingHitFired = true;
        this.performMeleeHit(weapon);
      }

      const isHorizontalSweep =
        weapon.kind === 'bat' || weapon.kind === 'crowbar' || weapon.kind === 'katana';
      if (isHorizontalSweep) {
        // Horizontal baseball crack sweeping from right to left across crosshair
        if (p < 0.3) {
          const k = p / 0.3;
          ox += 0.22 * k;
          oy += 0.04 * k;
          oz -= 0.1 * k;
          rx -= 0.55 * k;
          ry -= 0.48 * k;
          rz -= 0.55 * k;
        } else if (p < 0.62) {
          const k = (p - 0.3) / 0.32;
          const eased = 1 - (1 - k) * (1 - k);
          ox += 0.22 - 0.78 * eased;
          oy += 0.04 - 0.06 * eased;
          oz += -0.1 + 0.22 * eased;
          rx -= 0.55 + 0.4 * eased;
          ry += -0.48 + 1.55 * eased;
          rz += -0.55 + 1.1 * eased;
        } else {
          const k = (p - 0.62) / 0.38;
          const eased = 1 - (1 - k) * (1 - k);
          ox += -0.56 * (1 - eased);
          oy += -0.02 * (1 - eased);
          oz += 0.12 * (1 - eased);
          rx += -0.95 * (1 - eased);
          ry += 1.07 * (1 - eased);
          rz += 0.55 * (1 - eased);
        }
      } else {
        // Heavy overhead sledgehammer smash
        if (p < 0.36) {
          const k = p / 0.36;
          ox -= 0.12 * k;
          oy += 0.26 * k;
          oz -= 0.12 * k;
          rx += 0.65 * k;
        } else if (p < 0.64) {
          const k = (p - 0.36) / 0.28;
          const eased = k * k;
          ox -= 0.12 + 0.08 * eased;
          oy += 0.26 - 0.52 * eased;
          oz += -0.12 + 0.28 * eased;
          rx += 0.65 - 1.95 * eased;
        } else {
          const k = (p - 0.64) / 0.36;
          const eased = 1 - (1 - k) * (1 - k);
          ox -= 0.2 * (1 - eased);
          oy -= 0.26 * (1 - eased);
          oz += 0.16 * (1 - eased);
          rx -= 1.3 * (1 - eased);
        }
      }

      if (p >= 1) {
        this.isSwinging = false;
        this.swingTimer = 0;
        this.swingHitFired = false;
      }
    }

    _targetPos
      .copy(this.camera.position)
      .addScaledVector(_camRight, ox)
      .addScaledVector(_camUp, oy)
      .addScaledVector(_camDir, oz);

    _weaponEuler.set(rx, ry, rz, 'YXZ');
    _weaponLocalQuat.setFromEuler(_weaponEuler);
    _weaponWorldQuat.copy(this.camera.quaternion).multiply(_weaponLocalQuat);

    weapon.body.setTranslation({ x: _targetPos.x, y: _targetPos.y, z: _targetPos.z }, true);
    weapon.body.setRotation(
      {
        x: _weaponWorldQuat.x,
        y: _weaponWorldQuat.y,
        z: _weaponWorldQuat.z,
        w: _weaponWorldQuat.w,
      },
      true,
    );
    weapon.mesh.position.copy(_targetPos);
    weapon.mesh.quaternion.copy(_weaponWorldQuat);
  }

  private performMeleeHit(weapon: DynamicProp & { kind: MeleeWeaponKind }): void {
    const cfg = MELEE_CONFIG[weapon.kind];
    const origin = {
      x: this.camera.position.x,
      y: this.camera.position.y,
      z: this.camera.position.z,
    };
    const hitDir = { x: _camDir.x, y: _camDir.y, z: _camDir.z };
    const quality = this.getQuality();

    const hitProps = new Set<DynamicProp>();
    const hitRagdolls = new Set<RagdollPart>();

    let directHitPropId: string | null = null;
    let directHitPoint: { x: number; y: number; z: number } | undefined;

    // 1. Direct center ray hit
    const rayHit = this.physics.castRayAndNormal(
      origin,
      hitDir,
      cfg.range,
      this.player.getCollider(),
      weapon.collider,
    );
    if (rayHit) {
      const prop = this.propManager.getPropByColliderHandle(rayHit.colliderHandle);
      if (prop && prop.id !== weapon.id) {
        hitProps.add(prop);
        directHitPropId = prop.id;
        directHitPoint = rayHit.point;
      } else {
        const rag = this.ragdollManager.getPartByColliderHandle(rayHit.colliderHandle);
        if (rag) hitRagdolls.add(rag);
      }
    }

    // 2. Forgiving forward sweep cone so swinging into bottles/table/dummies feels crisp
    if (hitProps.size < 2) {
      const candidates: Array<{ prop: DynamicProp; dist: number }> = [];
      for (const p of this.propManager.props) {
        if (p.broken || p.locked || p.id === weapon.id || hitProps.has(p)) continue;
        const pos = p.body.translation();
        _toTarget.set(pos.x - origin.x, pos.y - origin.y, pos.z - origin.z);
        const dist = _toTarget.length();
        if (dist > cfg.range + p.halfExtent * 0.6 || dist < 0.05) continue;
        _toTarget.divideScalar(dist);
        if (_toTarget.dot(_camDir) >= 0.78) {
          candidates.push({ prop: p, dist });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist);
      for (const c of candidates) {
        if (hitProps.size >= 2) break;
        hitProps.add(c.prop);
      }
    }

    if (hitRagdolls.size === 0 && hitProps.size === 0) {
      let bestPart: RagdollPart | null = null;
      let bestDist = Infinity;
      for (const part of this.ragdollManager.parts) {
        const pos = part.body.translation();
        _toTarget.set(pos.x - origin.x, pos.y - origin.y, pos.z - origin.z);
        const dist = _toTarget.length();
        if (dist > cfg.range + part.halfExtent || dist < 0.05) continue;
        _toTarget.divideScalar(dist);
        if (_toTarget.dot(_camDir) >= 0.78 && dist < bestDist) {
          bestDist = dist;
          bestPart = part;
        }
      }
      if (bestPart) hitRagdolls.add(bestPart);
    }

    if (hitProps.size > 0 || hitRagdolls.size > 0) {
      const shakeAmt =
        weapon.kind === 'hammer' || weapon.kind === 'pipe'
          ? 0.044
          : weapon.kind === 'katana'
            ? 0.028
            : 0.022;
      this.onShake(shakeAmt);
    }

    for (const prop of hitProps) {
      const strikePoint = prop.id === directHitPropId ? directHitPoint : undefined;
      const pPos = strikePoint ?? prop.body.translation();
      this.destruction.spawnParticles(pPos, prop.colorHex, 6, 3.2, 0.34);
      this.propManager.applyMeleeStrike(
        prop,
        hitDir,
        weapon.kind,
        this.destruction,
        quality,
        this.physics,
        this.graffitiManager,
        this.ragdollManager,
        this.player.getCollider(),
        undefined,
        strikePoint,
      );
    }

    for (const part of hitRagdolls) {
      const rPos = part.body.translation();
      this.destruction.spawnParticles(rPos, '#d8c3a5', 7, 3.0, 0.36);
      this.sound.playImpact('wood', weapon.kind === 'hammer' || weapon.kind === 'pipe' ? 9 : 6);
      this.onDummyHit();
      part.body.wakeUp();
      part.body.applyImpulse(
        {
          x: hitDir.x * cfg.ragdollImpulse,
          y: Math.max(1.8, hitDir.y * cfg.ragdollImpulse + 2.5),
          z: hitDir.z * cfg.ragdollImpulse,
        },
        true,
      );
    }
  }

  private updateAimArc(): void {
    const heldBody = this.heldProp?.body ?? this.heldRagdoll?.body ?? null;
    if (!heldBody || !this.isCharging) {
      this.arcGroup.visible = false;
      return;
    }

    const mass = this.heldProp?.mass ?? 2.8;
    this.computeLaunchVelocity(mass, this.charge, _launchVel);
    const t = heldBody.translation();
    const gravityY = PHYSICS_CONFIG.gravity.y;

    this.arcGroup.visible = true;
    for (let i = 0; i < this.arcDots.length; i++) {
      const stepT = (i + 1) * INTERACTION_CONFIG.aimArcStepTime;
      _dotPos.set(
        t.x + _launchVel.x * stepT,
        t.y + _launchVel.y * stepT + 0.5 * gravityY * stepT * stepT,
        t.z + _launchVel.z * stepT,
      );
      const dot = this.arcDots[i];
      dot.position.copy(_dotPos);
      dot.visible = _dotPos.y > 0.02;
    }
  }

  private computeLaunchVelocity(mass: number, power: number, out: THREE.Vector3): void {
    this.camera.getWorldDirection(_throwDir);
    _throwDir.y += INTERACTION_CONFIG.throwUpwardLift;
    _throwDir.normalize();

    // Heavier objects launch slower so weight feels distinct
    const massFactor = THREE.MathUtils.clamp(1.38 / Math.pow(mass + 0.6, 0.34), 0.52, 1.18);
    const minSpeed = 5.2 * massFactor;
    const maxSpeed = INTERACTION_CONFIG.maxThrowSpeed * massFactor;
    const easedPower = Math.max(0.08, power);
    const speed = THREE.MathUtils.lerp(minSpeed, maxSpeed, easedPower);

    out.copy(_throwDir).multiplyScalar(speed);
  }

  private pickUpProp(prop: DynamicProp): void {
    if (prop.stuck) {
      this.propManager.unstickKnife(prop);
    }
    this.heldProp = prop;
    this.heldRagdoll = null;
    this.isCharging = false;
    this.charge = 0;
    this.isSpraying = false;
    this.sprayCooldown = 0;
    this.isSwinging = false;
    this.swingTimer = 0;
    this.swingHitFired = false;
    this.holdDistance = THREE.MathUtils.clamp(
      INTERACTION_CONFIG.defaultHoldDistance + prop.halfExtent * 0.2,
      INTERACTION_CONFIG.minHoldDistance,
      INTERACTION_CONFIG.maxHoldDistance,
    );

    if (this.isMeleeWeapon(prop)) {
      prop.collider.setSensor(true);
      prop.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    } else {
      prop.collider.setCollisionGroups(COLLISION_GROUPS.heldProp);
      prop.body.setGravityScale(0, true);
      prop.body.wakeUp();
    }
    this.sound.playPickup();
    this.setTarget(null, null);
  }

  private pickUpRagdoll(part: RagdollPart): void {
    this.heldRagdoll = part;
    this.heldProp = null;
    this.isCharging = false;
    this.charge = 0;
    this.isSpraying = false;
    this.sprayCooldown = 0;
    this.isSwinging = false;
    this.swingTimer = 0;
    this.swingHitFired = false;
    this.holdDistance = THREE.MathUtils.clamp(
      INTERACTION_CONFIG.defaultHoldDistance + part.halfExtent * 0.2,
      INTERACTION_CONFIG.minHoldDistance,
      INTERACTION_CONFIG.maxHoldDistance,
    );
    part.collider.setCollisionGroups(COLLISION_GROUPS.heldProp);
    part.body.setGravityScale(0, true);
    part.body.wakeUp();
    this.sound.playPickup();
    this.setTarget(null, null);
  }

  private pickUpCurrentTarget(): void {
    if (this.targetedProp) {
      this.pickUpProp(this.targetedProp);
    } else if (this.targetedRagdoll) {
      this.pickUpRagdoll(this.targetedRagdoll);
    }
  }

  private dropHeld(isThrow: boolean): void {
    const prop = this.heldProp;
    const ragdoll = this.heldRagdoll;
    if (!prop && !ragdoll) return;

    this.heldProp = null;
    this.heldRagdoll = null;

    const body = prop?.body ?? ragdoll!.body;
    const collider = prop?.collider ?? ragdoll!.collider;
    const mass = prop?.mass ?? 2.8;

    if (prop && this.isMeleeWeapon(prop)) {
      collider.setSensor(false);
      body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    }
    collider.setCollisionGroups(COLLISION_GROUPS.prop);
    body.setGravityScale(1, true);

    if (isThrow) {
      this.sound.playThrow(this.charge);
      this.computeLaunchVelocity(mass, this.charge, _launchVel);
      body.setLinvel({ x: _launchVel.x, y: _launchVel.y, z: _launchVel.z }, true);

      if (prop && prop.kind === 'knife') {
        // Align blade forward (-Z) along throw direction and spin end-over-end
        _throwQuat.setFromUnitVectors(_bladeForward, _throwDir);
        body.setRotation(
          { x: _throwQuat.x, y: _throwQuat.y, z: _throwQuat.z, w: _throwQuat.w },
          true,
        );
        prop.thrownAsKnife = true;
        _rightAxis.crossVectors(_throwDir, _worldUp);
        if (_rightAxis.lengthSq() < 0.0001) {
          _rightAxis.set(1, 0, 0);
        } else {
          _rightAxis.normalize();
        }
        const spin = KNIFE_CONFIG.spinSpeed * (0.7 + this.charge * 0.45);
        body.setAngvel(
          { x: -_rightAxis.x * spin, y: -_rightAxis.y * spin, z: -_rightAxis.z * spin },
          true,
        );
      } else {
        // Slight tumble spin proportional to throw power
        const spin = 2.0 + this.charge * 6.5;
        body.setAngvel(
          {
            x: (Math.random() - 0.5) * spin,
            y: (Math.random() - 0.5) * spin,
            z: (Math.random() - 0.5) * spin,
          },
          true,
        );
      }
    } else {
      // Gentle forward release
      const lv = body.linvel();
      body.setLinvel(
        {
          x: THREE.MathUtils.clamp(lv.x * 0.35, -3, 3),
          y: THREE.MathUtils.clamp(lv.y * 0.35, -3, 3),
          z: THREE.MathUtils.clamp(lv.z * 0.35, -3, 3),
        },
        true,
      );
    }

    this.cancelCharge();
  }

  private setTarget(prop: DynamicProp | null, ragdoll: RagdollPart | null): void {
    if (this.targetedProp === prop && this.targetedRagdoll === ragdoll) return;
    if (this.targetedProp) {
      this.propManager.setPropHighlight(this.targetedProp, false);
    }
    if (this.targetedRagdoll) {
      this.ragdollManager.setPartHighlight(this.targetedRagdoll, false);
    }
    this.targetedProp = prop;
    this.targetedRagdoll = ragdoll;
    if (this.targetedProp) {
      this.propManager.setPropHighlight(this.targetedProp, true);
    }
    if (this.targetedRagdoll) {
      this.ragdollManager.setPartHighlight(this.targetedRagdoll, true);
    }
  }

  private cancelCharge(): void {
    this.isCharging = false;
    this.charge = 0;
    this.isSpraying = false;
    this.sprayCooldown = 0;
    this.isSwinging = false;
    this.swingTimer = 0;
    this.swingHitFired = false;
    this.pendingClickPickup = false;
    this.pointerDownPos = null;
    this.arcGroup.visible = false;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.isActive) return;

    if (e.code === 'KeyE' && !e.repeat) {
      if (this.hasHeld()) {
        this.dropHeld(false);
      } else if (this.hasTarget()) {
        this.pickUpCurrentTarget();
      }
      return;
    }

    // Trackpad-friendly alternate throw key (also used to throw spray cans, bats, and hammers)
    if (e.code === 'KeyF' && !e.repeat && this.hasHeld()) {
      this.isSpraying = false;
      this.isSwinging = false;
      this.isCharging = true;
      this.charge = 0.05;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    if (!this.isActive) return;
    if (e.code === 'KeyF' && this.isCharging && this.hasHeld()) {
      this.dropHeld(true);
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.isActive) return;

    // Right-click drops held object gently
    if (e.button === 2) {
      if (this.hasHeld()) {
        e.preventDefault();
        this.dropHeld(false);
      }
      return;
    }

    if (e.button !== 0) return;

    if (this.hasHeld()) {
      // Holding a bat or sledgehammer: Left-Click performs a melee swing (F throws!)
      if (this.isMeleeWeapon(this.heldProp)) {
        if (!this.isSwinging) {
          this.isCharging = false;
          this.charge = 0;
          this.isSwinging = true;
          this.swingTimer = 0;
          this.swingHitFired = false;
          this.sound.playSwing(this.heldProp.kind);
        }
        return;
      }

      // Holding a spray can: Left-Click sprays live graffiti onto surfaces (F throws!)
      if (this.heldProp?.kind === 'spraycan') {
        this.isSpraying = true;
        this.sprayCooldown = 0;
        return;
      }

      if (document.pointerLockElement === this.canvas) {
        this.isCharging = true;
        this.charge = 0.05;
      } else {
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
        this.isCharging = true;
        this.charge = 0.05;
      }
      return;
    }

    // Empty-handed: pick up immediately in pointer-lock mode, or on short click in drag mode
    if (document.pointerLockElement === this.canvas) {
      if (this.hasTarget()) {
        this.pickUpCurrentTarget();
      }
    } else if (this.hasTarget()) {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.pendingClickPickup = true;
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.isActive || e.button !== 0) return;

    if (this.isSpraying) {
      this.isSpraying = false;
      this.sprayCooldown = 0;
      return;
    }

    if (this.pendingClickPickup && this.pointerDownPos) {
      const moved = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y,
      );
      if (moved < 6 && !this.hasHeld() && this.hasTarget()) {
        this.pickUpCurrentTarget();
      }
      this.pendingClickPickup = false;
      this.pointerDownPos = null;
      return;
    }

    if (this.isCharging && this.hasHeld() && !this.isMeleeWeapon(this.heldProp)) {
      if (this.pointerDownPos) {
        const moved = Math.hypot(
          e.clientX - this.pointerDownPos.x,
          e.clientY - this.pointerDownPos.y,
        );
        this.pointerDownPos = null;
        // Avoid accidental throw when user was drag-looking in fallback mode
        if (moved > 10 && this.charge < 0.25) {
          this.cancelCharge();
          return;
        }
      }
      this.dropHeld(true);
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.isActive || !this.hasHeld()) return;
    const step = e.deltaY > 0 ? -0.1 : 0.1;
    this.holdDistance = THREE.MathUtils.clamp(
      this.holdDistance + step,
      INTERACTION_CONFIG.minHoldDistance,
      INTERACTION_CONFIG.maxHoldDistance,
    );
  }

  private handleContextMenu(e: MouseEvent): void {
    if (this.isActive) {
      e.preventDefault();
    }
  }

  public dispose(): void {
    this.cancelCharge();
    this.setTarget(null, null);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('wheel', this.boundWheel);
    this.canvas.removeEventListener('contextmenu', this.boundContextMenu);
    window.removeEventListener('blur', this.boundBlur);
    this.scene.remove(this.arcGroup);
    this.arcDotGeo.dispose();
    this.arcDotMat.dispose();
  }
}
