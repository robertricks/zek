// A flood of game cartridges. Every moving one is a real rigid box (corner contacts, spin, friction) that lands on a pile
// kept as a height map. The pile grows with each one, spills when it is too steep, and wakes whatever was lying on it.
import { THREE, C, TAU, rand, clamp } from './core.js';

const S = .2, G = 9.8, HA = .155, HB = .205, HC = .03, IX = 3 / (HB * HB + HC * HC), IY = 3 / (HA * HA + HC * HC), IZ = 3 / (HA * HA + HB * HB), SLOPE = S * .4, FREE = 0, FLY = 1, REST = 2;
const CX = [1, 1, 1, 1, -1, -1, -1, -1], CY = [1, 1, -1, -1, 1, 1, -1, -1], CZ = [1, -1, 1, -1, 1, -1, 1, -1];

// room: [x0, z0, x1, z1]; solids: [x0, z0, x1, z1, top, soft]  (soft: games may lie on it); under: texture seen between them
export function makeFlood(s, { room, solids, geos, material, under, count = 2160, cap = .8 }) {
  const [X0, Z0, X1, Z1] = room, NX = Math.round((X1 - X0) / S), NZ = Math.round((Z1 - Z0) / S), NC = NX * NZ, base = new Float32Array(NC), h = new Float32Array(NC), wall = new Uint8Array(NC), cov = new Uint8Array(NC), topOf = new Int32Array(NC).fill(-1);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + (i + .5) * S, z = Z0 + (j + .5) * S; for (const [a, b, c, d, t, soft] of solids) if (x > a && x < c && z > b && z < d && t > base[j * NX + i]) { base[j * NX + i] = t; wall[j * NX + i] = soft ? 0 : 1; } }
  let open = 0; for (let c = 0; c < NC; c++) if (!wall[c]) open++;
  const K = geos.length, PER = Math.ceil(count / K), N = PER * K, P = new Float32Array(N * 3), VV = new Float32Array(N * 3), W = new Float32Array(N * 3), Q = new Float32Array(N * 4), st = new Uint8Array(N), age = new Float32Array(N), calm = new Float32Array(N), paid = new Uint8Array(N), low = new Float32Array(N), free = [];
  const mesh = geos.map(g => { const m = new THREE.InstancedMesh(g, material, PER); m.count=0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s.add(m); return m; }), dirty = new Uint8Array(K);
  const R = new Float64Array(9), nn = [0, 1, 0], obs = []; let mean = 0, hitN = 0, act = 0, scan = 0, near = 0;

  const rot = i => { const x = Q[i * 4], y = Q[i * 4 + 1], z = Q[i * 4 + 2], w = Q[i * 4 + 3]; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); };
  const tall = () => Math.abs(R[3]) * HA + Math.abs(R[4]) * HB + Math.abs(R[5]) * HC;
  // Keep physics IDs stable, but only submit occupied instances. On
  // retirement fill the vacant slot from the end of the same cover batch.
  const slot=new Int32Array(N).fill(-1);
  const owner=mesh.map(()=>new Int32Array(PER));
  const write = (i, hide) => {
    const k=i%K, batch=mesh[k], a=batch.instanceMatrix.array;
    let j=slot[i];
    dirty[k]=1;
    if(hide){
      if(j<0)return;
      const last=--batch.count;
      if(j!==last){
        a.copyWithin(j*16,last*16,last*16+16);
        const moved=owner[k][last];
        owner[k][j]=moved;
        slot[moved]=j;
      }
      slot[i]=-1;
      return;
    }
    if(j<0){
      j=batch.count++;
      owner[k][j]=i;
      slot[i]=j;
    }
    const o=j*16;
    rot(i); a[o] = R[0]; a[o + 1] = R[3]; a[o + 2] = R[6]; a[o + 3] = 0; a[o + 4] = R[1]; a[o + 5] = R[4]; a[o + 6] = R[7]; a[o + 7] = 0; a[o + 8] = R[2]; a[o + 9] = R[5]; a[o + 10] = R[8]; a[o + 11] = 0; a[o + 12] = P[i * 3]; a[o + 13] = P[i * 3 + 1]; a[o + 14] = P[i * 3 + 2]; a[o + 15] = 1; };
  for(let i=N-1;i>=0;i--)free.push(i);
  const cell = (x, z) => clamp((z - Z0) / S | 0, 0, NZ - 1) * NX + clamp((x - X0) / S | 0, 0, NX - 1);
  // height of the pile under a point, blended between cells that share the same floor
  const surf = (x, z, c0) => { const b = base[c0], fx = (x - X0) / S - .5, fz = (z - Z0) / S - .5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; let sum = 0, w = 0; for (let q = 0; q < 4; q++) { const a = i + (q & 1), d = j + (q >> 1); if (a < 0 || d < 0 || a >= NX || d >= NZ) continue; const c = d * NX + a; if (wall[c] || Math.abs(base[c] - b) > .15) continue; const k = (q & 1 ? u : 1 - u) * (q >> 1 ? v : 1 - v); sum += h[c] * k; w += k; } return b + (w > 1e-4 ? sum / w : h[c0]); };
  const slope = (x, z, c) => { const e = S * .75, dx = surf(x + e, z, c) - surf(x - e, z, c), dz = surf(x, z + e, c) - surf(x, z - e, c), k = 1 / Math.hypot(dx, 2 * e, dz); nn[0] = -dx * k; nn[1] = 2 * e * k; nn[2] = -dz * k; };
  const wake = (i, vx, vy, vz) => { if (st[i] !== REST) return; st[i] = FLY; age[i] = calm[i] = 0; const a = i * 3; VV[a] = vx; VV[a + 1] = vy; VV[a + 2] = vz; W[a] = rand(-5, 5); W[a + 1] = rand(-3, 3); W[a + 2] = rand(-5, 5); };

  // one push at one corner: r is the arm, n the direction; returns the size of the push
  const push = (a, rx, ry, rz, nx, ny, nz, dv, max) => { const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx, lx = (R[0] * cx + R[3] * cy + R[6] * cz) * IX, ly = (R[1] * cx + R[4] * cy + R[7] * cz) * IY, lz = (R[2] * cx + R[5] * cy + R[8] * cz) * IZ, ax = R[0] * lx + R[1] * ly + R[2] * lz, ay = R[3] * lx + R[4] * ly + R[5] * lz, az = R[6] * lx + R[7] * ly + R[8] * lz; const j = Math.min(max, dv / (1 + cx * ax + cy * ay + cz * az)); VV[a] += nx * j; VV[a + 1] += ny * j; VV[a + 2] += nz * j; W[a] += ax * j; W[a + 1] += ay * j; W[a + 2] += az * j; return j; };
  // Kinematic compound against each cartridge's oriented box. Keep sleeping
  // cartridges in the sweep too: scanning a subset misses fast moving wheels.
  const bodies = [], bounds = new THREE.Box3(), arm = new THREE.Vector3(), delta = new THREE.Vector3();
  const boxRadius = Math.hypot(HA, HB, HC);
  function sampleBodies(dt) {
    bounds.makeEmpty();
    let travel = 0, radius = 0;
    let previous;
    for (const b of bodies) {
      b.start.copy(b.end);
      if (b.node !== previous) b.node.updateWorldMatrix(true, false);
      previous = b.node;
      b.end.copy(b.local).applyMatrix4(b.node.matrixWorld);
      bounds.expandByPoint(b.start).expandByPoint(b.end);
      radius = Math.max(radius, b.radius);
      travel = Math.max(travel, b.end.distanceTo(b.start));
      b.velocity.subVectors(b.end, b.start).multiplyScalar(dt > 0 ? 1 / dt : 0);
    }
    bounds.expandByScalar(radius + boxRadius + .2);
    return Math.max(1, Math.ceil(travel / .06));
  }

  function contact(i, sample) {
    const a = i * 3;
    let rotated = false;
    for (let part = 0; part < bodies.length; part++) {
      const b = bodies[part], p = b.path[sample];
      const dx = p.x - P[a], dy = p.y - P[a + 1], dz = p.z - P[a + 2];
      if (dx * dx + dy * dy + dz * dz > b.reach2) continue;
      if (!rotated) { rot(i); rotated = true; }
      const x = R[0]*dx + R[3]*dy + R[6]*dz, y = R[1]*dx + R[4]*dy + R[7]*dz, z = R[2]*dx + R[5]*dy + R[8]*dz;
      let u = clamp(x, -HA, HA), v = clamp(y, -HB, HB), w = clamp(z, -HC, HC);
      // If the center is embedded, escape through the closest face.
      const inside = x === u && y === v && z === w;
      if (inside) {
        const da = HA - Math.abs(x), db = HB - Math.abs(y), dc = HC - Math.abs(z);
        if (da < db && da < dc) u = x < 0 ? -HA : HA;
        else if (db < dc) v = y < 0 ? -HB : HB;
        else w = z < 0 ? -HC : HC;
      }
      arm.set(R[0]*u + R[1]*v + R[2]*w, R[3]*u + R[4]*v + R[5]*w, R[6]*u + R[7]*v + R[8]*w);
      delta.set(arm.x - dx, arm.y - dy, arm.z - dz);
      const d = delta.length(), depth = b.radius - (inside ? -d : d);
      if (depth <= .0001 || d < 1e-9) continue;
      delta.multiplyScalar((inside ? -1 : 1) / d);
      const {x: nx, y: ny, z: nz} = delta, {x: rx, y: ry, z: rz} = arm;
      if (st[i] === REST) {
        wake(i, 0, 0, 0);
        W[a] = W[a + 1] = W[a + 2] = 0;
      }
      P[a] += nx * depth; P[a + 1] += ny * depth; P[a + 2] += nz * depth;
      const vx = VV[a] + W[a+1]*rz - W[a+2]*ry - b.velocity.x;
      const vy = VV[a+1] + W[a+2]*rx - W[a]*rz - b.velocity.y;
      const vz = VV[a+2] + W[a]*ry - W[a+1]*rx - b.velocity.z;
      const vn = nx*vx + ny*vy + nz*vz;
      if (vn >= 0) continue;
      const j = push(a, rx, ry, rz, nx, ny, nz, -vn * 1.15, 8);
      const tx = vx - vn*nx, ty = vy - vn*ny, tz = vz - vn*nz, speed = Math.hypot(tx, ty, tz);
      if (speed > .001) push(a, rx, ry, rz, -tx / speed, -ty / speed, -tz / speed, speed, j * .35);
      if (vn < -.6) hitN++;
    }
  }

  // The packed layer is a continuous surface, not a set of loose boxes.
  // Compress it beneath the actual contact patches and bank the displaced
  // volume at the sides. Normal slope relaxation fills the tracks behind.
  const pressure = new Float32Array(NC);
  function rollPile() {
    pressure.fill(Infinity);
    let ground = Infinity;
    for (const b of bodies) if (b.load) ground = Math.min(ground, b.end.y - b.radius);
    let cx = 0, cz = 0, n = 0;
    for (const b of bodies) {
      if (!b.load || b.end.y > ground + .36) continue;
      const { x, y, z } = b.end;
      cx += x; cz += z; n++;
      const i = Math.floor((x - X0) / S), j = Math.floor((z - Z0) / S);
      for (let iz = Math.max(0, j-3); iz <= Math.min(NZ-1, j+3); iz++) {
        for (let ix = Math.max(0, i-3); ix <= Math.min(NX-1, i+3); ix++) {
          const c = iz * NX + ix;
          const dx = X0 + (ix+.5)*S - x, dz = Z0 + (iz+.5)*S - z;
          const dist = Math.sqrt(dx*dx + dz*dz);
          const limit = Math.max(.025, y - b.radius - .035) + .65 * Math.max(0, dist - b.radius);
          pressure[c] = Math.min(pressure[c], limit);
        }
      }
    }
    if (!n) return;
    cx /= n; cz /= n;
    for (let c = 0; c < NC; c++) {
      if (h[c] <= pressure[c] || base[c]) continue;
      const dx = X0 + (c % NX + .5)*S - cx, dz = Z0 + ((c / NX | 0) + .5)*S - cz;
      const k = .84 / Math.max(.01, Math.hypot(dx, dz)), bank = cell(cx + k*dx, cz + k*dz);
      if (base[bank] || cov[bank] || bank === c) continue;
      const moved = Math.min(h[c] - pressure[c], Math.max(0, 1 - h[bank]));
      h[bank] += moved; h[c] -= moved;
    }
  }

  const settle = i => { const a = i * 3, c = cell(P[a], P[a + 2]); st[i] = REST; rot(i); low[i] = tall(); const t = topOf[c]; if (t >= 0 && t !== i && st[t] === REST) { P[t * 3 + 1] -= .022; write(t); } topOf[c] = i; write(i); if (paid[i]) return; paid[i] = 1; const gain = clamp((cap - mean) / .2, 0, 1) * .05; if (gain <= 0) return; const ci = c % NX, cj = c / NX | 0; for (let q = 0; q < 9; q++) { const x = ci + q % 3 - 1, z = cj + (q / 3 | 0) - 1; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; const d = z * NX + x; if (!wall[d] && !cov[d] && Math.abs(base[d] - base[c]) < .15) h[d] += gain; } };
  const retire = i => { st[i] = FREE; free.push(i); write(i, true); };

  const sub = (i, dt) => {
    const a = i * 3; age[i] += dt; VV[a + 1] -= G * dt; const ox = P[a], oz = P[a + 2]; let x = ox + VV[a] * dt, z = oz + VV[a + 2] * dt; P[a + 1] += VV[a + 1] * dt;
    if (x < X0 + .16 || x > X1 - .16) { VV[a] *= -.4; x = clamp(x, X0 + .16, X1 - .16); W[a + 2] += rand(-4, 4); } if (z < Z0 + .16 || z > Z1 - .16) { VV[a + 2] *= -.4; z = clamp(z, Z0 + .16, Z1 - .16); W[a] += rand(-4, 4); }
    const y = P[a + 1], c0 = cell(ox, oz); if (base[cell(x, z)] > y + .06 && base[c0] <= y + .06) { if (base[cell(x, oz)] > y + .06) { VV[a] *= -.4; x = ox; } if (base[cell(x, z)] > y + .06) { VV[a + 2] *= -.4; z = oz; } W[a] += rand(-5, 5); W[a + 1] += rand(-5, 5); hitN++; }
    for (const o of obs) { if (y > o.top) continue; const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || .01, r = o.r + .14; if (d < r) { const nx = dx / d, nz = dz / d, vn = (VV[a] - o.vx) * nx + (VV[a + 2] - o.vz) * nz; x = o.x + nx * r; z = o.z + nz * r; if (vn < 0) { VV[a] -= vn * 1.35 * nx; VV[a + 2] -= vn * 1.35 * nz; if (o.sp > 1.2) VV[a + 1] += rand(1, 3.4); W[a] += rand(-6, 6); W[a + 1] += rand(-6, 6); hitN++; } } }
    { const dx = x - C.pos.x, dy = y - C.pos.y, dz = z - C.pos.z, d = Math.hypot(dx, dy, dz); if (d < .8 && age[i] < 5) return retire(i); if (d < 1.5) { const k = (1.5 - d) * 80 * dt / d; VV[a] += dx * k; VV[a + 1] += dy * k; VV[a + 2] += dz * k; } } // never into the lens
    P[a] = x; P[a + 2] = z;
    const q = i * 4, hx = W[a] * dt * .5, hy = W[a + 1] * dt * .5, hz = W[a + 2] * dt * .5, qx = Q[q], qy = Q[q + 1], qz = Q[q + 2], qw = Q[q + 3]; let nx = qx + hx * qw + hy * qz - hz * qy, ny = qy + hy * qw + hz * qx - hx * qz, nz = qz + hz * qw + hx * qy - hy * qx, nw = qw - hx * qx - hy * qy - hz * qz; const l = 1 / Math.hypot(nx, ny, nz, nw); Q[q] = nx * l; Q[q + 1] = ny * l; Q[q + 2] = nz * l; Q[q + 3] = nw * l;
    const c = cell(x, z); if (wall[c]) { if (age[i] > 5) retire(i); return; } const g = surf(x, z, c); if (y - .27 > g) return;
    rot(i); slope(x, z, c); let deep = 0, touch = 0; const v0 = VV[a + 1];
    for (let k = 0; k < 8; k++) {
      const u = CX[k] * HA, v = CY[k] * HB, w = CZ[k] * HC, rx = R[0] * u + R[1] * v + R[2] * w, ry = R[3] * u + R[4] * v + R[5] * w, rz = R[6] * u + R[7] * v + R[8] * w, pen = g - (nn[0] * rx + nn[2] * rz) / nn[1] - (P[a + 1] + ry); if (pen <= 0) continue; touch++; if (pen > deep) deep = pen;
      let vx = VV[a] + W[a + 1] * rz - W[a + 2] * ry, vy = VV[a + 1] + W[a + 2] * rx - W[a] * rz, vz = VV[a + 2] + W[a] * ry - W[a + 1] * rx; const vn = vx * nn[0] + vy * nn[1] + vz * nn[2]; if (vn >= 0) continue;
      const j = push(a, rx, ry, rz, nn[0], nn[1], nn[2], -vn * (vn < -1.2 ? 1.3 : 1), 99); vx -= vn * nn[0]; vy -= vn * nn[1]; vz -= vn * nn[2]; const vt = Math.hypot(vx, vy, vz); if (vt > .001) push(a, rx, ry, rz, -vx / vt, -vy / vt, -vz / vt, vt, j * .45);
    }
    if (!touch) return; P[a + 1] += Math.max(0, deep - .012) * .4; const f = Math.exp(-5 * dt); W[a] *= f; W[a + 1] *= f; W[a + 2] *= f;
    if (v0 < -2.4) { hitN++; const t = topOf[c]; if (t >= 0 && t !== i && Math.random() < .55) wake(t, VV[a] * .55 + rand(-.7, .7), rand(.9, 2.2), VV[a + 2] * .55 + rand(-.7, .7)); } // the jet digs into what is already there
    const e = VV[a] ** 2 + VV[a + 1] ** 2 + VV[a + 2] ** 2, r = W[a] ** 2 + W[a + 1] ** 2 + W[a + 2] ** 2; if (e < .16 && r < 3) calm[i] += dt; else calm[i] = 0; if (calm[i] > .12 || age[i] > 6) settle(i);
  };

  // too steep: move some of the heap downhill
  function spill(c, d) {
    const e = base[c] + h[c] - base[d] - h[d];
    if (e > SLOPE && !cov[d]) {
      const m = Math.min(h[c], (e - SLOPE) * .22);
      h[c] -= m; h[d] += m;
    } else if (e < -SLOPE && !cov[c]) {
      const m = Math.min(h[d], (-e - SLOPE) * .22);
      h[d] -= m; h[c] += m;
    }
  }
  function relax(n = 1) {
    while (n--) {
      let sum = 0;
      for (let j = 0, c = 0; j < NZ; j++) {
        for (let i = 0; i < NX; i++, c++) {
          if (wall[c]) continue;
          if (!n) sum += h[c];
          if (i + 1 < NX && !wall[c + 1]) spill(c, c + 1);
          if (j + 1 < NZ && !wall[c + NX]) spill(c, c + NX);
        }
      }
      if (!n) mean = sum / open;
    }
  }
  const shove = dt => { cov.fill(0); for (const o of obs) { o.vx = dt ? (o.x - o.px) / dt : 0; o.vz = dt ? (o.z - o.pz) / dt : 0; o.px = o.x; o.pz = o.z; o.sp = Math.min(9, Math.hypot(o.vx, o.vz)); const m = Math.ceil(o.r / S), ci = (o.x - X0) / S | 0, cj = (o.z - Z0) / S | 0; for (let j = cj - m; j <= cj + m; j++) for (let i = ci - m; i <= ci + m; i++) if (i >= 0 && j >= 0 && i < NX && j < NZ && Math.hypot(X0 + (i + .5) * S - o.x, Z0 + (j + .5) * S - o.z) < o.r) cov[j * NX + i] = 1; for (let j = cj - m; j <= cj + m; j++) for (let i = ci - m; i <= ci + m; i++) { const c = j * NX + i; if (i < 1 || j < 1 || i >= NX - 1 || j >= NZ - 1 || !cov[c] || h[c] < .001) continue; const dx = X0 + (i + .5) * S - o.x, dz = Z0 + (j + .5) * S - o.z, d = Math.abs(dx) > Math.abs(dz) ? c + (dx > 0 ? 1 : -1) : c + (dz > 0 ? NX : -NX), t = h[c] * .5; if (!wall[d]) { h[d] += t; h[c] -= t; } } } };

  // what shows between the top layers: the same covers, dark
  const ug = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX - 1, NZ - 1); ug.rotateX(-Math.PI / 2); const up = ug.attributes.position, un = ug.attributes.normal; for (let c = 0; c < NC; c++) { up.setXYZ(c, X0 + (c % NX + .5) * S, -.06, Z0 + ((c / NX | 0) + .5) * S); un.setXYZ(c, 0, 1, 0); ug.attributes.uv.setXY(c, up.getX(c) / 2.6, up.getZ(c) / 2.6); } const um = new THREE.Mesh(ug, new THREE.MeshStandardMaterial({ map: under, color: 0x6a6470, roughness: 1 })); um.material.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPile;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPile = position;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPile;').replace('#include <map_fragment>', 'vec3 pn = abs(normalize(cross(dFdx(vPile), dFdy(vPile)))); vec2 pu = pn.y > .62 ? vPile.xz : pn.x > pn.z ? vPile.zy : vPile.xy; diffuseColor *= texture2D(map, pu / 2.6);'); }; /* steep sides get the covers face on, not smeared */ um.receiveShadow = true; um.frustumCulled = false; s.add(um);
  const drape = () => { const y = c => h[c] > .1 ? base[c] + h[c] - .085 : base[c] ? base[c] - .1 : -.06; for (let c = 0; c < NC; c++) { let v = y(c); if (wall[c]) { v = -.06; const i = c % NX; if (i && !wall[c - 1]) v = Math.max(v, y(c - 1)); if (i < NX - 1 && !wall[c + 1]) v = Math.max(v, y(c + 1)); if (c >= NX && !wall[c - NX]) v = Math.max(v, y(c - NX)); if (c < NC - NX && !wall[c + NX]) v = Math.max(v, y(c + NX)); } up.array[c * 3 + 1] = v; } up.needsUpdate = true; };

  const api = {
    obs, get mean() { return mean; }, get active() { return act; }, get left() { return free.length; }, get hits() { return hitN; }, clearHits() { hitN = 0; }, h, base, N,
    block(x, z, r, top) { const o = { x, z, r, top, px: x, pz: z, vx: 0, vz: 0, sp: 0 }; obs.push(o); return o; },
    height: (x, z) => { const c = cell(x, z); return surf(x, z, c); },
    track(parts, load = false) {
      for (const [node, x, y, z, radius] of parts) {
        const local = new THREE.Vector3(x, y, z), end = node.localToWorld(local.clone());
        bodies.push({ node, local, radius, load, end, start: end.clone(), path: [], reach2: (radius + boxRadius) ** 2, velocity: new THREE.Vector3() });
      }
    },
    // fire one out of the hose
    spawn(x, y, z, vx, vy, vz) { for (let k = 0; k < 7; k++) { let near = 9; for (let t = .05; t < 1; t += .07) near = Math.min(near, Math.hypot(x + vx * t - C.pos.x, y + vy * t - G * t * t / 2 - C.pos.y, z + vz * t - C.pos.z)); if (near > 1.35) break; if (k === 6) { vx *= .3; vz *= .3; break; } const a = (k % 2 ? -1 : 1) * (k + 1) * .22, u = vx * Math.cos(a) - vz * Math.sin(a); vz = vx * Math.sin(a) + vz * Math.cos(a); vx = u; } /* the hose sprays round whoever is filming */ const i = free.pop(); if (i === undefined) return false; const a = i * 3, q = i * 4; st[i] = FLY; age[i] = calm[i] = paid[i] = 0; P[a] = x; P[a + 1] = y; P[a + 2] = z; VV[a] = vx; VV[a + 1] = vy; VV[a + 2] = vz; W[a] = rand(-9, 9); W[a + 1] = rand(-6, 6); W[a + 2] = rand(-9, 9); let n = 0; for (let k = 0; k < 4; k++) { Q[q + k] = rand(-1, 1); n += Q[q + k] ** 2; } n = 1 / Math.sqrt(n || 1); for (let k = 0; k < 4; k++) Q[q + k] *= n; return true; },
    // start with some already lying around: hf(x, z) is how deep
    fill(hf, keep = 420) { shove(0); for (let c = 0; c < NC; c++) if (!wall[c] && !cov[c]) h[c] = Math.max(0, hf(X0 + (c % NX + .5) * S, Z0 + ((c / NX | 0) + .5) * S)); relax(50); const L = []; let vol = 0; for (let c = 0; c < NC; c++) if (h[c] > .02 && !cov[c] && !wall[c]) { L.push(c); vol++; } if (!L.length) return; const e = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), up3 = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(); for (let n = Math.min(N - keep, vol * S * S * 21 | 0); n > 0; n--) { const i = free.pop(), a = i * 3, c = L[Math.random() * L.length | 0], x = X0 + (c % NX + Math.random()) * S, z = Z0 + ((c / NX | 0) + Math.random()) * S; slope(x, z, c); q0.setFromUnitVectors(up3, v.set(nn[0], nn[1], nn[2])); q1.setFromEuler(e.set(rand(-.42, .42), rand(-.42, .42), rand(TAU))); q0.multiply(q1); Q[i * 4] = q0.x; Q[i * 4 + 1] = q0.y; Q[i * 4 + 2] = q0.z; Q[i * 4 + 3] = q0.w; P[a] = x; P[a + 2] = z; P[a + 1] = Math.max(base[c] + .03, surf(x, z, c) + rand(-.07, .05)); st[i] = REST; paid[i] = 1; rot(i); low[i] = tall(); topOf[c] = i; write(i); } drape(); mesh.forEach(m => { m.instanceMatrix.needsUpdate = true; }); },
    step(dt) {
      shove(dt); relax(2);
      const n = dt > .02 ? 2 : 1, d = Math.min(dt, .05);
      const substeps = bodies.length ? Math.max(n, sampleBodies(dt)) : n;
      if (bodies.length) {
        // All nearby boxes see the same sweep. Interpolate once per part per
        // substep, preserving the complete scan of sleeping cartridges.
        for (const b of bodies) for (let k = 0; k < substeps; k++) {
          const p = b.path[k] ??= new THREE.Vector3();
          p.lerpVectors(b.start, b.end, (k + 1) / substeps);
        }
        rollPile();
      }
      act = 0;
      for (let i = 0; i < N; i++) {
        if (st[i] === FREE) continue;
        const a = i * 3;
        const local = bodies.length && P[a] >= bounds.min.x && P[a] <= bounds.max.x &&
          P[a+1] >= bounds.min.y && P[a+1] <= bounds.max.y && P[a+2] >= bounds.min.z && P[a+2] <= bounds.max.z;
        if (!local && st[i] === REST) continue;
        const steps = local ? substeps : n;
        for (let k = 1; k <= steps; k++) {
          if (st[i] === FLY) sub(i, d / steps);
          if (st[i] === FREE) break;
          if (local) contact(i, k - 1);
        }
        if (st[i] === FLY) { act++; write(i); }
      }
      // look over some of the resting ones: is the ground still there, are they buried, is somebody walking through?
      const hard = free.length < 160; for (let k = 0; k < 360; k++) { const i = scan = (scan + 1) % N; if (st[i] !== REST) continue; const a = i * 3, x = P[a], z = P[a + 2], c = cell(x, z), g = surf(x, z, c), y = P[a + 1]; if (y + low[i] < g - (hard ? .05 : .1)) { retire(i); continue; } if (y - low[i] > g + .07) { wake(i, nn[0] = rand(-.2, .2), 0, rand(-.2, .2)); continue; } for (const o of obs) { const dx = x - o.x, dz = z - o.z, q = Math.hypot(dx, dz) || .01; if (q < o.r + .1 && y < o.top) { const v = .8 + o.sp * .7; wake(i, dx / q * v + o.vx * .4, .8 + o.sp * .4, dz / q * v + o.vz * .4); break; } } }
      if (bodies.length || ++near % 3 === 0) drape(); for (let k = 0; k < K; k++) if (dirty[k]) { dirty[k] = 0; mesh[k].instanceMatrix.needsUpdate = true; }
    },
  }; return api;
}
