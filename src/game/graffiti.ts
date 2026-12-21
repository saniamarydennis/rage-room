import * as THREE from 'three';
import { GRAFFITI_CONFIG } from './config';
import type { ProceduralTextureSet } from './textures';
import type { GraphicsQuality } from './types';

const _worldPos = new THREE.Vector3();
const _worldNormal = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _localNormal = new THREE.Vector3();
const _parentQuat = new THREE.Quaternion();
const _quat = new THREE.Quaternion();
const _forwardZ = new THREE.Vector3(0, 0, 1);

export class GraffitiManager {
  public readonly group = new THREE.Group();
  private readonly decals: THREE.Mesh[] = [];
  private readonly geo: THREE.PlaneGeometry;
  private readonly materialCache = new Map<string, THREE.MeshBasicMaterial>();
  private readonly sprayTexture: THREE.CanvasTexture;
  private quality: GraphicsQuality;

  constructor(textures: ProceduralTextureSet, initialQuality: GraphicsQuality) {
    this.group.name = 'live-graffiti-decals';
    this.sprayTexture = textures.spraySplat;
    this.quality = initialQuality;
    this.geo = new THREE.PlaneGeometry(0.32, 0.32);
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const cap = GRAFFITI_CONFIG.maxDecals[quality];
    while (this.decals.length > cap) {
      const oldest = this.decals.shift()!;
      oldest.parent?.remove(oldest);
    }
  }

  public spray(
    hitPoint: { x: number; y: number; z: number },
    hitNormal: { x: number; y: number; z: number },
    colorHex: string,
    attachTo?: THREE.Object3D | null,
    scaleMultiplier = 1,
  ): void {
    const cap = GRAFFITI_CONFIG.maxDecals[this.quality];
    while (this.decals.length >= cap) {
      const oldest = this.decals.shift()!;
      oldest.parent?.remove(oldest);
    }

    const mat = this.getMaterial(colorHex);
    const mesh = new THREE.Mesh(this.geo, mat);

    _worldPos.set(hitPoint.x, hitPoint.y, hitPoint.z);
    _worldNormal.set(hitNormal.x, hitNormal.y, hitNormal.z);
    if (_worldNormal.lengthSq() < 0.0001) {
      _worldNormal.set(0, 1, 0);
    } else {
      _worldNormal.normalize();
    }

    const parent = attachTo ?? this.group;
    if (attachTo) {
      attachTo.updateMatrixWorld(true);
      _localPos.copy(_worldPos);
      attachTo.worldToLocal(_localPos);

      attachTo.getWorldQuaternion(_parentQuat).invert();
      _localNormal.copy(_worldNormal).applyQuaternion(_parentQuat).normalize();

      _quat.setFromUnitVectors(_forwardZ, _localNormal);
      mesh.quaternion.copy(_quat);
      mesh.rotateZ(Math.random() * Math.PI * 2);

      // Offset slightly along the object's local normal so paint hugs moving limbs & props tightly
      mesh.position.set(
        _localPos.x + _localNormal.x * 0.009,
        _localPos.y + _localNormal.y * 0.009,
        _localPos.z + _localNormal.z * 0.009,
      );
    } else {
      _quat.setFromUnitVectors(_forwardZ, _worldNormal);
      mesh.quaternion.copy(_quat);
      mesh.rotateZ(Math.random() * Math.PI * 2);

      // Offset slightly along surface normal to eliminate z-fighting
      mesh.position.set(
        _worldPos.x + _worldNormal.x * 0.012,
        _worldPos.y + _worldNormal.y * 0.012,
        _worldPos.z + _worldNormal.z * 0.012,
      );
    }

    const s = (0.72 + Math.random() * 0.62) * scaleMultiplier;
    mesh.scale.setScalar(s);
    mesh.renderOrder = 2;

    parent.add(mesh);
    this.decals.push(mesh);
  }

  public removeDecalsForParent(parentObject: THREE.Object3D): void {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const m = this.decals[i];
      if (m.parent === parentObject) {
        parentObject.remove(m);
        this.decals.splice(i, 1);
      }
    }
  }

  private getMaterial(colorHex: string): THREE.MeshBasicMaterial {
    let mat = this.materialCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        map: this.sprayTexture,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.materialCache.set(colorHex, mat);
    }
    return mat;
  }

  public clearAll(): void {
    while (this.decals.length > 0) {
      const m = this.decals.pop()!;
      m.parent?.remove(m);
    }
  }

  public dispose(): void {
    this.clearAll();
    this.geo.dispose();
    for (const mat of this.materialCache.values()) {
      mat.dispose();
    }
    this.materialCache.clear();
  }
}
