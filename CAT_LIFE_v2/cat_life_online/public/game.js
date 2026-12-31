import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";

const socket=io(), $=s=>document.querySelector(s);
const gameEl=$("#game"), welcome=$("#welcome"), nameInput=$("#playerName"), playBtn=$("#playBtn");
const hud=$("#hud"), playerCount=$("#playerCount"), myNameEl=$("#myName");
const joystick=$("#joystick"), stick=$("#stick"), chatBox=$("#chatBox"), chatForm=$("#chatForm");
const chatInput=$("#chatInput"), chatMessages=$("#chatMessages"), hint=$("#hint"), toast=$("#toast");
let joined=false,myId=null,myHomeId=null,lastSent=0,dragging=false,joyX=0,joyY=0;
const cats=new Map(),homes=new Map(),keys=new Set();

const scene=new THREE.Scene();
scene.background=new THREE.Color("#a9bac0");
scene.fog=new THREE.FogExp2("#a9bac0",.009);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,300);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8)); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
gameEl.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xdcecff,0x59634c,2.0));
const sun=new THREE.DirectionalLight(0xffe2bd,3.2); sun.position.set(-35,55,22);
sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-90; sun.shadow.camera.right=90;
sun.shadow.camera.top=90; sun.shadow.camera.bottom=-90; scene.add(sun);

const mat=(c,r=.85,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(220,220),mat("#637b62"));
ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
function box(parent,w,h,d,color,x,y,z,rough=.8){
 const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color,rough));
 o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function road(x,z,w,d){
 const r=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat("#454b50",.96));
 r.rotation.x=-Math.PI/2;r.position.set(x,.035,z);r.receiveShadow=true;scene.add(r);
}
road(0,0,12,210);road(0,-24,210,10);road(0,-62,210,10);
for(let x=-96;x<=96;x+=19){
 const line=new THREE.Mesh(new THREE.PlaneGeometry(.13,7),mat("#d7c9a4"));
 line.rotation.x=-Math.PI/2;line.position.set(x,.06,0);scene.add(line);
}
function tree(x,z,s=1){
 const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16*s,.24*s,2*s,9),mat("#594335"));
 trunk.position.y=s;trunk.castShadow=true;g.add(trunk);
 for(let i=0;i<3;i++){const crown=new THREE.Mesh(new THREE.IcosahedronGeometry((1.1-i*.12)*s,1),mat(i%2?"#486b4e":"#587b55"));
 crown.position.set((i-1)*.32*s,2.1*s+i*.32*s,0);crown.castShadow=true;g.add(crown);}
}
for(let i=0;i<85;i++){const x=(Math.random()-.5)*190,z=(Math.random()-.5)*190;
 if(Math.abs(x)<9||Math.abs(z+24)<7)continue;tree(x,z,.7+Math.random()*.55);}

function makeHouse(data){
 if(homes.has(data.id))return;
 const g=new THREE.Group();g.position.set(data.x,0,data.z);scene.add(g);
 const palette=["#d8c4a6","#b9c7c8","#c8b5a5","#d6c7ae","#aebdb1"];
 const wall=palette[data.slot%palette.length];
 box(g,9,5.2,8,wall,0,2.6,0);
 box(g,9.5,.35,8.5,"#594b43",0,5.25,0);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(7.1,3.1,4),mat("#554b49"));
 roof.position.set(0,6.8,0);roof.rotation.y=Math.PI/4;roof.castShadow=true;g.add(roof);
 box(g,1.5,2.8,.16,"#4b342b",0,1.4,4.08);
 box(g,1.6,1.4,.2,"#8fc2cc", -2.8,3.2,4.1,.3);
 box(g,1.6,1.4,.2,"#8fc2cc", 2.8,3.2,4.1,.3);
 box(g,11,.18,10,"#7c8b69",0,.1,0);
 // garden fence and small shrubs
 for(let x of [-5.4,5.4])for(let z of [-4.8,4.8])box(g,.18,.8,.18,"#e0d2b9",x,.5,z);
 for(let i=0;i<4;i++){const shrub=new THREE.Mesh(new THREE.SphereGeometry(.65,12,9),mat("#486b4d"));shrub.position.set(-4+i*2.6,.55,6.3);g.add(shrub);}
 const c=document.createElement("canvas");c.width=512;c.height=128;const ctx=c.getContext("2d");
 ctx.fillStyle="#1e2929";ctx.font="bold 42px sans-serif";ctx.textAlign="center";ctx.fillText(data.ownerName+"'s HOME",256,78);
 const tex=new THREE.CanvasTexture(c), label=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true}));
 label.position.set(0,9,0);label.scale.set(8,2,1);g.add(label);
 homes.set(data.id,g);
}
function removeHome(id){const h=homes.get(id);if(h){scene.remove(h);homes.delete(id);}}
function makeCat(id,d){
 const g=new THREE.Group(),fur=mat(d.color||"#c58b58",.72),light=mat("#e9d8c5"),pink=mat("#b77e7b"),dark=mat("#292d30",.3);
 // body and chest
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.48,.95,6,12),fur);body.rotation.x=Math.PI/2;body.position.y=.78;body.castShadow=true;g.add(body);
 const chest=new THREE.Mesh(new THREE.SphereGeometry(.36,16,12),light);chest.scale.set(.85,1,.65);chest.position.set(0,.78,.48);g.add(chest);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.55,24,18),fur);head.position.set(0,1.48,.63);head.castShadow=true;g.add(head);
 for(const s of [-1,1]){
  const ear=new THREE.Mesh(new THREE.ConeGeometry(.25,.62,4),fur);ear.position.set(s*.37,2.02,.58);ear.rotation.z=s*-.18;g.add(ear);
  const inner=new THREE.Mesh(new THREE.ConeGeometry(.12,.36,4),pink);inner.position.set(s*.37,2.03,.69);inner.rotation.z=s*-.18;g.add(inner);
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.075,12,10),dark);eye.position.set(s*.2,1.55,1.1);g.add(eye);
  const paw=new THREE.Mesh(new THREE.SphereGeometry(.2,12,8),fur);paw.position.set(s*.3,.28,.55);g.add(paw);
 }
 const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.17,12,8),light);muzzle.position.set(0,1.3,1.08);g.add(muzzle);
 const nose=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),pink);nose.position.set(0,1.38,1.23);g.add(nose);
 const tail=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.7,4,8),fur);tail.position.set(0,1,-.95);tail.rotation.x=-.65;g.add(tail);
 const c=document.createElement("canvas");c.width=256;c.height=64;const ctx=c.getContext("2d");
 ctx.font="bold 30px sans-serif";ctx.textAlign="center";ctx.fillStyle="#172322";ctx.fillText(d.name||"Cat",128,42);
 const label=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true}));
 label.position.y=2.55;label.scale.set(2.3,.58,1);g.add(label);
 g.position.set(d.x||0,0,d.z||0);g.rotation.y=d.rotation||0;scene.add(g);cats.set(id,{group:g,data:d});
}
function addOrUpdate(d){if(cats.has(d.id)){const c=cats.get(d.id);c.data=d;c.group.position.set(d.x,0,d.z);c.group.rotation.y=d.rotation||0;}
 else makeCat(d.id,d);playerCount.textContent=String(cats.size);}
function removeCat(id){const c=cats.get(id);if(c){scene.remove(c.group);cats.delete(id);playerCount.textContent=String(cats.size);}}
function showToast(t){toast.textContent=t;toast.classList.remove("hidden");setTimeout(()=>toast.classList.add("hidden"),2400);}

playBtn.addEventListener("click",()=>{
 if(joined)return;const name=nameInput.value.trim()||"گربه";
 myNameEl.textContent=name;welcome.classList.add("hidden");hud.classList.remove("hidden");
 joystick.classList.remove("hidden");chatBox.classList.remove("hidden");hint.classList.remove("hidden");
 socket.emit("join-world",{name});joined=true;showToast("به CAT LIFE خوش اومدی!");
});
socket.on("connect",()=>myId=socket.id);
socket.on("world-state",state=>{
 state.homes.forEach(makeHouse);state.players.forEach(d=>{addOrUpdate(d);if(d.id===myId)myHomeId=d.homeId;});
});
socket.on("player-joined",d=>{addOrUpdate(d);showToast(d.name+" وارد شهر شد");});
socket.on("player-moved",addOrUpdate);socket.on("player-left",removeCat);
socket.on("home-added",makeHouse);socket.on("home-removed",removeHome);
socket.on("chat",d=>{const line=document.createElement("div");line.className="chat-line";
 const b=document.createElement("b");b.textContent=d.name+": ";line.append(b,document.createTextNode(d.message));
 chatMessages.append(line);chatMessages.scrollTop=chatMessages.scrollHeight;while(chatMessages.children.length>8)chatMessages.firstChild.remove();});
socket.on("disconnect",()=>showToast("اتصال قطع شد؛ در حال تلاش برای اتصال..."));
chatForm.addEventListener("submit",e=>{e.preventDefault();const v=chatInput.value.trim();if(v){socket.emit("chat",v);chatInput.value="";}});
window.addEventListener("keydown",e=>keys.add(e.key.toLowerCase()));window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
function setStick(e){const r=joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),max=38;if(len>max){dx=dx/len*max;dy=dy/len*max;}stick.style.transform=`translate(${dx}px,${dy}px)`;joyX=dx/max;joyY=dy/max;}
joystick.addEventListener("pointerdown",e=>{dragging=true;joystick.setPointerCapture(e.pointerId);setStick(e);});
joystick.addEventListener("pointermove",e=>{if(dragging)setStick(e);});
function resetStick(){dragging=false;joyX=joyY=0;stick.style.transform="";}
joystick.addEventListener("pointerup",resetStick);joystick.addEventListener("pointercancel",resetStick);

const clock=new THREE.Clock(), target=new THREE.Vector3();
function animate(){
 requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04),me=cats.get(myId);
 if(joined&&me){
  let dx=(keys.has("d")||keys.has("arrowright")?1:0)-(keys.has("a")||keys.has("arrowleft")?1:0);
  let dz=(keys.has("s")||keys.has("arrowdown")?1:0)-(keys.has("w")||keys.has("arrowup")?1:0);
  dx+=joyX;dz+=joyY;const len=Math.hypot(dx,dz);
  if(len>.08){dx/=Math.max(1,len);dz/=Math.max(1,len);me.group.position.x+=dx*5.5*dt;me.group.position.z+=dz*5.5*dt;
   me.group.rotation.y=Math.atan2(dx,dz);const now=performance.now();if(now-lastSent>65){socket.emit("move",{x:me.group.position.x,z:me.group.position.z,rotation:me.group.rotation.y});lastSent=now;}}
  // Cinematic over-the-shoulder follow camera
  const behind=new THREE.Vector3(0,5.2,-9).applyAxisAngle(new THREE.Vector3(0,1,0),me.group.rotation.y);
  target.copy(me.group.position).add(behind);camera.position.lerp(target,.09);
  const look=me.group.position.clone().add(new THREE.Vector3(0,1.25,0));camera.lookAt(look);
 }
 renderer.render(scene,camera);
}
animate();
window.addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
