// Planar rigid bodies. Local +Z is forward, positive yaw turns toward +X.
// Dimensions are half-extents in metres. Mass is relative to a standard bear.
export function body(p,yaw,w,l,mass,vx=0,vz=0,spin=0) {
  const c=Math.cos(yaw), s=Math.sin(yaw);
  return {p,w,l,c,s,vx,vz,spin, inv:1/mass, inertia:3/(mass*(w*w+l*l))};
}

function reach(a,x,z) {
  return a.w*Math.abs(x*a.c-z*a.s)+a.l*Math.abs(x*a.s+z*a.c);
}

// Find the overlap of the two faces along the tangent. A square impact
// acts through the middle of the shared edge, a glancing one near a corner.
function edge(a,nx,nz,sign,depth) {
  const right=sign*(nx*a.c-nz*a.s), forward=sign*(nx*a.s+nz*a.c);
  const across=sign*forward, along=-sign*right;
  let lo=0, hi=0;
  for (const [n,t,r] of [[right,across,a.w],[forward,along,a.l]]) {
    const tip=Math.sign(n)*r*t;
    const delta=Math.abs(n)<1e-7 ? 2*r : Math.min(2*r,depth/Math.abs(n));
    const end=tip-(n<0 ? -1 : 1)*delta*t;
    if (Math.abs(n)<1e-7) { lo-=r*Math.abs(t); hi+=r*Math.abs(t); }
    else { lo+=Math.min(tip,end); hi+=Math.max(tip,end); }
  }
  return [lo,hi];
}

export function contact(a,b) {
  const dx=b.p.x-a.p.x, dz=b.p.z-a.p.z;
  const limit=a.w+a.l+b.w+b.l;
  if (Math.abs(dx)>limit || Math.abs(dz)>limit) return null;
  let depth=Infinity, nx=0, nz=0;
  for (const [x,z] of [[a.s,a.c],[a.c,-a.s],[b.s,b.c],[b.c,-b.s]]) {
    const d=dx*x+dz*z;
    const overlap=reach(a,x,z)+reach(b,x,z)-Math.abs(d);
    if (overlap<=1e-7) return null;
    if (overlap<depth) {
      depth=overlap;
      nx=d<0 ? -x : x;
      nz=d<0 ? -z : z;
    }
  }
  const [al,ah]=edge(a,nx,nz,1,depth), [bl,bh]=edge(b,nx,nz,-1,depth);
  const shift=dx*nz-dz*nx;
  const tangent=(Math.max(al,shift+bl)+Math.min(ah,shift+bh))*.5;
  const normal=reach(a,nx,nz)-depth*.5;
  const x=a.p.x+nx*normal+nz*tangent, z=a.p.z+nz*normal-nx*tangent;
  return {nx,nz,depth,x,z,front:nx*a.s+nz*a.c};
}

// Relative point velocity includes yaw. A small restitution keeps steel
// hulls heavy. Limit friction by the normal impulse so a scrape can slide.
export function resolve(a,b,hit) {
  const {x,z,nx,nz,depth}=hit;
  const ax=x-a.p.x, az=z-a.p.z, bx=x-b.p.x, bz=z-b.p.z;
  const inv=a.inv+b.inv;
  function impulse(u,v,limit) {
    const ra=az*u-ax*v, rb=bz*u-bx*v;
    const speed=(a.vx-b.vx)*u+(a.vz-b.vz)*v+ra*a.spin-rb*b.spin;
    const effective=inv+ra*ra*a.inertia+rb*rb*b.inertia;
    const j=limit===undefined ? Math.max(0,speed)*(speed>2 ? 1.07 : 1)/effective
      : Math.max(-limit,Math.min(limit,speed/effective));
    a.vx-=u*j*a.inv; a.vz-=v*j*a.inv; a.spin-=ra*j*a.inertia;
    b.vx+=u*j*b.inv; b.vz+=v*j*b.inv; b.spin+=rb*j*b.inertia;
    return {speed,j};
  }
  const {speed,j}=impulse(nx,nz);
  if (j>0) impulse(nz,-nx,.28*j);
  // Resolve existing penetration separately so it never adds kinetic energy.
  const correction=depth/inv;
  a.p.x-=nx*correction*a.inv; a.p.z-=nz*correction*a.inv;
  b.p.x+=nx*correction*b.inv; b.p.z+=nz*correction*b.inv;
  return speed;
}
