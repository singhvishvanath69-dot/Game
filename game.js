// ===== PSB Game Studio : game.js =====
const $=id=>document.getElementById(id), rnd=Math.random;
const GUNS=[{n:'AK',h:105,b:45,r:120,m:30},{n:'P.S.B',h:195,b:15,r:700,m:8},{n:'DD',h:195,b:40,r:500,m:10},{n:'S.P.',h:60,b:25,r:250,m:20}];
const OUTFITS=[{n:'Green',c:0x3a7d3a,p:0},{n:'Red',c:0xc0392b,p:400},{n:'Blue',c:0x2e6fd8,p:600},{n:'Gold',c:0xd4a017,p:1000}];
let S=JSON.parse(localStorage.psb||'null')||{id:'PSB'+Math.floor(1e5*rnd()),name:'Player',coins:0,min:0,own:[0],eq:0,friends:[]};
const save=()=>localStorage.psb=JSON.stringify(S);
const uid=S.id; let db=null, online={}, mode='single', pending=null, mid=null, oppId=null;
const toast=t=>{const e=$('toast');e.textContent=t;e.style.display='block';setTimeout(()=>e.style.display='none',2500)};
// Level L पूरा करने में 15*L मिनट: Lv1->2 = 15 मिनट, Lv2->3 = 30 मिनट ...
function level(){let l=1,m=S.min;while(m>=15*l){m-=15*l;l++}return l}
setInterval(()=>{S.min+=1/6;save()},10000);

// ---------- Auth ----------
async function social(p){
  if(!window.FB_OK) return toast('firebase-config.js में keys डालें, अभी Guest चुनें');
  try{const r=await firebase.auth().signInWithPopup(p==='g'?new firebase.auth.GoogleAuthProvider():new firebase.auth.FacebookAuthProvider());goLobby(r.user.displayName||'Player')}catch(e){toast(e.message)}}
function goLobby(n){S.name=n||S.name;save();$('splash').hidden=true;$('lobby').hidden=false;
  if(window.FB_OK){db=firebase.database();presence()}
  refresh();initPreview();document.documentElement.requestFullscreen?.().then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{})}
function refresh(){$('pn').textContent=S.name;$('pl').textContent=$('pl2').textContent=level();$('cn').textContent=S.coins;$('pid').textContent=S.id;
  $('pt').textContent='Playtime: '+Math.floor(S.min)+' min';$('oc').textContent=Object.keys(online).length||1;
  $('items').innerHTML='';OUTFITS.forEach((o,i)=>{const b=document.createElement('button');
    b.textContent=o.n+(S.own.includes(i)?(S.eq===i?' ✔':' Equip'):' 🪙'+o.p);
    b.onclick=()=>{if(!S.own.includes(i)){if(S.coins<o.p)return toast('Coins कम हैं');S.coins-=o.p;S.own.push(i)}S.eq=i;save();refresh();paintPrev()};$('items').appendChild(b)})}

// ---------- Presence / friends / invites ----------
function presence(){const r=db.ref('online/'+uid);r.set({name:S.name,lvl:level()});r.onDisconnect().remove();
  db.ref('online').on('value',s=>{online=s.val()||{};renderOnline()});
  db.ref('invites/'+uid).on('value',s=>{const v=s.val();if(!v)return;db.ref('invites/'+uid).remove();
    $('ivn').textContent=v.name;$('inv').hidden=false;
    $('ivb').onclick=()=>{$('inv').hidden=true;db.ref('accepts/'+v.from).set({by:uid,match:v.match});begin('online',v.from,v.match)};
    setTimeout(()=>$('inv').hidden=true,3000)}); // 3 सेकंड बाद popup गायब
  db.ref('accepts/'+uid).on('value',s=>{const v=s.val();if(v){db.ref('accepts/'+uid).remove();begin('online',v.by,v.match)}})}
function renderOnline(){$('oc').textContent=Object.keys(online).length;const l=$('ol');l.innerHTML='';
  for(const id in online){if(id===uid)continue;const d=document.createElement('div');
    d.innerHTML=`<span>${S.friends.includes(id)?'⭐':''}${online[id].name} (${id})</span>`;
    const b=document.createElement('button');b.textContent='Invite';b.onclick=()=>invite(id);d.appendChild(b);l.appendChild(d)}}
function invite(id){db.ref('invites/'+id).set({from:uid,name:S.name,match:uid+'_'+id});toast('Invite भेजा')}
function addFriend(){const v=$('fid').value.trim();if(v&&!S.friends.includes(v)){S.friends.push(v);save();renderOnline();toast('Friend जुड़ा')}}
function toggleMode(){mode=mode==='single'?'opp':'single';$('mbtn').textContent=mode==='single'?'Mode: Single':'Mode: Opponent (विरोधी)'}
function startBtn(){if(mode==='single')return begin('bot');
  const ids=Object.keys(online).filter(i=>i!==uid);if(!db||!ids.length)return toast('Opponent मोड में कम से कम 2 players चाहिए');invite(ids[0])}

// ---------- 3D setup ----------
let R,sc,cam,walls=[],wallM=[],me,opp,keys={},yaw=0,pitch=0,joy={x:0,y:0},firing=false,playing=false,last=0,score=[0,0],roundOver=false,roundT=0,ray=new THREE.Raycaster(),tgt=null,lastSend=0;
function mkChar(col){const g=new THREE.Group(),hit=[];const mt=c=>new THREE.MeshLambertMaterial({color:c});
  const mesh=(geo,m,name)=>{const o=new THREE.Mesh(geo,m);o.name=name;hit.push(o);return o};
  const limb=(w,h,m,x,y)=>{const p=new THREE.Group();p.position.set(x,y,0);const o=mesh(new THREE.BoxGeometry(w,h,w),m,'body');o.position.y=-h/2;p.add(o);g.add(p);return p};
  // ↓ यहाँ Mixamo/GLB model लगाने की जगह: GLTFLoader से load करके g में add करें और hit[] में meshes डालें
  const cl=mt(col),sk=mt(0xe0b090);
  const torso=mesh(new THREE.BoxGeometry(.5,.7,.3),cl,'body');torso.position.y=1.15;g.add(torso);
  const head=mesh(new THREE.SphereGeometry(.16,14,14),sk,'head');head.position.y=1.68;g.add(head);
  g.armR=limb(.12,.6,cl,.33,1.45);g.armL=limb(.12,.6,cl,-.33,1.45);g.legR=limb(.16,.8,mt(0x333344),.13,.8);g.legL=limb(.16,.8,mt(0x333344),-.13,.8);
  g.armR.rotation.x=g.armL.rotation.x=-1.45;
  const gun=new THREE.Mesh(new THREE.BoxGeometry(.07,.09,.55),mt(0x111111));gun.position.set(.2,1.35,.4);g.add(gun);g.gun=gun;
  g.hit=hit;g.torso=torso;return g}
function mkPlayer(col){return{g:mkChar(col),pos:new THREE.Vector3(),yaw:0,hp:200,dead:false,gun:0,ammo:GUNS.map(x=>x.m),med:2,heal:0,reload:0,last:0,t:0,sp:0,hitT:0}}
function wall(x,z,w,d,h,col,solid=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:col}));m.position.set(x,h/2,z);sc.add(m);
  if(solid){walls.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});wallM.push(m)}}
function initGL(){if(R)return;R=new THREE.WebGLRenderer({antialias:true});R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);R.domElement.style.cssText='position:fixed;inset:0;z-index:0';
  sc=new THREE.Scene();sc.background=new THREE.Color(0x9ec9f0);sc.fog=new THREE.Fog(0x9ec9f0,25,60);
  cam=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,100);cam.rotation.order='YXZ';
  sc.add(new THREE.HemisphereLight(0xffffff,0x556655,.9));const sun=new THREE.DirectionalLight(0xffffff,.6);sun.position.set(5,12,4);sc.add(sun);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshLambertMaterial({color:0x6b7f5a}));fl.rotation.x=-Math.PI/2;sc.add(fl);
  // दो घर: z=±3 से ±9, बीच में 6 मीटर का gap
  for(const s of[1,-1]){const zf=3*s,zb=9*s,zc=6*s;
    wall(0,zb,8,.3,3,0xb9a58a);wall(-4,zc,.3,6,3,0xb9a58a);wall(4,zc,.3,6,3,0xb9a58a);
    wall(-2.4,zf,3.2,.3,3,0xa8957a);wall(2.4,zf,3.2,.3,3,0xa8957a); // बीच में 1.6m दरवाज़ा
    wall(0,zf,1.6,.3,.8,0x8a7a62,false);                              // दरवाज़े के ऊपर lintel
    const l=new THREE.Mesh(new THREE.BoxGeometry(1.6,.8,.3),new THREE.MeshLambertMaterial({color:0x8a7a62}));l.position.set(0,2.6,zf);sc.add(l);
    wall(-3,5.6*s,1,.2,1.2,0x7a6a55);wall(3,5.6*s,1,.2,1.2,0x7a6a55)} // अंदर के cover
  wall(-2,0,1.6,.4,1.2,0x555d66);wall(2,0,1.6,.4,1.2,0x555d66); // बीच के cover walls
  me=mkPlayer(OUTFITS[S.eq].c);opp=mkPlayer(0x8e44ad);sc.add(me.g,opp.g);
  const gb=$('guns');GUNS.forEach((g,i)=>{const b=document.createElement('button');b.textContent=(i+1)+' '+g.n;b.onclick=()=>sw(i);gb.appendChild(b)});
  bindInput();addEventListener('resize',()=>{R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()})}
// लॉबी में 3D character preview
let pr,ps,pc,pch;
function initPreview(){const cv=$('prev');pr=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true});pr.setSize(cv.clientWidth,cv.clientHeight,false);
  ps=new THREE.Scene();pc=new THREE.PerspectiveCamera(40,cv.clientWidth/cv.clientHeight,.1,20);pc.position.set(0,1.2,4);pc.lookAt(0,1,0);
  ps.add(new THREE.HemisphereLight(0xffffff,0x444444,1.2));paintPrev();
  (function l(){if(!$('lobby').hidden){pch.rotation.y+=.01;pr.render(ps,pc)}requestAnimationFrame(l)})()}
function paintPrev(){if(pch)ps.remove(pch);pch=mkChar(OUTFITS[S.eq].c);ps.add(pch)}

// ---------- Match flow ----------
function begin(kind,oid,m){initGL();$('lobby').hidden=true;$('hud').hidden=false;playing=true;score=[0,0];oppId=oid;mid=m;tgt=null;
  me.g.torso.material.color.setHex(OUTFITS[S.eq].c);me.med=2;opp.med=2;newRound();
  if(kind==='online'&&db){me.online=true;
    db.ref(`matches/${mid}/${oppId}`).on('value',s=>{tgt=s.val()});
    db.ref(`matches/${mid}/hits/${uid}`).on('child_added',s=>{if(!me.dead&&!roundOver){me.hp-=s.val().d;me.hitT=.3}s.ref.remove()})}
  else me.online=false;
  last=performance.now();requestAnimationFrame(loop)}
function newRound(){[me,opp].forEach((p,i)=>{p.hp=200;p.dead=false;p.heal=0;p.reload=0;p.ammo=GUNS.map(x=>x.m);p.g.rotation.set(0,0,0);p.g.position.y=0});
  const side=uid<(oppId||'~')||!me.online?1:-1;me.pos.set(0,0,8*side);opp.pos.set(0,0,-8*side);
  yaw=side>0?0:Math.PI;pitch=0;roundOver=false;roundT=performance.now();$('banner').textContent='';updHud()}
function endRound(win){roundOver=true;score[win?0:1]++;$('sc').textContent=score.join(' : ');
  $('banner').textContent=win?'Round जीता!':'Round हारा';
  setTimeout(()=>{if(score[0]>=5||score[1]>=5){const w=score[0]>=5;$('banner').textContent=w?'🏆 VICTORY':'DEFEAT';S.coins+=200;save();
      setTimeout(()=>{playing=false;$('hud').hidden=true;$('lobby').hidden=false;if(db&&me.online)db.ref(`matches/${mid}`).remove();refresh()},3000)}
    else newRound()},2000)}
function sw(i){me.gun=i;[...$('guns').children].forEach((b,j)=>b.classList.toggle('on',i===j));updHud()}
function useMed(p){if(p.med>0&&p.heal<=0&&!p.dead&&p.hp<200){p.med--;p.heal=2}}
function updHud(){$('hp').style.width=Math.max(0,me.hp/2)+'%';$('ohp').style.width=Math.max(0,opp.hp/2)+'%';$('mc').textContent=me.med;
  $('ammo').textContent=me.reload>0?'Reloading...':GUNS[me.gun].n+' '+me.ammo[me.gun]+'/'+GUNS[me.gun].m;[...$('guns').children].forEach((b,j)=>b.classList.toggle('on',me.gun===j))}

// ---------- Combat ----------
function dealDamage(d){if(me.online)db.ref(`matches/${mid}/hits/${oppId}`).push({d});else{opp.hp-=d;opp.hitT=.3}}
function shoot(){const p=me,G=GUNS[p.gun],now=performance.now();
  if(p.dead||roundOver||p.reload>0||now-p.last<G.r||p.heal>0)return;if(p.ammo[p.gun]<=0){p.reload=1.3;return}
  p.last=now;p.ammo[p.gun]--;p.recoil=.15;
  ray.setFromCamera({x:0,y:0},cam); // गोली ठीक crosshair की दिशा में
  const hits=ray.intersectObjects([...wallM,...(opp.dead?[]:opp.g.hit)]);
  if(hits.length){const o=hits[0].object;if(opp.g.hit.includes(o))dealDamage(o.name==='head'?G.h:G.b)}}
function los(a,b){const d=b.clone().sub(a),L=d.length();ray.set(a,d.normalize());ray.far=L;const h=ray.intersectObjects(wallM);ray.far=Infinity;return!h.length}
function botAI(dt,now){const b=opp,p=me;if(b.dead||p.dead||roundOver)return;
  const dx=p.pos.x-b.pos.x,dz=p.pos.z-b.pos.z,d=Math.hypot(dx,dz)||1;b.yaw=Math.atan2(-dx,-dz);
  b.st=(b.st||0)-dt;if(b.st<0){b.st=.8+rnd()*1.5;b.dir=rnd()<.5?-1:1;b.adv=d>7?1:d<4?-.6:0}
  const fx=dx/d,fz=dz/d;move(b,(fx*b.adv-fz*b.dir*.7)*3.2*dt,(fz*b.adv+fx*b.dir*.7)*3.2*dt);b.sp=3;
  if(b.hp<70)useMed(b);
  const from=b.pos.clone().setY(1.6),to=p.pos.clone().setY(1.2);
  if(now-b.last>380+rnd()*250&&b.heal<=0&&los(from,to)){b.last=now;b.recoil=.15;if(rnd()<.38){const hd=rnd()<.12;p.hp-=hd?60:20;p.hitT=.3}}}

// ---------- Movement ----------
function move(p,dx,dz){p.pos.x+=dx;p.pos.z+=dz;
  for(const w of walls){const cx=Math.max(w.x0,Math.min(p.pos.x,w.x1)),cz=Math.max(w.z0,Math.min(p.pos.z,w.z1)),ex=p.pos.x-cx,ez=p.pos.z-cz,dd=Math.hypot(ex,ez);
    if(dd<.35){if(dd>0){p.pos.x+=ex/dd*(.35-dd);p.pos.z+=ez/dd*(.35-dd)}else p.pos.z+=.35}}
  p.pos.x=Math.max(-13,Math.min(13,p.pos.x));p.pos.z=Math.max(-13,Math.min(13,p.pos.z))}
function anim(p,dt){const g=p.g,k=Math.min(1,p.sp/3);p.t+=dt*10*k;
  g.legR.rotation.x=Math.sin(p.t)*.9*k;g.legL.rotation.x=-Math.sin(p.t)*.9*k;
  p.recoil=Math.max(0,(p.recoil||0)-dt);g.armR.rotation.x=g.armL.rotation.x=-1.45+(p.recoil?.25:0)+(p.reload>0?.8:0);
  g.torso.position.y=1.15+Math.sin(performance.now()/500)*.01; // idle
  p.hitT=Math.max(0,p.hitT-dt);g.torso.rotation.x=p.hitT>0?-.3:0; // hit reaction
  g.position.set(p.pos.x,p.dead?0:0,p.pos.z);g.rotation.y=p.yaw+Math.PI;
  if(p.dead){g.rotation.x=Math.min(Math.PI/2,(g.rotation.x||0)+dt*4)}else g.rotation.x=0}

// ---------- Loop ----------
function loop(now){if(!playing)return;const dt=Math.min(.05,(now-last)/1000);last=now;
  let mx=joy.x,mz=joy.y;if(keys.KeyD)mx+=1;if(keys.KeyA)mx-=1;if(keys.KeyS)mz+=1;if(keys.KeyW)mz-=1;
  const L=Math.hypot(mx,mz);if(L>1){mx/=L;mz/=L}
  if(!me.dead&&!roundOver){const sp=me.heal>0?1.5:4.5;move(me,(mx*Math.cos(yaw)+mz*Math.sin(yaw))*sp*dt,(-mx*Math.sin(yaw)+mz*Math.cos(yaw))*sp*dt);me.sp=Math.hypot(mx,mz)*sp;me.yaw=yaw;if(firing)shoot()}
  [me,opp].forEach(p=>{if(p.heal>0){p.heal-=dt;if(p.heal<=0)p.hp=Math.min(200,p.hp+75)}
    if(p.reload>0){p.reload-=dt;if(p.reload<=0)p.ammo[p.gun]=GUNS[p.gun].m}if(p.hp<=0)p.dead=true});
  if(me.online){if(tgt){opp.pos.x+=(tgt.x-opp.pos.x)*.3;opp.pos.z+=(tgt.z-opp.pos.z)*.3;opp.yaw=tgt.y;opp.hp=tgt.hp;opp.sp=tgt.sp;opp.recoil=tgt.f?.1:0;opp.dead=opp.hp<=0}
    if(now-lastSend>100){lastSend=now;db.ref(`matches/${mid}/${uid}`).set({x:me.pos.x,z:me.pos.z,y:yaw,hp:me.hp,sp:me.sp,f:firing?1:0})}}
  else botAI(dt,now);
  if(!roundOver&&now-roundT>800&&(me.dead||opp.dead))endRound(!me.dead);
  anim(me,dt);anim(opp,dt);
  const dir=new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)),rt=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  cam.position.set(me.pos.x,1.7,me.pos.z).addScaledVector(dir,-3).addScaledVector(rt,.6);cam.position.y=Math.max(.3,cam.position.y);cam.rotation.set(pitch,yaw,0);
  updHud();R.render(sc,cam);requestAnimationFrame(loop)}

// ---------- Input (touch + PC) ----------
function bindInput(){
  addEventListener('keydown',e=>{keys[e.code]=1;if(e.code>='Digit1'&&e.code<='Digit4')sw(+e.code.slice(5)-1);if(e.code==='KeyH')useMed(me);if(e.code==='KeyR')me.reload=1.3});
  addEventListener('keyup',e=>keys[e.code]=0);
  R.domElement.addEventListener('click',()=>R.domElement.requestPointerLock?.());
  addEventListener('mousemove',e=>{if(document.pointerLockElement){yaw-=e.movementX*.0025;pitch=Math.max(-.9,Math.min(.9,pitch-e.movementY*.0025))}});
  addEventListener('mousedown',e=>{if(document.pointerLockElement)firing=true});addEventListener('mouseup',()=>firing=false);
  const fb=$('fire');fb.ontouchstart=e=>{if(!editing){firing=true;e.preventDefault()}};fb.ontouchend=()=>firing=false;$('med').onclick=()=>useMed(me);
  // left joystick
  const j=$('joy'),st=$('stick');
  const jm=e=>{const r=j.getBoundingClientRect(),t=e.touches[0],dx=t.clientX-r.left-65,dy=t.clientY-r.top-65,l=Math.min(1,Math.hypot(dx,dy)/55),a=Math.atan2(dy,dx);
    joy.x=Math.cos(a)*l;joy.y=Math.sin(a)*l;st.style.left=35+joy.x*40+'px';st.style.top=35+joy.y*40+'px'};
  j.ontouchstart=j.ontouchmove=e=>{if(!editing)jm(e)};j.ontouchend=()=>{joy.x=joy.y=0;st.style.left=st.style.top='35px'};
  // right side look
  let lx,ly;const lk=$('look');lk.ontouchstart=e=>{lx=e.touches[0].clientX;ly=e.touches[0].clientY};
  lk.ontouchmove=e=>{const t=e.touches[0];yaw-=(t.clientX-lx)*.006;pitch=Math.max(-.9,Math.min(.9,pitch-(t.clientY-ly)*.006));lx=t.clientX;ly=t.clientY};
  // HUD reposition mode: Fire और Joystick को drag करें
  let editing=false;window.editing=false;$('edit').onclick=()=>{editing=!editing;$('hud').classList.toggle('edit',editing)};
  [j,fb].forEach(el=>el.addEventListener('touchmove',e=>{if(!editing)return;const t=e.touches[0];el.style.left=t.clientX-el.offsetWidth/2+'px';el.style.top=t.clientY-el.offsetHeight/2+'px';el.style.right=el.style.bottom='auto'}));
}
