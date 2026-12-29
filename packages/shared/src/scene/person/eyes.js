// Mata: bola mata basah dengan iris, kelopak yang bisa berkedip, dan alis.
import * as THREE from 'three';
import { pen } from '../canvas.js';
import { hairMat, skinMat, ball, PI } from './materials.js';

const EYE = { x: 0.232, y: 0.055, z: 0.437 };
const OPEN = -0.4; // putaran kelopak atas saat mata terbuka
let eyeMaterial = null;

function eyeMat() {
  if (eyeMaterial) {
    return eyeMaterial;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = pen(c);
  x.fillStyle = '#efe6dc';
  x.fillRect(0, 0, 512, 256);
  const disc = (r, color) => {
    x.fillStyle = color;
    x.beginPath();
    x.arc(128, 128, r, 0, 7);
    x.fill();
  };
  disc(45, '#1c0f09');
  disc(41, '#4a2a16');
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * PI * 2;
    x.strokeStyle = i % 2 ? 'rgba(150,92,45,.55)' : 'rgba(30,14,6,.5)';
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 18, 128 + Math.sin(a) * 18);
    x.lineTo(128 + Math.cos(a) * 39, 128 + Math.sin(a) * 39);
    x.stroke();
  }
  disc(20, '#050303');
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  eyeMaterial = new THREE.MeshStandardMaterial({ map, roughness: 0.08, envMapIntensity: 1.4 });
  return eyeMaterial;
}

export function addEyes({ skin, put, both, head, woman }) {
  const radius = woman ? 0.116 : 0.108;
  head.userData.lids = [];
  both((s) => {
    const eye = put(ball(radius, 20, 16), eyeMat(), s * EYE.x, EYE.y, EYE.z);
    eye.rotation.set(woman ? 0 : 0.1, s * 0.06, 0);
    // kelopak atas, dengan bulu mata di tepinya
    const lid = new THREE.Group();
    lid.position.copy(eye.position);
    lid.userData.open = woman ? -0.56 : OPEN;
    lid.rotation.set(lid.userData.open, s * 0.12, woman ? s * 0.13 : 0);
    head.add(lid);
    put(ball(radius * 1.09, 20, 10, 0, PI * 2, 0, PI / 2), skinMat(skin), 0, 0, 0, lid);
    const lash = put(
      new THREE.TorusGeometry(radius * 1.09, woman ? 0.015 : 0.009, 5, 20, PI),
      hairMat(),
      0,
      0,
      0,
      lid
    );
    lash.rotation.x = PI / 2;
    head.userData.lids.push(lid);
    const low = put(
      ball(radius * (woman ? 1.025 : 1.06), 20, 8, 0, PI * 2, PI * 0.66, PI * 0.34),
      skinMat(skin),
      s * EYE.x,
      EYE.y,
      EYE.z
    );
    low.rotation.x = woman ? -0.32 : -0.24;
  });
}
// k = 0 terbuka, 1 tertutup
export function setLids(head, k) {
  head.userData.lids?.forEach((lid) => {
    lid.rotation.x = lid.userData.open + k * 0.8;
  });
}

export function addBrows({ put, both, shape, woman }, m = hairMat()) {
  both((s) => {
    const at = (x, y) => new THREE.Vector3(s * x, y, shape.faceZ(x, y) + 0.004);
    const curve = new THREE.QuadraticBezierCurve3(
      ...(woman
        ? [at(0.125, 0.215), at(0.27, 0.3), at(0.385, 0.215)]
        : [at(0.105, 0.195), at(0.24, 0.265), at(0.375, 0.19)])
    );
    put(new THREE.TubeGeometry(curve, 10, woman ? 0.014 : 0.022, 6), m);
  });
}
