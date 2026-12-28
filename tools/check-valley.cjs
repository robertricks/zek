// node tools/check-valley.cjs http://127.0.0.1:PORT/ with Playwright installed.
// Set VALLEY_PREVIEWS to a directory to capture the in-game views.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function check(browser, mode) {
  const mobile = mode==='touch';
  const page = await browser.newPage(mobile
    ? {viewport:{width:844,height:390},hasTouch:true,isMobile:true}
    : {viewport:{width:1280,height:720}});
  try {
    await page.addInitScript(()=>{let seed=301; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
    page.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());});
    const direct = mode!=='battle';
    // A stale or missing Volvo module must never prevent the tank battle from starting.
    const driveRequests=[];
    page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/drive-game.js'))driveRequests.push(r.url());});
    page.on('requestfailed',r=>console.warn(mode,r.url().split('?')[0],r.failure()?.errorText));
    await page.goto(new URL(direct ? '?scene=15&battle=tank' : '?scene=15',process.argv[2]).href);
    await page.waitForFunction(()=>!document.querySelector('#boot')||document.querySelector('#boot.ready'),null,{timeout:75000});
    if(await page.locator('#boot.ready').count())await page.click('#boot');
    await page.waitForFunction(()=>{if(window.__G?.scene?.userData.dog){__G.manual=true;return true;}});
    assert.deepEqual(driveRequests,[]);
    if (direct) {
      assert.equal(await page.locator('.ready,#dialog.on,#card.on').count(),0);
      assert.equal(await page.locator('.combat').count(),1);
      assert.equal(await page.evaluate(()=>__G.scene.userData.dog.E.filter(e=>e.st==='fly').length),4);
    } else {
      assert.equal(await page.locator('.combat').count(),0);
      await page.evaluate(async()=>{
        const {step}=await import('./core.js');
        for(let i=0;i<3600&&!document.querySelector('.ready');i++){step(1/30); await Promise.resolve();}
      });
      await page.getByRole('button',{name:'Go',exact:true}).click();
    }
    const tick=t=>page.evaluate(async t=>{const {step}=await import('./core.js');for(let i=0;i<Math.round(t*30);i++){step(1/30);await Promise.resolve();}},t);
    async function snap(name){
      if(!process.env.VALLEY_PREVIEWS)return;
      await page.evaluate(async()=>{(await import('./core.js')).draw();});
      await page.screenshot({path:process.env.VALLEY_PREVIEWS+'/'+name+'.png'});
    }
    if (!mobile) await page.mouse.move(640,340);
    await tick(.4);
    const layout=await page.evaluate(()=>{
      const {props}=__G.scene.userData.dog;
      return Object.fromEntries(['drum','wheel','cart','rack'].map(kind=>[kind,props.filter(o=>o.kind===kind).length]));
    });
    assert.deepEqual(layout,{drum:5,wheel:3,cart:4,rack:4});
    const aimAt=async(x,y,z)=>{
      const p=await page.evaluate(async ([x,y,z])=>{
        const {toScreen,V}=await import('./core.js');
        return toScreen(V(x,y,z));
      },[x,y,z]);
      await page.mouse.move(p.x,p.y);
    };
    if (direct) assert.equal(await page.locator('#fade').evaluate(el=>el.style.opacity),'0');
    if (mode==='cover') await snap('direct-battle');
    if (mobile) {
      await snap('touch-start');
      const stick=await page.locator('.stick').boundingBox();
      assert.ok(stick);
      const session=await page.context().newCDPSession(page);
      const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
      const drive={x:stick.x+stick.width/2,y:stick.y+14,id:1};
      await touch('touchStart',[drive]);
      await tick(.6);
      await touch('touchStart',[drive,{x:541,y:239,id:2}]);
      await tick(1.4);
      await touch('touchEnd',[]);
      await tick(1.5);
      await snap('touch-drive');
      assert.ok(await page.evaluate(()=>{
        const {T,props,shots}=__G.scene.userData.dog;
        return T.root.position.z>18 && props.some(o=>o.kind==='fence'&&!o.up)
          && shots.some(o=>o.t>0) && !__G.mouse.down;
      }), 'Simultaneous touch drive, fire and release');
      await page.click('#btnSkip');
      await tick(.3);
      assert.ok(await page.evaluate(()=>!__G.mgDone && !document.querySelector('.stick')));
    } else if (mode==='models') {
      // Inspect the actual battle meshes under the scene lighting.
      const motion=await page.evaluate(async()=>{
        const {step}=await import('./core.js');
        const {E}=__G.scene.userData.dog;
        const belts=new Set(E.flatMap(e=>[e.left.instanceMatrix,e.right.instanceMatrix]));
        const start=E[0].left.instanceMatrix.array.slice();
        let locked=false,recoil=false;
        for(let i=0;i<160;i++) {
          step(1/30);
          locked ||= E.some(e=>e.st==='fly' && e.optics.material.emissiveIntensity>4);
          recoil ||= E.some(e=>e.st==='fly' && e.gun.position.z<.9);
        }
        return {locked,recoil,independent:belts.size,rolling:start.some((v,i)=>v!==E[0].left.instanceMatrix.array[i])};
      });
      assert.deepEqual(motion,{locked:true,recoil:true,independent:24,rolling:true});
      const guards=await page.evaluate(async()=>{
        const {step}=await import('./core.js');
        const e=__G.scene.userData.dog.E[11];
        e.st='fly'; e.live=false; e.p.set(30,0,71); e.spin=0; e.lastYaw=e.yaw=0;
        return [1.2,-1.2,0].map(angle=>{
          e.ty=angle;
          step(1/300);
          return e.guards.map(g=>g.position.y);
        });
      });
      assert.ok(guards[0][0]<.7 && guards[0][1]>1.3 && guards[1][0]>1.3
        && guards[1][1]<.7 && guards[2].every(y=>y>1.3));
      await page.addStyleTag({content:'body > :not(#gl) {visibility:hidden}'});
      for (const view of ['bear','boss','bull','hut']) {
        const stats=await page.evaluate(async view=>{
          const {cam}=await import('./core.js');
          const {T,E,props}=__G.scene.userData.dog;
          const hut=props.find(q=>q.kind==='hut');
          const o=view==='bull' ? T.root : view==='hut' ? hut.o : E[view==='boss'?11:0].o;
          for (const e of E) e.o.visible=false;
          o.visible=true;
          const k=o.scale.x;
          if(view==='bear'||view==='boss') {
            o.position.set(9,0,25);
            o.rotation.set(0,Math.PI+.62,0);
            o.getObjectByName('Bear turret').rotation.set(0,-.29,0);
          }
          const offset=view==='hut' ? [6,4,10] : view==='bull' ? [5.6,5,-8] : [0,3.2,-7.7];
          cam.position.set(...offset).multiplyScalar(k).add(o.position);
          cam.lookAt(o.position.x,(view==='hut'?2.45:1.48)*k,o.position.z);
          cam.fov=34; cam.updateProjectionMatrix();
          let meshes=0,triangles=0;
          o.traverse(m=>{
            if(!m.isMesh)return;
            meshes++;
            triangles+=(m.geometry.index||m.geometry.attributes.position).count/3*(m.isInstancedMesh?m.count:1);
          });
          return {meshes,triangles};
        },view);
        console.log(view,stats);
        await snap('model-'+view);
      }
    } else if (mode==='panic') {
      await page.evaluate(async()=>{
        const {sfx}=await import('./core.js');
        window.villagerSounds=[];
        for(const name of ['villagerSquish','villagerBoing']) {
          const play=sfx[name];
          sfx[name]=(...args)=>{villagerSounds.push(name); play(...args);};
        }
      });
      // Read world-space joints from the rendered crowd. The Bull comes in
      // sideways to the camera, one bear crosses a worker and one just misses.
      const sample=()=>page.evaluate(()=>{
        const crowd=__G.scene.getObjectByName('Valley farmers');
        const read=i=>{
          const matrix=m=>m.instanceMatrix.array.subarray(i*16,i*16+16);
          const torso=matrix(crowd.children[0]),head=matrix(crowd.children[2]);
          // Check the highest rendered vertex, including the brim and tip of the hat.
          let top=-Infinity;
          for (const mesh of crowd.children) {
            const m=matrix(mesh), p=mesh.geometry.attributes.position;
            for (let j=0;j<p.count;j++)
              top=Math.max(top,m[1]*p.getX(j)+m[5]*p.getY(j)+m[9]*p.getZ(j)+m[13]);
          }
          return {x:torso[12],z:torso[14],height:head[13]-torso[13],top:top-torso[13]};
        };
        return [7,15,11,9].map(read);
      });
      const before=await sample();
      await page.evaluate(([player,hit,miss,parked])=>{
        const {T,mine,E}=__G.scene.userData.dog;
        T.root.position.set(player.x-3.46,0,player.z);
        mine.h=Math.PI/2; mine.v=12;
        [hit,miss,parked].forEach((p,i)=>{
          const e=E[i];
          e.live=false; e.yaw=0;
          e.p.set(p.x+(i===1 ? 2.55 : 0),0,p.z-(i===2 ? 1.3 : 2.42));
          e.v.set(0,0,i===2 ? 0 : 8);
        });
      },before);
      await page.keyboard.down('a');
      await tick(.4);
      const flat=await sample();
      for (const i of [0,1]) assert.ok(flat[i].height<.09 && flat[i].top<.14,JSON.stringify(flat));
      for (const i of [2,3]) assert.ok(flat[i].height>.45 && flat[i].top>.9,JSON.stringify(flat));
      await tick(.45);
      await page.keyboard.up('a');
      await snap('villager-flat');
      // A stationary hull must hold the pose until it actually clears.
      await page.evaluate(p=>{
        const e=__G.scene.userData.dog.E[0];
        e.p.set(p.x,0,p.z); e.v.set(0,0,0);
      },before[1]);
      await tick(.5);
      const stuck=await sample();
      assert.ok(stuck[0].top<.14 && stuck[1].top<.14,JSON.stringify(stuck));
      assert.deepEqual(await page.evaluate(()=>villagerSounds),['villagerSquish']);
      await tick(.47);
      const rebound=await sample();
      assert.ok(rebound[0].height>before[0].height*1.1 && rebound[1].top<.14,JSON.stringify(rebound));
      await tick(.35);
      const held=await sample();
      assert.ok(held[0].height>.45 && held[1].height<.09,JSON.stringify(held));
      await page.evaluate(()=>{__G.scene.userData.dog.E[0].p.z+=10;});
      await tick(1.75);
      const out=await sample();
      assert.deepEqual(await page.evaluate(()=>villagerSounds),['villagerSquish','villagerBoing']);
      for(const i of [0,1]) {
        assert.ok(out[i].height>.45 && out[i].top>.9);
        assert.ok(Math.hypot(out[i].x-before[i].x,out[i].z-before[i].z)>1);
      }
    } else if (mode==='farmers') {
      const positions=()=>page.evaluate(()=>{
        const crowd=__G.scene.getObjectByName('Valley farmers');
        const mesh=crowd.children[0], a=mesh.instanceMatrix.array;
        return Array.from({length:mesh.count},(_,i)=>[a[16*i+12],a[16*i+14]]);
      });
      const start=await positions();
      assert.equal(start.length,16);
      const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      const bears=await page.evaluate(()=>__G.scene.userData.dog.E.filter(e=>e.st==='fly').map(e=>[e.p.x,e.p.z]));
      const playerGap=start.map(p=>distance(p,[9.5,3.5]));
      const bearGap=start.map(p=>Math.min(...bears.map(b=>distance(p,b))));
      assert.ok(playerGap.filter(g=>g<9).length>=2 && Math.min(...playerGap)>4,JSON.stringify(playerGap));
      assert.ok(bearGap.filter(g=>g<9).length>=3 && Math.min(...bearGap)>3,JSON.stringify(bearGap));
      await snap('farmers-start');
      await tick(.9);
      const running=await positions();
      assert.ok(running.slice(4,7).every((p,i)=>distance(p,start[4+i])>2));
      assert.ok(distance(running[0],[9.5,3.5])>distance(start[0],[9.5,3.5])+2);
      assert.ok(distance(running[15],start[15])<.1);
      await page.evaluate(([x,z])=>{
        const e=__G.scene.userData.dog.E[0];
        e.p.set(x-9,0,z); e.live=false; e.v.set(0,0,0);
      },running[15]);
      await page.keyboard.down('w');
      await tick(1.2);
      await snap('farmers-running');
      const escaped=await positions();
      assert.ok(escaped[15][0]>running[15][0]+2);
      await tick(2.2);
      await page.keyboard.up('w');
      await snap('farmers-field');
      assert.ok((await positions()).flat().every(Number.isFinite));
      await page.click('#btnSkip');
      await tick(.3);
      assert.ok(await page.evaluate(()=>!__G.scene.getObjectByName('Valley farmers')?.visible));
    } else if (mode==='armor') {
      const result=await page.evaluate(async()=>{
        const {step}=await import('./core.js');
        const {incoming,T,mine}=__G.scene.userData.dog;
        function fire(x,y,yaw) {
          const p=T.root.position, q=incoming[0], c=Math.cos(yaw), s=Math.sin(yaw);
          mine.h=yaw;
          q.on=true; q.drop=1; q.t=0;
          q.p.set(p.x+c*x-5*s,p.y+y,p.z-s*x-5*c);
          q.v.set(s*180,0,c*180);
          step(1/30);
          const entry=q.on ? null : (q.p.x-p.x)*s+(q.p.z-p.z)*c;
          q.on=false;
          return entry;
        }
        return [fire(2.45,1,0),fire(1.94,2.55,0),fire(1.62,.8,Math.PI/2),fire(0,1,0),fire(0,2.4,0)];
      });
      assert.deepEqual(result.slice(0,2),[null,null]);
      assert.ok(result[2]<-2.8 && result[2]>-3.15 && result[3]<-3.15 && result[4]<-1,JSON.stringify(result));
    } else if (mode==='ram') {
      await page.keyboard.down('w');
      await tick(.95);
      const contact=async(side,ahead,yaw=0)=>page.evaluate(async ([side,ahead,yaw])=>{
        const {step}=await import('./core.js');
        const {T,E,mine}=__G.scene.userData.dog;
        const p=T.root.position, e=E[0], before=e.hp, approach=mine.v;
        const s=Math.sin(mine.h), c=Math.cos(mine.h);
        e.live=false;
        e.v.set(0,0,0);
        e.yaw=mine.h+yaw;
        e.p.set(p.x+side*c+ahead*s,p.y,p.z+ahead*c-side*s);
        step(1/30);
        return {damage:before-e.hp, approach, speed:mine.v, gap:e.p.distanceTo(p),state:e.st};
      },[side,ahead,yaw]);
      const side=await contact(3.45,0);
      assert.ok(side.speed>7 && side.gap>=3.65 && !side.damage);
      assert.equal((await contact(0,-4.15)).damage,0);
      await contact(10,0);
      const driveBy=await page.evaluate(async()=>{
        const {step}=await import('./core.js');
        const {T,props,palms}=__G.scene.userData.dog;
        const p=T.root.position;
        const place=(o,x,z)=>{
          o.x=p.x+x; o.z=p.z+z;
          o.o.position.set(o.x,0,o.z);
          o.o.rotation.y=0;
        };
        const [front,side,rear]=props.filter(q=>q.kind==='crate'&&q.up);
        place(front,1.5,3.95);
        place(side,-2.3,0);
        place(rear,0,-3);
        place(palms[0],-1.6,3.65);
        step(1/30);
        const hits=[front.up,side.up,rear.up,palms[0].up];
        // Clear the staged crates for the separate reverse test.
        side.up=rear.up=side.o.visible=rear.o.visible=false;
        return hits;
      });
      assert.deepEqual(driveBy,[false,true,true,false]);
      await page.keyboard.up('w');
      await page.keyboard.down('s');
      await tick(1.15);
      const reverse=await contact(0,-4.45);
      assert.ok(reverse.approach < -7 && reverse.speed>reverse.approach && !reverse.damage,JSON.stringify(reverse));
      await page.keyboard.up('s');
      await contact(10,0);
      // Leave enough turning room beyond the spawn's southern boundary.
      await page.evaluate(()=>__G.scene.userData.dog.T.root.position.set(0,0,50));
      await page.keyboard.down('a');
      await tick(1.7);
      // Moving across the camera, the turned hull must connect at its nose.
      const heading=await page.evaluate(()=>__G.scene.userData.dog.mine.h);
      assert.ok(Math.sin(heading)>.99);
      const near=await contact(0,5.95);
      assert.ok(near.speed>7 && !near.damage);
      const hit=await contact(0,5.65);
      assert.equal(hit.damage,2,JSON.stringify({heading,near,hit}));
      assert.equal(hit.state,'dead');
      await page.keyboard.up('a');
      // Other active tanks can push a sleeping hull. Keep the rest test free of contacts.
      await page.evaluate(()=>{
        const {E}=__G.scene.userData.dog;
        for(const [i,e] of E.entries()) if(i && e.st==='fly') {
          e.live=false; e.v.set(0,0,0); e.p.set(12*i-36,0,99);
        }
      });
      await tick(3.2);
      const rest=await page.evaluate(async()=>{
        const {step}=await import('./core.js');
        const {T,E,mine}=__G.scene.userData.dog, e=E[0];
        const pose=o=>[...o.position.toArray(),...o.quaternion.toArray()];
        const before=pose(e.Y), hull=pose(e.o);
        for(let i=0;i<45;i++) step(1/30);
        const drift=e.o.position.distanceTo(e.p);
        const hullShift=Math.hypot(hull[0]-e.p.x,hull[2]-e.p.z);
        // Push the burnt chassis after the turret is asleep.
        T.root.position.set(e.p.x,0,e.p.z-4.65);
        mine.h=0; mine.v=8;
        const z=e.p.z;
        for(let i=0;i<6;i++) step(1/30);
        return {before,after:pose(e.Y),sleeping:!e.fly,drift,hullShift,push:e.p.z-z};
      });
      assert.ok(rest.sleeping && rest.drift<.001 && rest.hullShift<.001 && rest.push>.1,JSON.stringify(rest));
      assert.deepEqual(rest.after,rest.before);
    } else if (mode==='farm') {
      await aimAt(21,2.3,33);
      await page.mouse.down();await tick(.45);await page.mouse.up();
      await tick(1);
      await snap('wheel-hit');
      assert.ok(await page.evaluate(()=>__G.scene.userData.dog.props.some(o=>o.kind==='wheel'&&o.x===21&&!o.up)));
      await page.mouse.move(640,340);
      await page.keyboard.down('w');await page.keyboard.down('a');await tick(2.05);await page.keyboard.up('a');
      await tick(1.1);await page.keyboard.up('w');await tick(.3);
      await snap('rice');
      const rice=await page.evaluate(()=>{
        const {T}=__G.scene.userData.dog;
        const rows=__G.scene.getObjectByName('Rice rows');
        let cut=0;
        for(let i=0;i<rows.count;i++)if(rows.instanceMatrix.array[i*16+13]<-5)cut++;
        return {cut,x:T.root.position.x,z:T.root.position.z};
      });
      console.log('Paddy crossing',rice);
      assert.ok(rice.cut>8 && rice.x>=20 && rice.x<38 && rice.z>=27.5 && rice.z<40.5);
    } else if (mode==='cover') {
      // Tiled ground must draw each cell exactly once and use the same
      // editable vertex buffers on both sides of every boundary.
      assert.ok(await page.evaluate(()=>{
        const tiles=__G.scene.children.filter(o=>o.name==='Valley soil').map(o=>o.geometry);
        const attrs=tiles[0].attributes, n=Math.sqrt(attrs.position.count);
        const seen=new Uint8Array((n-1)**2);
        for (const tile of tiles) {
          if (Object.keys(attrs).some(k=>tile.attributes[k]!==attrs[k])) return false;
          const ix=tile.index.array;
          for(let i=0;i<ix.length;i+=6) {
            const a=ix[i], x=a%n, z=Math.floor(a/n);
            if (x>=n-1 || z>=n-1 || seen[z*(n-1)+x]++) return false;
            if (ix[i+1]!==a+n || ix[i+2]!==a+1 || ix[i+3]!==a+n ||
                ix[i+4]!==a+n+1 || ix[i+5]!==a+1) return false;
          }
        }
        return seen.every(v=>v===1);
      }), 'Continuous editable ground across all tiles');
      // Put a stockade across the path of an incoming round. Then
      // stay still and let the remaining bears score real hits on the hull.
      const quiet=await page.evaluate(async()=>{
        const {step}=await import('./core.js');
        const {incoming,blaze,props,T}=__G.scene.userData.dog;
        let peak=0,blocked=false,hit=false;
        const hp=()=>document.querySelector('.combat .meter i').style.width;
        for(let i=0;i<600;i++){
          // Wait until the round is clear of the firing tank and other cover.
          const round=!blocked && incoming.find(q=>q.on && q.p.distanceTo(T.root.position)<10
            && q.p.distanceTo(T.root.position)>7 && q.p.y<2.1);
          const fence=round && props.find(o=>o.kind==='fence' && o.up);
          if(fence){
            fence.x=round.p.x+round.v.x*.025;
            fence.z=round.p.z+round.v.z*.025;
            fence.o.position.set(fence.x,0,fence.z);
            fence.o.rotation.y=Math.atan2(round.v.x,round.v.z);
          }
          const before=hp();
          step(1/30); await Promise.resolve();
          peak=Math.max(peak,blaze.live());
          if(fence && !round.on && !fence.up && hp()===before) blocked=true;
          hit ||= hp()!=='100%';
        }
        return {peak,blocked,hit};
      });
      assert.deepEqual(quiet,{peak:0,blocked:true,hit:true});
      await snap('under-fire');
      await page.keyboard.down('w');
      await tick(16);
      await page.keyboard.up('w');
      const edge=await page.evaluate(()=>{
        const {T,ground}=__G.scene.userData.dog, {x,z}=T.root.position;
        // An overlapping barrage in the added strip should still deform the ground.
        for(let i=0;i<5;i++)ground.crater(64,62,4.5);
        return {radius:Math.hypot(x,z-62), z, depth:ground.height(64,62)};
      });
      console.log('Extended boundary and repeated hits',edge);
      assert.ok(edge.radius>65.9 && edge.radius<=66.01 && edge.z>126);
      assert.ok(edge.depth>=-1.101 && edge.depth<-.9);
      await snap('boundary');
    } else {
      assert.ok(await page.evaluate(()=>__G.scene.getObjectByName('Valley farmers')?.visible));
      await snap('clay');
      await aimAt(-1.35,.2,20);
      await page.mouse.down();
      await tick(.4);
      await page.mouse.up();
      const blast=await page.evaluate(()=>{
        const {props,ground,blaze,shots}=__G.scene.userData.dog;
        const fence=props.filter(o=>o.kind==='fence' && !o.up);
        const {x,z}=shots[0].p;
        return {count:fence.length,x,z,depth:ground.height(x,z),fire:blaze.live()};
      });
      console.log('Opening impact',blast);
      assert.ok(blast.count>=2 && blast.depth>-.75 && blast.depth<-.5 && blast.fire>0, 'Fence breach, excavated crater and player fireball');
      await snap('smaller-blast');
      await tick(.6);
      await page.mouse.move(760,352);await tick(.35);
      await snap('damage');
      // Trigger the pair before the first artillery strike can reach it.
      await aimAt(-7,.7,34);
      await page.mouse.down();await tick(.48);await page.mouse.up();
      await tick(.34);
      assert.match(await page.locator('[data-charge]').innerText(),/READY/);
      assert.ok(await page.evaluate(()=>[-7,-13].every(x=>__G.scene.userData.dog.props.some(o=>o.kind==='drum'&&o.x===x&&!o.up))),
        'Both drums in the chain broke');
      assert.ok(await page.evaluate(()=>['cart','rack'].every(kind=>__G.scene.userData.dog.props.some(o=>o.kind===kind&&!o.up))),
        'The chain reaction broke the nearby rice cart and drying rack');
      await page.mouse.move(640,308);
      await page.keyboard.down('w');await tick(1.7);await page.keyboard.up('w');
      await tick(.8);await snap('drive');
      assert.ok(await page.evaluate(({x,z})=>{
        const {T,ground}=__G.scene.userData.dog;
        return T.root.position.z>20 && ground.height(11.1,10)<-.01 && ground.height(x,z)<-.5;
      },blast), 'The tank left ruts while the fence crater persisted');
      await page.mouse.move(635,295);
      await page.mouse.down();
      const result = await page.evaluate(async()=>{
        const {step,cam,toScreen,V}=await import('./core.js');
        const {E,shots}=__G.scene.userData.dog;
        let boss=false,heavy=false,elapsed=0;
        // Track the closest bear to the sight, using the screen edges to turn.
        for(let i=0;i<30*120&&__G.mgDone;i++){
          const active=E.filter(e=>e.st==='fly');
          boss ||= active.some(e=>e.ace);
          heavy ||= shots.some(q=>q.on && q.heavy);
          const candidates=active.map(e=>{
            const p=e.p.clone().add(V(0,e.ace ? 3 : 1.6,0));
            const v=p.clone().applyMatrix4(cam.matrixWorldInverse);
            return {pt:toScreen(p),a:Math.atan2(v.x,-v.z)};
          }).sort((a,b)=>Math.abs(a.a)-Math.abs(b.a));
          if(candidates.length && i%3===0){
            const {pt,a}=candidates[0];
            const x=Math.abs(a)>.73 ? a>0?1260:20 : Math.min(1260,Math.max(20,pt.x));
            const y=Math.abs(a)>.73 ? 305 : Math.min(550,Math.max(165,pt.y));
            document.querySelector('#gl').dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:y}));
          }
          step(1/30); await Promise.resolve();
          elapsed++;
        }
        return {boss,heavy,kills:E.filter(e=>e.st==='dead').length,elapsed:elapsed/30,done:!__G.mgDone};
      });
      await page.mouse.up();
      assert.ok(result.boss && result.heavy && result.kills===12 && result.done, JSON.stringify(result));
      assert.match(await page.evaluate(()=>__G.stats.tank),/Beat 12 robot bears/);
      await tick(.4);
      await snap('after-battle');
    }
    assert.deepEqual(errors,[]);
    console.log(mode+' passed');
  } finally { await page.close(); }
}

async function run(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL,args:['--enable-unsafe-swiftshader']});
  try {
    for(const mode of process.env.VALLEY_MODE ? [process.env.VALLEY_MODE] : ['panic','models','farmers','ram','armor','farm','battle','cover','touch']) await check(browser,mode);
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
