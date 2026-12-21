import RAPIER from '@dimforge/rapier3d-compat';
import { COLLISION_GROUPS, PHYSICS_CONFIG, PLAYER_CONFIG } from './config';
import type { StaticBoxSpec } from './types';

export interface PlayerPhysicsBody {
  rigidBody: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.KinematicCharacterController;
}

export class PhysicsWorld {
  public readonly world: RAPIER.World;
  private readonly eventQueue: RAPIER.EventQueue;
  private readonly pendingPairs: Array<[number, number]> = [];
  private readonly softSurfaceHandles = new Set<number>();
  private accumulator = 0;

  private constructor(world: RAPIER.World) {
    this.world = world;
    this.eventQueue = new RAPIER.EventQueue(true);
  }

  public static async create(): Promise<PhysicsWorld> {
    await RAPIER.init();
    const world = new RAPIER.World(PHYSICS_CONFIG.gravity);
    return new PhysicsWorld(world);
  }

  public addStaticBoxes(specs: StaticBoxSpec[]): void {
    for (const spec of specs) {
      const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
        spec.center[0],
        spec.center[1],
        spec.center[2],
      );
      const body = this.world.createRigidBody(bodyDesc);
      const colliderDesc = RAPIER.ColliderDesc.cuboid(
        spec.size[0] / 2,
        spec.size[1] / 2,
        spec.size[2] / 2,
      )
        .setFriction(0.75)
        .setRestitution(0.05)
        .setCollisionGroups(COLLISION_GROUPS.room);
      const col = this.world.createCollider(colliderDesc, body);
      if (spec.surface === 'soft') {
        this.softSurfaceHandles.add(col.handle);
      }
    }
  }

  public isStaticSoftSurface(handle: number): boolean {
    return this.softSurfaceHandles.has(handle);
  }

  public createPlayerBody(spawn: [number, number, number]): PlayerPhysicsBody {
    const radius = PLAYER_CONFIG.radius;
    const halfHeight = (PLAYER_CONFIG.standHeight - radius * 2) / 2;
    const centerY = spawn[1] + PLAYER_CONFIG.standHeight / 2;

    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawn[0],
      centerY,
      spawn[2],
    );
    const rigidBody = this.world.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.capsule(halfHeight, radius)
      .setFriction(0.0)
      .setRestitution(0.0)
      .setCollisionGroups(COLLISION_GROUPS.player);
    const collider = this.world.createCollider(colliderDesc, rigidBody);

    const controller = this.world.createCharacterController(0.02);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.enableAutostep(PLAYER_CONFIG.autostepHeight, PLAYER_CONFIG.autostepMinWidth, false);
    controller.enableSnapToGround(PLAYER_CONFIG.snapToGroundDist);
    controller.setSlideEnabled(true);
    controller.setApplyImpulsesToDynamicBodies(false);
    controller.setMaxSlopeClimbAngle((45 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((35 * Math.PI) / 180);

    return { rigidBody, collider, controller };
  }

  public castRay(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxDist: number,
    excludeCollider?: RAPIER.Collider,
    excludeCollider2?: RAPIER.Collider,
  ): { colliderHandle: number; toi: number } | null {
    const ray = new RAPIER.Ray(origin, dir);
    const hit = this.world.castRay(
      ray,
      maxDist,
      true,
      undefined,
      undefined,
      excludeCollider,
      undefined,
      excludeCollider2
        ? (c) => c.handle !== excludeCollider2.handle
        : undefined,
    );
    if (!hit) return null;
    return { colliderHandle: hit.collider.handle, toi: hit.timeOfImpact };
  }

  public castRayAndNormal(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxDist: number,
    excludeCollider?: RAPIER.Collider,
    excludeCollider2?: RAPIER.Collider,
  ): {
    colliderHandle: number;
    toi: number;
    point: { x: number; y: number; z: number };
    normal: { x: number; y: number; z: number };
  } | null {
    const ray = new RAPIER.Ray(origin, dir);
    const hit = this.world.castRayAndGetNormal(
      ray,
      maxDist,
      true,
      undefined,
      undefined,
      excludeCollider,
      undefined,
      excludeCollider2 ? (c) => c.handle !== excludeCollider2.handle : undefined,
    );
    if (!hit) return null;
    const pt = ray.pointAt(hit.timeOfImpact);
    return {
      colliderHandle: hit.collider.handle,
      toi: hit.timeOfImpact,
      point: { x: pt.x, y: pt.y, z: pt.z },
      normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
    };
  }

  public hasCeilingClearance(
    x: number,
    currentTopY: number,
    z: number,
    neededHeight: number,
    excludeCollider: RAPIER.Collider,
  ): boolean {
    const ray = new RAPIER.Ray({ x, y: currentTopY - 0.05, z }, { x: 0, y: 1, z: 0 });
    const hit = this.world.castRay(ray, neededHeight + 0.08, true, undefined, undefined, excludeCollider);
    return hit === null;
  }

  public step(
    deltaSeconds: number,
    onCollisionStart?: (handleA: number, handleB: number) => void,
    beforeSubStep?: () => void,
  ): void {
    const clamped = Math.min(deltaSeconds, PHYSICS_CONFIG.maxFrameDelta);
    this.accumulator += clamped;

    let steps = 0;
    while (this.accumulator >= PHYSICS_CONFIG.fixedTimestep && steps < PHYSICS_CONFIG.maxSubSteps) {
      beforeSubStep?.();
      this.world.timestep = PHYSICS_CONFIG.fixedTimestep;
      this.world.step(this.eventQueue);
      if (onCollisionStart) {
        this.pendingPairs.length = 0;
        this.eventQueue.drainCollisionEvents((handle1, handle2, started) => {
          if (started) {
            this.pendingPairs.push([handle1, handle2]);
          }
        });
        for (let i = 0; i < this.pendingPairs.length; i++) {
          const pair = this.pendingPairs[i];
          onCollisionStart(pair[0], pair[1]);
        }
      } else {
        this.eventQueue.clear();
      }
      this.accumulator -= PHYSICS_CONFIG.fixedTimestep;
      steps++;
    }
  }

  public dispose(): void {
    this.eventQueue.free();
    this.world.free();
  }
}
