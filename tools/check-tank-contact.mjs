// Run with node tools/check-tank-contact.mjs.
import assert from 'node:assert/strict';
import {body,contact,resolve} from '../tank-contact.js';

function impact(offset=0, scale=1, speed=0) {
  const a=body({x:0,z:0},0,2,3.2,1.85,0,12);
  const b=body({x:offset,z:3+2.2*scale},0,1.65*scale,2.2*scale,scale**3,0,speed);
  const hit=contact(a,b);
  const closing=resolve(a,b,hit);
  assert.equal(contact(a,b),null);
  assert.ok(Math.abs(a.vz/a.inv+b.vz/b.inv-(12*1.85+speed*scale**3))<1e-8);
  return {a,b,closing};
}

const center=impact(), heavy=impact(0,1.75), away=impact(0,1,14);
assert.equal(center.closing,12);
assert.ok(center.a.vz>0 && center.b.vz>center.a.vz);
assert.ok(heavy.a.vz<center.a.vz && heavy.b.vz<center.b.vz);
assert.ok(!center.a.spin && !center.b.spin);
assert.equal(away.a.vz,12);
assert.equal(away.b.vz,14);
const left=impact(-2), right=impact(2);
assert.ok(left.a.spin*right.a.spin<0 && left.b.spin*right.b.spin<0);
assert.ok(right.a.vz>center.a.vz);

for (const yaw of [0,.6,Math.PI/2,Math.PI]) {
  const c=Math.cos(yaw), s=Math.sin(yaw);
  const a=body({x:0,z:0},yaw,2,3.2,1.85,2*c+9*s,9*c-2*s);
  const wall=body({x:2.1*c,z:-2.1*s},yaw,.2,8,Infinity);
  const hit=contact(a,wall);
  assert.ok(Math.abs(hit.front)<1e-8);
  assert.ok(Math.abs(resolve(a,wall,hit)-2)<1e-8);
  assert.ok(a.vx*s+a.vz*c>8 && a.vx*c-a.vz*s<.1);
  assert.equal(contact(a,wall),null);
}
console.log('Mass, momentum, glancing impacts, separation and sliding passed');
