import * as THREE from 'three';
import { FacialExpressionId } from '../types/studio';

const faceCache = new Map<string, THREE.CanvasTexture>();
let contactShadowTex: THREE.CanvasTexture | null = null;
const studCache = new Map<string, THREE.CanvasTexture>();
let windowTex: THREE.CanvasTexture | null = null;

export function createFaceTexture(
  expression: FacialExpressionId,
  skinColor: string,
  hasGlasses: boolean
): THREE.CanvasTexture {
  const key = `${expression}_${skinColor}_${hasGlasses ? 'g' : 'n'}`;
  const cached = faceCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cheek blush on happy/neutral
  if (expression === 'happy') {
    ctx.fillStyle = 'rgba(244, 114, 114, 0.25)';
    ctx.beginPath();
    ctx.ellipse(64, 148, 22, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(192, 148, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#111827';
  ctx.strokeStyle = '#111827';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Eyes
  if (expression === 'cool') {
    // Sleek sunglasses built right onto face texture
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(42, 84, 76, 46, 10);
    ctx.roundRect(138, 84, 76, 46, 10);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(116, 102);
    ctx.lineTo(140, 102);
    ctx.moveTo(10, 96);
    ctx.lineTo(44, 102);
    ctx.moveTo(212, 102);
    ctx.lineTo(246, 96);
    ctx.stroke();
    // Specular reflection streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(56, 118);
    ctx.lineTo(78, 94);
    ctx.moveTo(154, 118);
    ctx.lineTo(176, 94);
    ctx.stroke();
  } else if (expression === 'surprised') {
    ctx.beginPath();
    ctx.arc(82, 108, 18, 0, Math.PI * 2);
    ctx.arc(174, 108, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(88, 102, 6, 0, Math.PI * 2);
    ctx.arc(180, 102, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(84, 108, 13, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(172, 108, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(88, 102, 4.5, 0, Math.PI * 2);
    ctx.arc(176, 102, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 9;
  if (expression === 'angry') {
    ctx.beginPath();
    ctx.moveTo(58, 70);
    ctx.lineTo(106, 86);
    ctx.moveTo(198, 70);
    ctx.lineTo(150, 86);
    ctx.stroke();
  } else if (expression === 'surprised') {
    ctx.beginPath();
    ctx.arc(82, 82, 22, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(174, 82, 22, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (expression === 'sad') {
    ctx.beginPath();
    ctx.moveTo(60, 88);
    ctx.lineTo(104, 72);
    ctx.moveTo(196, 88);
    ctx.lineTo(152, 72);
    ctx.stroke();
  }

  // Mouth
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#111827';
  ctx.fillStyle = '#111827';
  switch (expression) {
    case 'happy':
      ctx.beginPath();
      ctx.arc(128, 144, 42, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    case 'surprised':
      ctx.beginPath();
      ctx.ellipse(128, 174, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(128, 186, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'angry':
      ctx.beginPath();
      ctx.moveTo(86, 178);
      ctx.quadraticCurveTo(128, 150, 170, 178);
      ctx.stroke();
      break;
    case 'sad':
      ctx.beginPath();
      ctx.arc(128, 198, 36, Math.PI + 0.35, -0.35);
      ctx.stroke();
      break;
    case 'cool':
      ctx.beginPath();
      ctx.moveTo(92, 168);
      ctx.quadraticCurveTo(138, 178, 170, 156);
      ctx.stroke();
      break;
    default:
      ctx.beginPath();
      ctx.moveTo(94, 168);
      ctx.lineTo(162, 168);
      ctx.stroke();
      break;
  }

  // Glasses accessory frame (if not already wearing sunglasses)
  if (hasGlasses && expression !== 'cool') {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 7;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.beginPath();
    ctx.roundRect(46, 80, 70, 52, 12);
    ctx.roundRect(140, 80, 70, 52, 12);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(116, 106);
    ctx.lineTo(140, 106);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  faceCache.set(key, tex);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  if (contactShadowTex) return contactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  contactShadowTex = new THREE.CanvasTexture(canvas);
  return contactShadowTex;
}

export function createStudFloorTexture(
  baseHex: string,
  repeat = 14,
  maxAnisotropy = 1
): THREE.CanvasTexture {
  const key = `${baseHex}_${repeat}`;
  const cached = studCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle tile grid lines
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);

  // 4x4 classic Roblox baseplate studs
  for (let gx = 0; gx < 4; gx += 1) {
    for (let gy = 0; gy < 4; gy += 1) {
      const cx = gx * 64 + 32;
      const cy = gy * 64 + 32;
      // Soft shadow
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, 15, 0, Math.PI * 2);
      ctx.fill();
      // Stud top
      ctx.fillStyle = baseHex;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      // Highlight rim
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 1, 12, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  studCache.set(key, tex);
  return tex;
}

export function createBuildingWindowTexture(): THREE.CanvasTexture {
  if (windowTex) return windowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 128, 256);

  for (let row = 0; row < 6; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const lit = (row * 3 + col) % 4 !== 0;
      ctx.fillStyle = lit ? '#fef08a' : '#1e293b';
      ctx.fillRect(14 + col * 38, 16 + row * 40, 24, 24);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  windowTex = tex;
  return tex;
}
