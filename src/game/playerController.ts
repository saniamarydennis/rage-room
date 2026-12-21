import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER_CONFIG, ROOM_CONFIG } from './config';
import type { PhysicsWorld, PlayerPhysicsBody } from './physics';
import type { LookMode } from './types';

// Pre-allocated math helpers (zero GC in loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _wishDir = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class PlayerController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly physics: PhysicsWorld;
  private readonly body: PlayerPhysicsBody;
  private readonly canvas: HTMLCanvasElement;

  private readonly keys = new Set<string>();
  private yaw: number = ROOM_CONFIG.spawnYaw;
  private pitch: number = ROOM_CONFIG.spawnPitch;

  private velocityX = 0;
  private velocityY = 0;
  private velocityZ = 0;

  private currentHeight: number = PLAYER_CONFIG.standHeight;
  private targetHeight: number = PLAYER_CONFIG.standHeight;
  private isGrounded = true;
  private coyoteTimer = 0;
  private headBobPhase = 0;
  private isActive = false;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private shakeIntensity = 0;
  private shakeTime = 0;
  private touchForward = 0;
  private touchRight = 0;
  private touchJumpQueued = false;
  private touchCrouch = false;

  public sensitivity = 1.0;
  public invertY = false;
  public shakeEnabled = true;

  public lookMode: LookMode = 'pointer-lock';
  public isCrouching = false;
  public isSprinting = false;
  public onPointerLockChange?: (locked: boolean) => void;
  public onReset?: () => void;
  public onLand?: (impactSpeed: number) => void;
  public onBodyMove?: (x: number, footY: number, z: number, height: number, dt: number) => void;

  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundKeyUp: (e: KeyboardEvent) => void;
  private readonly boundMouseMove: (e: MouseEvent) => void;
  private readonly boundPointerDown: (e: PointerEvent) => void;
  private readonly boundPointerUp: () => void;
  private readonly boundPointerLockChange: () => void;
  private readonly boundBlur: () => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    physics: PhysicsWorld,
    canvas: HTMLCanvasElement,
  ) {
    this.camera = camera;
    this.physics = physics;
    this.canvas = canvas;
    this.body = physics.createPlayerBody(ROOM_CONFIG.spawnPosition);

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundPointerLockChange = this.handlePointerLockChange.bind(this);
    this.boundBlur = this.clearKeys.bind(this);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointerup', this.boundPointerUp);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    window.addEventListener('blur', this.boundBlur);

    this.syncCamera(0, 0);
  }

  public setActive(active: boolean): void {
    this.isActive = active;
    if (!active) {
      this.clearKeys();
      this.isDragging = false;
    }
  }

  public requestLookLock(): void {
    try {
      const promise = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Graceful fallback when sandbox/iframe blocks Pointer Lock
          this.lookMode = 'drag';
        });
      }
    } catch {
      this.lookMode = 'drag';
    }
  }

  public exitLookLock(): void {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
  }

  public reset(): void {
    const [sx, sy, sz] = ROOM_CONFIG.spawnPosition;
    this.currentHeight = PLAYER_CONFIG.standHeight;
    this.targetHeight = PLAYER_CONFIG.standHeight;
    this.isCrouching = false;
    this.isSprinting = false;
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.yaw = ROOM_CONFIG.spawnYaw;
    this.pitch = ROOM_CONFIG.spawnPitch;
    this.headBobPhase = 0;
    this.isGrounded = true;

    const halfHeight = (this.currentHeight - PLAYER_CONFIG.radius * 2) / 2;
    this.body.collider.setHalfHeight(halfHeight);
    this.body.rigidBody.setTranslation(
      { x: sx, y: sy + this.currentHeight / 2, z: sz },
      true,
    );
    this.syncCamera(0, 0);
    this.onReset?.();
  }

  public getPositionTuple(): [number, number, number] {
    const t = this.body.rigidBody.translation();
    return [
      Math.round(t.x * 100) / 100,
      Math.round((t.y - this.currentHeight / 2) * 100) / 100,
      Math.round(t.z * 100) / 100,
    ];
  }

  public getGrounded(): boolean {
    return this.isGrounded;
  }

  public getCollider() {
    return this.body.collider;
  }

  public addCameraShake(amount: number): void {
    if (!this.shakeEnabled) return;
    this.shakeIntensity = Math.min(0.11, this.shakeIntensity + amount);
  }

  public setTouchMove(forward: number, right: number): void {
    this.touchForward = THREE.MathUtils.clamp(forward, -1, 1);
    this.touchRight = THREE.MathUtils.clamp(right, -1, 1);
  }

  public triggerTouchJump(): void {
    this.touchJumpQueued = true;
  }

  public toggleTouchCrouch(): void {
    this.touchCrouch = !this.touchCrouch;
  }

  public update(deltaSeconds: number): void {
    const dt = Math.min(deltaSeconds, 0.05);

    const pos = this.body.rigidBody.translation();
    const footY = pos.y - this.currentHeight / 2;

    // 1. Crouch handling with ceiling clearance check
    const wantsCrouch =
      this.isActive &&
      (this.touchCrouch ||
        this.keys.has('KeyC') ||
        this.keys.has('ControlLeft') ||
        this.keys.has('ControlRight'));

    if (wantsCrouch) {
      this.isCrouching = true;
      this.targetHeight = PLAYER_CONFIG.crouchHeight;
    } else if (this.isCrouching) {
      const currentTopY = footY + this.currentHeight;
      const clearanceNeeded = PLAYER_CONFIG.standHeight - this.currentHeight;
      if (
        this.physics.hasCeilingClearance(
          pos.x,
          currentTopY,
          pos.z,
          clearanceNeeded,
          this.body.collider,
        )
      ) {
        this.isCrouching = false;
        this.targetHeight = PLAYER_CONFIG.standHeight;
      }
    }

    const prevHeight = this.currentHeight;
    this.currentHeight = THREE.MathUtils.damp(
      this.currentHeight,
      this.targetHeight,
      PLAYER_CONFIG.crouchDampLambda,
      dt,
    );

    if (Math.abs(this.currentHeight - prevHeight) > 0.0005) {
      const newHalfHeight = Math.max(0.08, (this.currentHeight - PLAYER_CONFIG.radius * 2) / 2);
      this.body.collider.setHalfHeight(newHalfHeight);
    }

    // 2. Horizontal movement intent (keyboard + touch joystick)
    let inputForward = 0;
    let inputRight = 0;
    if (this.isActive) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;
      inputForward = THREE.MathUtils.clamp(inputForward + this.touchForward, -1, 1);
      inputRight = THREE.MathUtils.clamp(inputRight + this.touchRight, -1, 1);
    }

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _wishDir.set(0, 0, 0);
    _wishDir.addScaledVector(_forward, inputForward);
    _wishDir.addScaledVector(_right, inputRight);

    const isMoving = _wishDir.lengthSq() > 0.0001;
    if (isMoving) {
      _wishDir.normalize();
    }

    const wantsSprint =
      this.isActive &&
      isMoving &&
      !this.isCrouching &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      inputForward > 0;
    this.isSprinting = wantsSprint;

    const targetSpeed = this.isCrouching
      ? PLAYER_CONFIG.crouchSpeed
      : wantsSprint
        ? PLAYER_CONFIG.sprintSpeed
        : PLAYER_CONFIG.walkSpeed;

    const targetVx = isMoving ? _wishDir.x * targetSpeed : 0;
    const targetVz = isMoving ? _wishDir.z * targetSpeed : 0;

    const accel = this.isGrounded
      ? isMoving
        ? PLAYER_CONFIG.groundAcceleration
        : PLAYER_CONFIG.friction
      : PLAYER_CONFIG.airAcceleration;

    const blend = 1 - Math.exp(-accel * dt);
    this.velocityX = THREE.MathUtils.lerp(this.velocityX, targetVx, blend);
    this.velocityZ = THREE.MathUtils.lerp(this.velocityZ, targetVz, blend);

    // 3. Gravity & Jumping (with brief coyote time for crisp feel)
    if (this.isGrounded) {
      this.coyoteTimer = 0.1;
      if (this.velocityY < 0) {
        this.velocityY = -2.0; // slight downward stick for ground snapping
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.velocityY -= PLAYER_CONFIG.gravity * dt;
    }

    if (this.isActive && (this.keys.has('Space') || this.touchJumpQueued) && this.coyoteTimer > 0) {
      this.velocityY = PLAYER_CONFIG.jumpVelocity;
      this.coyoteTimer = 0;
      this.isGrounded = false;
    }
    this.touchJumpQueued = false;

    // 4. Resolve displacement against room & fixture colliders via Rapier
    const heightDeltaY = (this.currentHeight - prevHeight) * 0.5;
    const desiredTranslation = {
      x: this.velocityX * dt,
      y: this.velocityY * dt + heightDeltaY,
      z: this.velocityZ * dt,
    };

    const wasGrounded = this.isGrounded;
    const preLandVelY = this.velocityY;
    this.body.controller.computeColliderMovement(
      this.body.collider,
      desiredTranslation,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    const corrected = this.body.controller.computedMovement();
    this.isGrounded = this.body.controller.computedGrounded();

    if (!wasGrounded && this.isGrounded && preLandVelY < -4.2) {
      const fallSpeed = Math.abs(preLandVelY);
      this.addCameraShake(Math.min(0.032, (fallSpeed - 3.5) * 0.0032));
      this.onLand?.(fallSpeed);
    }

    // Stop upward velocity on ceiling bonk
    if (this.velocityY > 0 && Math.abs(corrected.y - desiredTranslation.y) > 0.01 && corrected.y < desiredTranslation.y) {
      this.velocityY = 0;
    }

    const nextPos = {
      x: pos.x + corrected.x,
      y: pos.y + corrected.y,
      z: pos.z + corrected.z,
    };

    // Update immediately so computeColliderMovement always reads fresh pose on any monitor Hz
    this.body.rigidBody.setTranslation(nextPos, true);
    this.body.rigidBody.setNextKinematicTranslation(nextPos);

    // Smoothly nudge loose dynamic props/ragdolls out of the player's path so walking never stalls
    if (this.isActive) {
      this.onBodyMove?.(
        nextPos.x,
        nextPos.y - this.currentHeight / 2,
        nextPos.z,
        this.currentHeight,
        dt,
      );
    }

    // 5. Smooth FOV widening during sprint
    const targetFov = wantsSprint ? PLAYER_CONFIG.fovSprint : PLAYER_CONFIG.fovBase;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    // 6. Subtle head-bob while walking on ground
    const horizSpeed = Math.hypot(this.velocityX, this.velocityZ);
    this.syncCamera(dt, horizSpeed);
  }

  private syncCamera(dt: number, horizSpeed: number): void {
    const t = this.body.rigidBody.translation();
    let bobY = 0;

    if (this.isActive && this.isGrounded && horizSpeed > 0.4) {
      const speedFactor = Math.min(1.3, horizSpeed / PLAYER_CONFIG.walkSpeed);
      this.headBobPhase += dt * PLAYER_CONFIG.headBobFrequency * speedFactor;
      bobY = Math.sin(this.headBobPhase) * PLAYER_CONFIG.headBobAmplitude * (this.isCrouching ? 0.5 : 1);
    } else {
      this.headBobPhase = 0;
    }

    let shakePitch = 0;
    let shakeYaw = 0;
    let shakeRoll = 0;
    if (this.shakeIntensity > 0.0004) {
      this.shakeTime += dt * 42;
      shakePitch = Math.sin(this.shakeTime * 1.13) * this.shakeIntensity;
      shakeYaw = Math.cos(this.shakeTime * 0.91) * this.shakeIntensity * 0.85;
      shakeRoll = Math.sin(this.shakeTime * 1.47) * this.shakeIntensity * 0.65;
      this.shakeIntensity *= Math.exp(-12 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    const eyeY = t.y + this.currentHeight / 2 - PLAYER_CONFIG.eyeOffsetFromTop + bobY;
    this.camera.position.set(t.x, eyeY, t.z);

    _euler.set(this.pitch + shakePitch, this.yaw + shakeYaw, shakeRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      if (this.isActive) {
        e.preventDefault();
      }
    }

    if (e.code === 'KeyR' && !e.repeat && this.isActive) {
      this.reset();
      return;
    }

    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.isActive) return;
    if (document.pointerLockElement === this.canvas) return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerUp(): void {
    this.isDragging = false;
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isActive) return;

    const ySign = this.invertY ? -1 : 1;

    if (document.pointerLockElement === this.canvas) {
      this.lookMode = 'pointer-lock';
      const sens = PLAYER_CONFIG.mouseSensitivity * this.sensitivity;
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens * ySign;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -PLAYER_CONFIG.maxPitch, PLAYER_CONFIG.maxPitch);
      return;
    }

    if (this.isDragging) {
      this.lookMode = 'drag';
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const sens = PLAYER_CONFIG.dragSensitivity * this.sensitivity;
      this.yaw -= dx * sens;
      this.pitch -= dy * sens * ySign;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -PLAYER_CONFIG.maxPitch, PLAYER_CONFIG.maxPitch);
    }
  }

  private handlePointerLockChange(): void {
    const locked = document.pointerLockElement === this.canvas;
    if (locked) {
      this.lookMode = 'pointer-lock';
    }
    this.onPointerLockChange?.(locked);
  }

  private clearKeys(): void {
    this.keys.clear();
    this.touchForward = 0;
    this.touchRight = 0;
    this.touchJumpQueued = false;
  }

  public dispose(): void {
    this.exitLookLock();
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointerup', this.boundPointerUp);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    window.removeEventListener('blur', this.boundBlur);
  }
}
