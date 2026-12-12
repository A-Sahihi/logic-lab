import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function configurePBRRenderer(renderer, { exposure = 1.1, shadowType = "soft" } = {}) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = shadowType === "hard" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  return renderer;
}

export function createPBRStudioEnvironment(renderer, { intensity = 0.92 } = {}) {
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const texture = generator.fromScene(room, 0.04).texture;
  room.dispose();
  generator.dispose();
  return { texture, intensity };
}

export function createBrushedTitaniumTexture(renderer, { repeatX = 2, repeatY = 1 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#858d95");
  gradient.addColorStop(0.48, "#737c85");
  gradient.addColorStop(1, "#626c75");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 2400; i++) {
    const y = (i * 73.17) % canvas.height;
    ctx.strokeStyle = i % 5 === 0 ? "rgba(238,243,247,0.12)" : i % 3 === 0 ? "rgba(25,31,38,0.075)" : "rgba(210,218,225,0.045)";
    ctx.lineWidth = i % 11 === 0 ? 1.15 : 0.45;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y + Math.sin(i * 0.37) * 1.6);
    ctx.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    const x = (i * 137.51) % canvas.width;
    const y = (i * 71.93) % canvas.height;
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.035)" : "rgba(15,20,25,0.035)";
    ctx.fillRect(x, y, 1, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

export function createBrushedTitaniumMaterial(texture, overrides = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: 0xd1d7dc,
    map: texture,
    bumpMap: texture,
    bumpScale: 0.012,
    metalness: 0.83,
    roughness: 0.34,
    envMapIntensity: 1.14,
    clearcoat: 0.21,
    clearcoatRoughness: 0.38,
    ...overrides
  });
}


export function createPBRStudioLighting({
  hemisphereSky = 0xe8edf2,
  hemisphereGround = 0x343b43,
  hemisphereIntensity = 1.25,
  keyColor = 0xffffff,
  keyIntensity = 2,
  fillColor = 0xc9d5e2,
  fillIntensity = 0.48,
  shadowMapSize = 1536
} = {}) {
  const hemisphere = new THREE.HemisphereLight(hemisphereSky, hemisphereGround, hemisphereIntensity);
  const key = new THREE.DirectionalLight(keyColor, keyIntensity);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.035;
  const fill = new THREE.DirectionalLight(fillColor, fillIntensity);
  return { hemisphere, key, fill };
}

export function createPBRMaterialFactories() {
  return {
    standard: (color, roughness = 0.55, metalness = 0.08, extra = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }),
    physical: (color, roughness = 0.25, metalness = 0.12, extra = {}) =>
      new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: 0.55, clearcoatRoughness: 0.18, ...extra }),
    metal: (color, extra = {}) =>
      new THREE.MeshPhysicalMaterial({ color, metalness: 0.9, roughness: 0.24, envMapIntensity: 1.15, clearcoat: 0.16, ...extra }),
    polymer: (color, extra = {}) =>
      new THREE.MeshPhysicalMaterial({ color, metalness: 0.02, roughness: 0.48, clearcoat: 0.22, clearcoatRoughness: 0.38, ...extra }),
    rubber: (color, extra = {}) =>
      new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.86, ...extra }),
    ceramic: (color, extra = {}) =>
      new THREE.MeshPhysicalMaterial({ color, metalness: 0.015, roughness: 0.38, clearcoat: 0.2, clearcoatRoughness: 0.32, ...extra })
  };
}

export function configureTexture(texture, renderer, { color = true, anisotropy = true } = {}) {
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  if (anisotropy && renderer?.capabilities) {
    const maximum = renderer.capabilities.getMaxAnisotropy();
    texture.anisotropy = typeof anisotropy === "number" ? Math.min(anisotropy, maximum) : maximum;
  }
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function getPBRPixelRatio(quality = "auto", devicePixelRatio = 1, maxRatio = 2) {
  const requested = quality === "low" ? 1 : quality === "high" ? maxRatio : 1.2;
  return Math.min(Math.max(1, Number(devicePixelRatio) || 1), requested, maxRatio);
}

export function getPBRShadowMapSize(quality = "auto", maxSize = 1536) {
  const requested = quality === "low" ? 512 : quality === "high" ? maxSize : 1024;
  return Math.min(requested, maxSize);
}

export function disposePBRTexture(texture) {
  texture?.dispose();
}
