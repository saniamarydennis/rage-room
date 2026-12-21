import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GraphicsQuality, RoomId } from './types';
import { QUALITY_PRESETS } from './config';
import { getRoomTheme } from './progression';

export interface LightingRig {
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  workbenchLight: THREE.PointLight;
  applyQuality: (quality: GraphicsQuality, isSoftwareGl: boolean) => void;
  applyRoomTheme: (roomId: RoomId) => void;
  dispose: () => void;
}

export function setupLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  initialQuality: GraphicsQuality,
  isSoftwareGl: boolean,
): LightingRig {
  // Zero-dependency procedural studio environment for authentic metal & glass reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.65;
  pmremGenerator.dispose();

  scene.background = new THREE.Color('#131418');
  scene.fog = new THREE.Fog('#131418', 8, 25);

  // Gritty cool ambient vs muted warm floor bounce
  const fillLight = new THREE.HemisphereLight('#9fb2cc', '#4a3a2f', 0.8);
  fillLight.position.set(0, 4.2, 0);
  scene.add(fillLight);

  // Overhead shop key light with harsher warm-amber contrast
  const keyLight = new THREE.DirectionalLight('#ffecd0', 2.05);
  keyLight.position.set(2.4, 7.5, 2.2);
  keyLight.target.position.set(-0.4, 0, -1.2);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);
  scene.add(keyLight.target);

  // Subtle reddish-amber rim from exit/observation side for unsettled atmosphere
  const rimLight = new THREE.DirectionalLight('#c47462', 0.65);
  rimLight.position.set(-6, 3.2, -3.5);
  rimLight.target.position.set(1, 1.0, 0);
  scene.add(rimLight);
  scene.add(rimLight.target);

  // Warm task light suspended over the back workbench
  const workbenchLight = new THREE.PointLight('#ffcf8b', 6.5, 8.5, 1.8);
  workbenchLight.position.set(-1.3, 2.75, -4.45);
  workbenchLight.castShadow = false;
  scene.add(workbenchLight);

  const applyQuality = (quality: GraphicsQuality, softwareGl: boolean) => {
    const preset = QUALITY_PRESETS[quality];
    const castShadows = preset.shadowsEnabled && !softwareGl;

    renderer.shadowMap.enabled = castShadows;
    keyLight.castShadow = castShadows;
    if (castShadows) {
      keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
    }

    workbenchLight.visible = preset.enablePracticalLights;

    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = preset.fogNear;
      scene.fog.far = preset.fogFar;
    }
  };

  const applyRoomTheme = (roomId: RoomId) => {
    const theme = getRoomTheme(roomId);
    scene.background = new THREE.Color(theme.backgroundHex);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(theme.fogHex);
    }
    fillLight.color.set(theme.fillSkyHex);
    fillLight.groundColor.set(theme.fillGroundHex);
    fillLight.intensity = theme.fillIntensity;
    keyLight.color.set(theme.keyColorHex);
    keyLight.intensity = theme.keyIntensity;
    rimLight.color.set(theme.rimColorHex);
    rimLight.intensity = theme.rimIntensity;
    workbenchLight.color.set(theme.workbenchColorHex);
    workbenchLight.intensity = theme.workbenchIntensity;
  };

  applyQuality(initialQuality, isSoftwareGl);

  return {
    keyLight,
    fillLight,
    rimLight,
    workbenchLight,
    applyQuality,
    applyRoomTheme,
    dispose() {
      envTarget.dispose();
      scene.environment = null;
    },
  };
}
