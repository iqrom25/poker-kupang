// Kipas kartu tertutup di tangan lawan: letak tiap kartu, dipakai untuk menggambar kipasnya dan menaruh tangan di tepinya.
import * as THREE from 'three';

const SPREAD = 0.15; // jarak mendatar antar kartu
const LAYER = 0.012; // kartu berikutnya sedikit di depan kartu sebelumnya
const LEAN = -0.25; // bagian atas kartu condong ke pemegangnya
const CARD_SCALE = 0.92;

// Kartu ke-k dari n kartu. Sumbu x ke kiri pemegangnya, z ke arah meja.
export function placeFanCard(card, k, n) {
  const a = k - (n - 1) / 2;
  card.position.set(a * SPREAD, -(Math.abs(a) ** 1.7) * 0.012, k * LAYER);
  card.rotation.set(LEAN, 0, -a * 0.055);
  card.scale.setScalar(CARD_SCALE);
}

// Bidang kartu paling luar di satu sisi (1 kiri, -1 kanan), dengan titik asal di tepi luarnya.
// height = letak titik itu di sepanjang tepi, 0 di tengah kartu.
export function fanEdge(side, n, height) {
  const card = new THREE.Object3D();
  placeFanCard(card, side > 0 ? n - 1 : 0, n);
  card.updateMatrix();
  return {
    point: new THREE.Vector3(side * 0.5, height, 0).applyMatrix4(card.matrix),
    turn: card.quaternion.clone()
  };
}
