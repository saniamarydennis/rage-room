import * as THREE from 'three';
import { SoundEngine } from './audio';
import { PLAYER_CONFIG, QUALITY_PRESETS } from './config';
import { DestructionManager } from './destruction';
import { FpsTracker } from './fpsTracker';
import { GraffitiManager } from './graffiti';
import { InteractionSystem } from './interaction';
import { setupLighting, type LightingRig } from './lighting';
import { PhysicsWorld } from './physics';
import { PlayerController } from './playerController';
import { ProgressionManager } from './progression';
import { PropManager } from './props';
import { RagdollManager } from './ragdoll';
import { buildRageRoom } from './roomBuilder';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type GameSettings } from './settings';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  EngineMode,
  GraphicsQuality,
  HudSnapshot,
  MeleeWeaponKind,
  RoomBuildResult,
  RoomId,
} from './types';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererInfo = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererInfo);
  } catch {
    return true;
  }
}

export class RageRoomEngine {
  private readonly container: HTMLElement;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private lighting!: LightingRig;
  private room!: RoomBuildResult;
  private physics!: PhysicsWorld;
  private player!: PlayerController;
  private propManager!: PropManager;
  private ragdollManager!: RagdollManager;
  private graffitiManager!: GraffitiManager;
  private destruction!: DestructionManager;
  private interaction!: InteractionSystem;
  private readonly sound = new SoundEngine();
  private readonly progression = new ProgressionManager();
  private readonly fpsTracker = new FpsTracker();
  private lastHudTarget: string | null = null;
  private lastHudHeld: string | null = null;
  private lastHudCharging = false;
  private lastHudCharge = 0;
  private lastHudDebris = 0;
  private lastComboBarTick = 0;

  private mode: EngineMode = 'loading';
  private settings: GameSettings = loadSettings();
  private quality: GraphicsQuality = this.settings.quality;
  private contextLost = false;
  private errorMessage: string | null = null;

  private disposed = false;
  private frameId = 0;
  private lastTimeMs = 0;
  private initialized = false;

  private readonly boundResize: () => void;
  private readonly boundContextLost: (e: Event) => void;
  private readonly boundContextRestored: () => void;
  private readonly boundEscapeKey: (e: KeyboardEvent) => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sound.setMasterVolume(this.settings.volume);
    this.sound.setMuted(this.settings.muted);

    this.boundResize = this.handleResize.bind(this);
    this.boundContextLost = this.handleContextLost.bind(this);
    this.boundContextRestored = this.handleContextRestored.bind(this);
    this.boundEscapeKey = this.handleGlobalKeyDown.bind(this);
  }

  public async init(): Promise<void> {
    this.emitHud();

    try {
      const width = Math.max(1, this.container.clientWidth || window.innerWidth);
      const height = Math.max(1, this.container.clientHeight || window.innerHeight);

      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.setSize(width, height);
      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.touchAction = 'none';

      this.container.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(
        PLAYER_CONFIG.fovBase,
        width / height,
        0.1,
        60,
      );

      this.lighting = setupLighting(this.scene, this.renderer, this.quality, this.isSoftwareGl);
      const maxAniso = this.getTargetAnisotropy(this.quality);
      this.textures = createProceduralTextures(maxAniso);

      this.room = buildRageRoom(this.textures);
      this.scene.add(this.room.group);

      this.physics = await PhysicsWorld.create();
      if (this.disposed) {
        this.cleanupResources();
        return;
      }

      this.physics.addStaticBoxes(this.room.colliders);
      this.destruction = new DestructionManager(this.physics, this.textures, this.quality);
      this.scene.add(this.destruction.group);

      this.graffitiManager = new GraffitiManager(this.textures, this.quality);
      this.scene.add(this.graffitiManager.group);

      this.propManager = new PropManager(this.physics, this.textures);
      this.propManager.setUnlockedWeapons(this.progression.unlockedWeapons);
      this.scene.add(this.propManager.group);

      this.lighting.applyRoomTheme(this.progression.activeRoom);
      this.room.applyRoomTheme(this.progression.activeRoom);

      this.ragdollManager = new RagdollManager(this.physics, this.textures);
      this.scene.add(this.ragdollManager.group);

      this.player = new PlayerController(this.camera, this.physics, this.renderer.domElement);
      this.player.sensitivity = this.settings.sensitivity;
      this.player.invertY = this.settings.invertY;
      this.player.shakeEnabled = this.settings.shakeEnabled;
      this.player.onLand = (impactSpeed) => {
        this.sound.playLanding(impactSpeed);
      };
      this.player.onBodyMove = (x, footY, z, height, dt) => {
        const heldId = this.interaction?.getHeldId();
        this.propManager?.pushAwayFromPlayer(
          x,
          footY,
          z,
          height,
          PLAYER_CONFIG.radius,
          dt,
          heldId,
        );
        this.ragdollManager?.pushAwayFromPlayer(x, footY, z, height, PLAYER_CONFIG.radius, dt);
      };

      this.propManager.onEvent = (evt) => {
        if (evt.type === 'break') {
          this.progression.recordBreak(evt.kind);
          if (evt.isSprayCan) {
            this.sound.playSprayBurst();
            this.player.addCameraShake(0.065);
          } else {
            this.sound.playBreak(evt.material);
            const shake =
              evt.material === 'concrete'
                ? 0.046
                : evt.material === 'wood' || evt.material === 'electronics'
                  ? 0.036
                  : 0.026;
            this.player.addCameraShake(shake);
          }
          this.emitHud();
        } else if (evt.type === 'partSnap') {
          this.progression.recordPartSnap();
          this.sound.playImpact(evt.material, 8.5);
          this.player.addCameraShake(0.024);
          this.emitHud();
        } else if (evt.type === 'dent') {
          this.progression.recordDent();
          this.sound.playMetalDent();
          this.player.addCameraShake(0.018);
          this.emitHud();
        } else if (evt.type === 'knifeStick') {
          this.progression.recordKnifeStick();
          this.sound.playKnifeStick();
          this.player.addCameraShake(0.014);
          this.emitHud();
        } else if (evt.type === 'impact') {
          this.sound.playImpact(evt.material, evt.speed);
        }
      };

      this.interaction = new InteractionSystem(
        this.scene,
        this.camera,
        this.physics,
        this.player,
        this.propManager,
        this.ragdollManager,
        this.graffitiManager,
        this.destruction,
        this.sound,
        (amount) => this.player.addCameraShake(amount),
        () => {
          this.progression.recordDummyHit();
          this.emitHud();
        },
        () => this.quality,
        this.renderer.domElement,
      );

      this.player.onPointerLockChange = (locked) => {
        if (!locked && this.mode === 'playing' && this.player.lookMode === 'pointer-lock') {
          this.setMode('paused');
        }
      };

      this.applyQuality(this.quality);

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      window.addEventListener('resize', this.boundResize);
      window.addEventListener('keydown', this.boundEscapeKey);
      this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
      this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

      this.initialized = true;
      this.mode = 'menu';
      this.emitHud();

      this.lastTimeMs = performance.now();
      this.scheduleNextFrame();
    } catch (err) {
      this.mode = 'error';
      this.errorMessage =
        err instanceof Error ? err.message : 'Failed to initialize 3D engine or physics.';
      this.emitHud();
    }
  }

  public enterRoom(): void {
    if (!this.initialized || this.disposed) return;
    this.sound.unlock();
    this.setMode('playing');
    this.player.requestLookLock();
  }

  public resumeRoom(): void {
    if (!this.initialized || this.disposed) return;
    this.sound.unlock();
    this.setMode('playing');
    this.player.requestLookLock();
  }

  public pauseRoom(): void {
    if (!this.initialized || this.disposed) return;
    this.player.exitLookLock();
    this.setMode('paused');
  }

  public resetPlayer(): void {
    if (!this.initialized || this.disposed) return;
    this.player.reset();
    this.emitHud();
  }

  public resetProps(): void {
    if (!this.initialized || this.disposed) return;
    this.interaction.releaseHeld();
    this.destruction.clearAll();
    this.graffitiManager.clearAll();
    this.propManager.resetAll();
    this.ragdollManager.resetAll();
    this.emitHud();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    if (patch.quality !== undefined) {
      this.quality = patch.quality;
      if (this.initialized) {
        this.applyQuality(patch.quality);
      }
    }
    if (patch.volume !== undefined) {
      this.sound.setMasterVolume(patch.volume);
    }
    if (patch.muted !== undefined) {
      this.sound.setMuted(patch.muted);
    }
    if (this.player) {
      if (patch.sensitivity !== undefined) this.player.sensitivity = patch.sensitivity;
      if (patch.invertY !== undefined) this.player.invertY = patch.invertY;
      if (patch.shakeEnabled !== undefined) this.player.shakeEnabled = patch.shakeEnabled;
    }
    this.emitHud();
    return { ...this.settings };
  }

  public resetSettings(): GameSettings {
    return this.updateSettings({ ...DEFAULT_SETTINGS });
  }

  public setQuality(quality: GraphicsQuality): void {
    this.updateSettings({ quality });
  }

  public toggleMute(): void {
    this.updateSettings({ muted: !this.sound.isMuted() });
  }

  public setTouchMove(forward: number, right: number): void {
    this.player?.setTouchMove(forward, right);
  }

  public triggerTouchJump(): void {
    this.player?.triggerTouchJump();
  }

  public toggleTouchCrouch(): void {
    this.player?.toggleTouchCrouch();
  }

  public touchGrabOrDrop(): void {
    this.sound.unlock();
    this.interaction?.touchGrabOrDrop();
  }

  public touchPrimaryDown(): void {
    this.sound.unlock();
    this.interaction?.touchPrimaryDown();
  }

  public touchPrimaryUp(): void {
    this.interaction?.touchPrimaryUp();
  }

  public touchThrowStart(): void {
    this.sound.unlock();
    this.interaction?.touchThrowStart();
  }

  public touchThrowRelease(): void {
    this.interaction?.touchThrowRelease();
  }

  public buyWeapon(id: MeleeWeaponKind): void {
    if (!this.initialized || this.disposed) return;
    if (this.progression.buyWeapon(id)) {
      this.propManager.setUnlockedWeapons(this.progression.unlockedWeapons);
      this.sound.playPickup();
      this.emitHud();
    }
  }

  public selectOrBuyRoom(id: RoomId): void {
    if (!this.initialized || this.disposed) return;
    if (this.progression.buyOrSelectRoom(id)) {
      this.lighting.applyRoomTheme(this.progression.activeRoom);
      this.room.applyRoomTheme(this.progression.activeRoom);
      this.sound.playPickup();
      this.emitHud();
    }
  }

  public resetSavedProgress(): void {
    if (!this.initialized || this.disposed) return;
    this.interaction.releaseHeld();
    this.progression.resetAllProgress();
    this.propManager.setUnlockedWeapons(this.progression.unlockedWeapons);
    this.lighting.applyRoomTheme(this.progression.activeRoom);
    this.room.applyRoomTheme(this.progression.activeRoom);
    this.emitHud();
  }

  private getTargetAnisotropy(quality: GraphicsQuality): number {
    const preset = QUALITY_PRESETS[quality];
    if (!preset.enableAnisotropy || this.isSoftwareGl) {
      return 1;
    }
    return Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
  }

  private applyQuality(quality: GraphicsQuality): void {
    const preset = QUALITY_PRESETS[quality];
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
    this.renderer.setPixelRatio(dpr);
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.textures.setAnisotropy(this.getTargetAnisotropy(quality));
    this.room.applyQuality(quality);
    this.destruction?.setQuality(quality);
    this.graffitiManager?.setQuality(quality);
    this.lighting.applyQuality(quality, this.isSoftwareGl);
  }

  private setMode(next: EngineMode): void {
    this.mode = next;
    const playing = next === 'playing';
    this.player?.setActive(playing);
    this.interaction?.setActive(playing);
    this.emitHud();
  }

  private handleGlobalKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Backspace' && this.mode === 'playing') {
      e.preventDefault();
      this.pauseRoom();
      return;
    }

    if (e.code === 'KeyT' && !e.repeat && this.mode === 'playing') {
      this.resetProps();
      return;
    }

    if (e.code === 'KeyG' && !e.repeat && (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'menu')) {
      this.setQuality(this.quality === 'high' ? 'low' : 'high');
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
    }
  }

  private handleResize(): void {
    if (!this.initialized || this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private handleContextLost(e: Event): void {
    e.preventDefault();
    this.contextLost = true;
    this.emitHud();
  }

  private handleContextRestored(): void {
    this.contextLost = false;
    this.emitHud();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed || !this.initialized) return;

    const nowMs = performance.now();
    const deltaSeconds = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTimeMs) / 1000));
    this.lastTimeMs = nowMs;

    if (!this.contextLost) {
      // Advance player intent, held object spring, physics step (with collision damage), then sync meshes & debris
      this.player.update(deltaSeconds);
      this.interaction.update(deltaSeconds);
      const heldId = this.interaction.getHeldId();
      this.physics.step(
        deltaSeconds,
        (handleA, handleB) => {
          this.propManager.handleCollisionStart(
            handleA,
            handleB,
            heldId,
            this.destruction,
            this.quality,
            this.physics,
            this.graffitiManager,
            this.ragdollManager,
            this.player.getCollider(),
            (brokenId) => {
              this.interaction.clearHeldIfMatches(brokenId);
            },
          );
        },
        () => {
          this.propManager.capturePreStepVelocities(1 / 60);
        },
      );
      this.propManager.syncMeshes();
      this.ragdollManager.syncMeshes();
      this.destruction.update(deltaSeconds);
      this.renderer.render(this.scene, this.camera);
    }

    const progChanged = this.progression.update(deltaSeconds);
    const comboBarTick = this.progression.combo > 0 && nowMs - this.lastComboBarTick >= 80;
    const targetName = this.interaction.getTargetedName();
    const heldName = this.interaction.getHeldName();
    const charging = this.interaction.getIsCharging();
    const charge = this.interaction.getThrowCharge();
    const debrisCount = this.destruction.getCount();
    const interactionChanged =
      progChanged ||
      comboBarTick ||
      targetName !== this.lastHudTarget ||
      heldName !== this.lastHudHeld ||
      charging !== this.lastHudCharging ||
      debrisCount !== this.lastHudDebris ||
      (charging && Math.abs(charge - this.lastHudCharge) > 0.015);

    if (this.fpsTracker.record(deltaSeconds, nowMs) || interactionChanged) {
      if (comboBarTick) this.lastComboBarTick = nowMs;
      this.lastHudTarget = targetName;
      this.lastHudHeld = heldName;
      this.lastHudCharging = charging;
      this.lastHudCharge = charge;
      this.lastHudDebris = debrisCount;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private emitHud(): void {
    this.onHudUpdate({
      mode: this.mode,
      quality: this.quality,
      lookMode: this.player?.lookMode ?? 'pointer-lock',
      fps: this.fpsTracker.fps,
      minFps: this.fpsTracker.minFps,
      frameMs: this.fpsTracker.frameMs,
      isGrounded: this.player?.getGrounded() ?? true,
      isCrouching: this.player?.isCrouching ?? false,
      isSprinting: this.player?.isSprinting ?? false,
      playerPosition: this.player?.getPositionTuple() ?? [0, 0, 0],
      targetedPropName: this.interaction?.getTargetedName() ?? null,
      heldPropName: this.interaction?.getHeldName() ?? null,
      throwCharge: this.interaction?.getThrowCharge() ?? 0,
      isChargingThrow: this.interaction?.getIsCharging() ?? false,
      debrisCount: this.destruction?.getCount() ?? 0,
      muted: this.sound.isMuted(),
      score: this.progression.score,
      bestScore: this.progression.bestScore,
      money: this.progression.money,
      combo: this.progression.combo,
      comboProgress: this.progression.comboProgress,
      comboMultiplier: this.progression.comboMultiplier,
      lastRewardText: this.progression.lastRewardText,
      lastRewardSeq: this.progression.lastRewardSeq,
      unlockedWeapons: this.progression.unlockedWeapons,
      unlockedRooms: this.progression.unlockedRooms,
      activeRoom: this.progression.activeRoom,
      errorMessage: this.errorMessage,
      contextLost: this.contextLost,
    });
  }

  private cleanupResources(): void {
    this.interaction?.dispose();
    this.player?.dispose();
    this.destruction?.dispose();
    this.ragdollManager?.dispose();
    this.graffitiManager?.dispose();
    this.propManager?.dispose();
    this.physics?.dispose();
    this.room?.dispose();
    this.textures?.dispose();
    this.lighting?.dispose();
    this.sound.dispose();
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundEscapeKey);
    this.cleanupResources();
  }
}
