// One continuous grid. Only the playable square needs closely spaced
// vertices. The last row on each side stretches out under the distant hills.
import { THREE, clamp, lerp, rand, TAU, V, FX } from './core.js';
import { mat, tex, M, plane, grp, fuse } from './models.js';

// Tileable dry clay. Warp the boundaries of small plates, then interrupt
// the fissures in smoother patches so the whole floor isn't crazed.
function clayTexture() {
  const size = 768, cells = 24;
  const noise = n => {
    const values = Float32Array.from({length:n*n}, () => rand(-1, 1));
    return (u, v) => {
      const x = u * n, y = v * n, i = x | 0, j = y | 0;
      const a = x - i, b = y - j, p = i + j*n, q = (i+1)%n + j*n;
      return lerp(lerp(values[p], values[q], a), lerp(values[(p+n)%values.length], values[(q+n)%values.length], a), b);
    };
  };
  const broad = noise(5), medium = noise(21), fine = noise(91), grit = noise(256);
  const seed = Float32Array.from({length:cells*cells*2}, () => rand(.08, .92));
  return tex(size, size, c => {
    const tile = c.createImageData(size, size), data = tile.data;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const u = i/size, v = j/size, b = broad(u,v), m = medium(u,v), f = fine(u,v), g = grit(u,v);
      const x = u*cells + .24*m + .09*f + .03*g, y = v*cells + .21*medium(v,u) + .07*fine(v,u) + .03*g;
      let first = 9, second = 9;
      for (let row = Math.floor(y)-1; row <= Math.floor(y)+1; row++)
        for (let col = Math.floor(x)-1; col <= Math.floor(x)+1; col++) {
          const k = 2 * ((row+cells)%cells*cells + (col+cells)%cells);
          const d = (x-col-seed[k])**2 + (y-row-seed[k+1])**2;
          if (d < first) { second = first; first = d; }
          else second = Math.min(second, d);
        }
      const edge = Math.sqrt(second) - Math.sqrt(first);
      const crack = Math.max(0, 1 - edge * 14) * clamp(.34 + b + .45*m + .25*f, 0, 1);
      const shade = 216 + 13*b + 12*m + 10*f + 12*g + rand(-11,11) - 72*crack - 10*first;
      const k = 4*(j*size+i);
      data[k] = shade + 3; data[k+1] = shade; data[k+2] = shade - 5; data[k+3] = 255;
    }
    c.putImageData(tile, 0, 0);
  }, {repeat:[1, 1]});
}

// The rice is instanced separately from the soil. Each stalk group can be
// flattened by a track or blasted away without removing the entire plot.
function plantRice(scene, paddies) {
  const green = mat(0x99c848,{side:THREE.DoubleSide}), tuft=grp();
  for(let i=0;i<9;i++) {
    const a=i*2.4;
    const leaf=M(new THREE.ConeGeometry(.065,.83,3,1,true),green,.15*Math.cos(a),.38,.15*Math.sin(a),tuft);
    leaf.rotation.set(.42*Math.sin(a),0,-.42*Math.cos(a));
  }
  const ripples = tex(256,256,c=>{
    c.fillStyle='#739ea0'; c.fillRect(0,0,256,256);
    for(let i=0;i<1500;i++){
      c.fillStyle = i%4 ? '#dbf4ea40' : '#325b6155';
      c.fillRect(rand(256),rand(256),rand(2,24),rand(.4,1.3));
    }
  },{repeat:[2,2]});
  const water=mat(0xffffff,{map:ripples,roughness:.22,metalness:.12,transparent:true,opacity:.85});
  const plants=[];
  for (const [x,z,w,h] of paddies) {
    const surface=plane(w,h,water,x,-.04,z,scene);
    surface.rotation.x=-Math.PI/2;
    surface.castShadow=false;
    for (let dx=1;dx<w-.5;dx+=1.16) for (let dz=1;dz<h-.5;dz+=1.03) {
      plants.push({x:x+dx-w/2+rand(-.09,.09),z:z+dz-h/2+rand(-.08,.08)});
    }
  }
  const mesh=new THREE.InstancedMesh(fuse(tuft).children[0].geometry,green,plants.length);
  mesh.name='Rice rows';
  const transform=new THREE.Object3D();
  plants.forEach(({x,z},i)=>{
    transform.position.set(x,-.08,z);
    transform.rotation.y=rand(TAU);
    transform.scale.setScalar(rand(.7,1.18));
    transform.updateMatrix();
    mesh.setMatrixAt(i,transform.matrix);
  });
  mesh.receiveShadow=true;
  scene.add(mesh);
  const submerged=(x,z,r=0)=>paddies.some(([a,b,w,h])=>Math.abs(x-a)<w/2+r && Math.abs(z-b)<h/2+r);
  const hidden=new THREE.Matrix4().makeTranslation(0,-10,0);
  function flatten(x,z,r,blast) {
    if(!submerged(x,z,r))return;
    for(let i=0;i<plants.length;i++) {
      const q=plants[i];
      if(q.cut || (q.x-x)**2+(q.z-z)**2>r*r)continue;
      q.cut=true;
      mesh.setMatrixAt(i,hidden);
      mesh.instanceMatrix.needsUpdate=true;
    }
    if (submerged(x,z)) FX.emit(V(x,.05,z),{n:blast?18:4, color:[0xb8e3d7,0xe1f0dd,0x90baba],
      speed:blast?4:1.7, up:blast?5:2.1, life:.53, size:blast?.49:.24, g:13, glow:false, alpha:.75});
  }
  return {submerged,flatten};
}

export function valleyGround(scene, {c:[cx, cz], r:radius, paddies}) {
  // Extend the editable grid past the bears' nine-metre perimeter.
  const cell = .4, half = Math.ceil((radius + 10) / cell), edge = half + 1, n = 2 * edge + 1;
  const geo = new THREE.PlaneGeometry(1, 1, n - 1, n - 1);
  const { position, normal, uv } = geo.attributes;
  const tint = new THREE.BufferAttribute(new Float32Array(n * n * 3), 3);
  geo.setAttribute('color', tint);
  for (const attr of [position, normal, tint]) attr.setUsage(THREE.DynamicDrawUsage);

  const grain = clayTexture();
  const soil = mat(0xffffff, {
    map:grain, bumpMap:grain, bumpScale:.042, vertexColors:true, roughness:.94
  });
  const grass = new THREE.Color(0x536731), earth = new THREE.Color(0xa47553);
  const soot = new THREE.Color(0x231912), clay = new THREE.Color(0xbe8a53), color = new THREE.Color();
  const coord = i => Math.abs(i - edge) === edge ? Math.sign(i - edge) * 800 : (i - edge) * cell;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = coord(i), z = coord(j), k = j * n + i;
    position.setXYZ(k, x, 0, z);
    normal.setXYZ(k, 0, 1, 0);
    uv.setXY(k, x / 8, z / 8);
    // Break up the edge of the clearing and leave two worn lanes down the valley.
    const grassNoise = Math.sin(x * .59 + Math.cos(z * .41)) + Math.cos(.36 * z + .19 * x)
      + .55 * Math.sin(1.36 * x - z * .9) + rand(-.55, .55);
    const mud = clamp((radius + 1 - Math.hypot(x, z)) / 19 + grassNoise * .32, 0, 1);
    const lane = Math.abs(Math.abs(x - Math.sin(z * .13) * 3) - 9);
    color.copy(grass).lerp(earth, Math.max(mud, clamp((5 - lane) / 3, 0, 1) * clamp((radius + 5 - Math.abs(z)) / 9, 0, 1)));
    color.multiplyScalar(rand(.91, 1.05) + .042 * grassNoise).toArray(tint.array, k * 3);
  }
  // Cull in blocks, sharing all vertex buffers so craters and tracks cross
  // the seams. Keep the four stretched edges out of the interior bounds.
  function tile(x,z,w,h) {
    const block=new THREE.BufferGeometry();
    for (const [key,attr] of Object.entries(geo.attributes)) block.setAttribute(key,attr);
    const indices=new Uint32Array(w*h*6);
    for (let row=0;row<h;row++) {
      const start=((z+row)*(n-1)+x)*6;
      indices.set(geo.index.array.subarray(start,start+w*6),row*w*6);
    }
    block.setIndex(new THREE.BufferAttribute(indices,1));
    block.boundingBox=new THREE.Box3(V(coord(x),-1.1,coord(z)),V(coord(x+w),.4,coord(z+h)));
    block.boundingSphere=block.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh=M(block,soil,cx,0,cz,scene);
    mesh.castShadow=false;
    mesh.name='Valley soil';
  }
  const span=Math.ceil((n-3)/4);
  for (let z=1;z<n-2;z+=span) for (let x=1;x<n-2;x+=span)
    tile(x,z,Math.min(span,n-2-x),Math.min(span,n-2-z));
  tile(0,0,n-1,1);
  tile(0,n-2,n-1,1);
  tile(0,1,1,n-3);
  tile(n-2,1,1,n-3);
  const original = tint.array.slice();
  const y = k => position.getY(k);
  const grid = x => x / cell + edge;

  // Interpolate the same two triangles as PlaneGeometry, including the diagonal.
  function height(x, z) {
    const u = grid(x - cx), v = grid(z - cz);
    if (u < 1 || v < 1 || u >= n - 2 || v >= n - 2) return 0;
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i;
    return a + b < 1 ? y(k) * (1 - a - b) + y(k + 1) * a + y(k + n) * b
      : y(k + n + 1) * (a + b - 1) + y(k + 1) * (1 - b) + y(k + n) * (1 - a);
  }

  // Keep edits local, including a one-vertex border for surface normals.
  function patch(x, z, r, edit) {
    const u = grid(x - cx), v = grid(z - cz), d = r / cell;
    const left = Math.max(2, Math.floor(u - d)), right = Math.min(n - 3, Math.ceil(u + d));
    const start = Math.max(2, Math.floor(v - d)), end = Math.min(n - 3, Math.ceil(v + d));
    if (left > right || start > end) return;
    for (let j = start; j <= end; j++) for (let i = left; i <= right; i++)
      edit(j * n + i, (i - u) * cell, (j - v) * cell);
    for (let j = start - 1; j <= end + 1; j++) for (let i = left - 1; i <= right + 1; i++) {
      const k = j * n + i, nx = y(k - 1) - y(k + 1), nz = y(k - n) - y(k + n);
      const len = Math.hypot(nx, 2 * cell, nz);
      normal.setXYZ(k, nx / len, 2 * cell / len, nz / len);
    }
    for (const attr of [position, normal, tint]) {
      attr.addUpdateRange(((start - 1) * n + left - 1) * 3, ((end - start + 2) * n + right - left + 3) * 3);
      attr.needsUpdate = true;
    }
  }

  const rice = plantRice(scene,paddies);
  for (const [x,z,w,h] of paddies) {
    patch(x,z,Math.max(w,h)/2+1.2,(k,dx,dz)=>{
      const edge = Math.max(Math.abs(dx)-w/2,Math.abs(dz)-h/2);
      if (edge>1.15) return;
      // Shallow mud and a gently rounded, driveable earth bank.
      const ridge = Math.max(0,1-Math.abs(edge-.33)/.82);
      position.setY(k,.24*ridge-.17*clamp(-edge*2.6,0,1));
      color.copy(grass).lerp(earth,.32+rand(.17)).multiplyScalar(edge<0 ? .62 : 1.15)
        .toArray(tint.array,k*3);
    });
  }

  function crater(x, z, r) {
    rice.flatten(x,z,r*1.12,true);
    const phase = rand(TAU);
    patch(x, z, r * 1.45, (k, dx, dz) => {
      const angle = Math.atan2(dz, dx);
      const t = Math.hypot(dx, dz) / r * (1 + .064 * Math.sin(angle * 5 + phase) + .047 * Math.cos(angle * 9));
      if (t > 1.3) return;
      const basin = Math.max(0, 1 - (t / .76) ** 2);
      const rim = Math.max(0, 1 - Math.abs(t - .83) / .27) ** 1.5;
      const cut = -Math.min(.96, r * .235) * basin ** 1.3;
      const mound = Math.min(.39, r * .105) * rim * rand(.56, 1.28);
      // Overlapping hits deepen pits to a driveable limit. A new rim cannot cap an old hole.
      const old = y(k);
      const h = basin ? Math.max(-1.1, Math.min(old, cut + Math.min(0, old) * .44))
        : old < -.1 ? old : Math.max(old, mound);
      position.setY(k, h);
      color.fromArray(tint.array, k * 3).lerp(h < -.09 ? soot : clay,
        clamp((1.28 - t) * 2, 0, 1) * (h < -.09 ? .55 + .4 * basin : .22 + rim * .55));
      color.multiplyScalar(lerp(1, rand(.64, 1.1), clamp(1.3 - t, 0, 1))).toArray(tint.array, k * 3);
    });
  }

  function tread(x, z, yaw, length) {
    rice.flatten(x,z,.88,false);
    const s = Math.sin(yaw), c = Math.cos(yaw);
    patch(x, z, length + .65, (k, dx, dz) => {
      const across = Math.abs(dx * c - dz * s), along = dx * s + dz * c;
      if (across > .54 || Math.abs(along) > length * .5) return;
      const weight = clamp((.54 - across) * 5, 0, 1);
      position.setY(k, y(k) - weight * clamp(y(k) + .065, 0, .044));
      color.fromArray(tint.array, k * 3).lerp(soot, weight * (.46 + .22 * Math.cos(12 * along))).toArray(tint.array, k * 3);
    });
  }

  function clear(x, z, r) {
    patch(x, z, r, (k, dx, dz) => {
      const weight = clamp((r - Math.hypot(dx, dz)) / 3, 0, 1);
      position.setY(k, y(k) * (1 - weight));
      for (let i = 3 * k; i < 3 * k + 3; i++) tint.array[i] = lerp(tint.array[i], original[i], weight);
    });
  }
  return { height, crater, tread, clear, rice };
}
