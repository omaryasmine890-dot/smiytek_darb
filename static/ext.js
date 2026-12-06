/* درب · ext.js — المدينة من الفيديو، القانون، الجو، الطوموبيل، الخدمة والفلوس
   كيتزاد فوق index.html: كيستعمل نفس المتغيرات (C, SV, CITY, CD, mode, WORLD...) */
(()=>{
const E=window.EXT={};
const TAU=Math.PI*2;
let hs=1;const hrnd=(x,z,k)=>{const v=Math.sin(x*12.9898+z*78.233+(k||0)*37.719)*43758.5453;return v-Math.floor(v)};

/* ================= save ================= */
const D0={money:500,pts:30,owned:['medina','trail'],permis:false,fuel:{},dmg:{},dirt:0,wx:'clear',night:false,fines:[],stats:{rides:0,deliv:0}};
for(const k in D0)if(SV[k]===undefined)SV[k]=JSON.parse(JSON.stringify(D0[k]));
const own=k=>k.startsWith('u_')||SV.owned.includes(k);if(!own(SV.car))SV.owned.push(SV.car);

/* ================= tunables (بدلهم هنا) ================= */
// القانون: 60 فالمدينة، 30 نقطة. الغرامات تقريبية على حساب الدرجة (الدرجة 1: 700–1400 د).
const LIMIT=60;
const FINE={red:{dh:700,p:4,t:'حرقتي الضو الأحمر'},stop:{dh:700,p:4,t:'ما وقفتيش فالـSTOP'},
 sp30:{dh:700,p:4,t:'فتي السرعة بأكثر من 30'},sp20:{dh:500,p:2,t:'فتي السرعة بأكثر من 20'},sp10:{dh:300,p:0,t:'فتي السرعة'},
 ped:{dh:500,p:2,t:'ما عطيتيش الأسبقية للراجل'},belt:{dh:300,p:1,t:'بلا صمطة'},night:{dh:300,p:0,t:'كتسوق فالليل بلا ضو'},
 hitped:{dh:1400,p:6,t:'ضربتي راجل'}};
const FUEL_PRICE=13;           // درهم للتر (تقريبي، بدلو للثمن الحقيقي)
const PRICES={medina:0,trail:0,atlas:6000,nova:12000}; // أثمنة اللعبة
const REPAIR={body:12,mirror:250,light:400,align:300};   // درهم
const WASH=30;

/* ================= Hassan II (RP5131) ================= */
// من الفيديو: 03:23 الرومبوان الصغير → 07:00 الرومبوان الكبير. فالخريطة: الطرقان 102 → 101 → 100
const H2=[102,101,100];let H2P=null,H2L=0;
function h2path(){if(H2P||!CD)return H2P;H2P=[];for(const i of H2){const p=CD.roads[i]&&CD.roads[i].p;if(!p)continue;for(const q of p){const l=H2P[H2P.length-1];if(!l||Math.hypot(l[0]-q[0],l[1]-q[1])>.5)H2P.push(q)}}
 H2L=0;H2P.forEach((q,i)=>{if(i)H2L+=Math.hypot(q[0]-H2P[i-1][0],q[1]-H2P[i-1][1]);q.s=H2L});return H2P}
function h2proj(x,z){const P=h2path();let b={d:1e9,s:0,ux:0,uz:1,qx:0,qz:0};if(!P)return b;
 for(let i=0;i<P.length-1;i++){const a=P[i],c=P[i+1],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz)||1,u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(L*L),0,1),qx=a[0]+dx*u,qz=a[1]+dz*u,d=Math.hypot(x-qx,z-qz);
  if(d<b.d)b={d,s:a.s+u*L,ux:dx/L,uz:dz/L,qx,qz}}return b}
function h2at(s){const P=h2path();for(let i=0;i<P.length-1;i++){if(s<=P[i+1].s){const a=P[i],c=P[i+1],L=c.s-a.s||1,u=(s-a.s)/L,ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L;return{x:a[0]+(c[0]-a[0])*u,z:a[1]+(c[1]-a[1])*u,ux,uz}}}const a=P[P.length-2],c=P[P.length-1],L=Math.hypot(c[0]-a[0],c[1]-a[1])||1;return{x:c[0],z:c[1],ux:(c[0]-a[0])/L,uz:(c[1]-a[1])/L}}
const zone=f=>f<.40?'com':f<.49?'open':'old';     // 03:23–04:50 تجاري · 04:50–05:10 مفتوح · 05:10–07:00 ضيق
const FACS={com:['h1','h3','h4','h6','h5','h1','h3'],open:['h2','h8'],old:['h2','h5','h7','h8','h6','h7']};
E.houseFac=h=>{if(!H2.includes(h[9])||!h2path())return null;const pr=h2proj(h[0],h[1]);if(pr.d>30)return null;const z=zone(pr.s/H2L),L=FACS[z];return L[Math.floor(hrnd(h[0],h[1])*L.length)]};
E.houseFloors=h=>{if(!H2.includes(h[9])||!h2path())return 0;const pr=h2proj(h[0],h[1]);if(pr.d>30)return 0;const z=zone(pr.s/H2L),r=hrnd(h[1],h[0],3);return z==='com'?3+(r<.45?1:0):z==='open'?1+(r<.5?1:0):2+(r<.35?1:0)};
E.roadDefaults=ri=>H2.includes(ri)?{tree:'oli',tsp:15}:null;

/* ================= CSS + HUD ================= */
const st=document.createElement('style');st.textContent=`
#glass{position:fixed;inset:0;z-index:15;pointer-events:none}
#glass .drops{position:absolute;inset:0;opacity:0;background-image:radial-gradient(ellipse 3px 5px at 12% 22%,#ffffff66 60%,transparent 70%),radial-gradient(ellipse 2px 4px at 38% 18%,#ffffff55 60%,transparent 70%),radial-gradient(ellipse 3px 6px at 66% 12%,#ffffff66 60%,transparent 70%),radial-gradient(ellipse 2px 4px at 83% 30%,#ffffff55 60%,transparent 70%),radial-gradient(ellipse 3px 5px at 52% 36%,#ffffff55 60%,transparent 70%),radial-gradient(ellipse 2px 4px at 25% 40%,#ffffff55 60%,transparent 70%);background-size:220px 160px}
#glass .dirt{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 30%,#8a6a3a00 30%,#8a6a3a88 100%)}
#glass .wiper{position:absolute;left:50%;bottom:28%;width:42vw;height:5px;margin-left:-2px;background:#111;border-radius:4px;transform-origin:0 50%;display:none}
#glass.wipe .wiper{display:block;animation:wp 1.1s ease-in-out infinite alternate}
@keyframes wp{from{transform:rotate(-170deg)}to{transform:rotate(-10deg)}}
#act{position:absolute;top:46px;left:50%;transform:translateX(-50%);display:none;background:linear-gradient(180deg,#fff08a,#ffc400);color:#3a2600;font-weight:900;font-size:15px;padding:8px 16px;border-radius:10px;z-index:3;white-space:nowrap}
#job{position:absolute;top:46px;right:10px;display:none;background:var(--pan);border:1px solid #ffc83d66;border-radius:8px;padding:5px 10px;font-size:13px;font-weight:700;max-width:230px}
#fuelB{height:4px;background:#ffffff18;border-radius:3px;margin:3px 10px 0;overflow:hidden}#fuelB i{display:block;height:100%;width:100%;background:#ffc83d}
.panel{position:fixed;inset:0;z-index:45;display:none;background:#000a;place-items:center}
.panel>div{background:#111827f2;border:1px solid #ffffff30;border-radius:14px;padding:16px 18px;min-width:300px;max-width:92vw;max-height:88vh;overflow:auto}
.panel h3{margin:0 0 8px;color:var(--gold)}.panel .row{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:6px 0;border-bottom:1px solid #ffffff14;font-size:14px}
.panel button.b{background:#ffc83d;color:#3a2600;font-weight:900;border-radius:8px;padding:6px 12px}.panel button.g{background:#ffffff1c;font-weight:700;border-radius:8px;padding:6px 12px;margin-top:10px}
.wxb{display:inline-block;margin:4px;padding:9px 14px;border-radius:9px;background:#ffffff18;font-weight:800}.wxb.on{background:#ffc83d;color:#3a2600}`;document.head.appendChild(st);
const gl=document.createElement('div');gl.id='glass';gl.innerHTML='<div class="drops"></div><div class="dirt"></div><div class="wiper"></div>';document.body.insertBefore(gl,$('hud'));gl.style.display='none';
const hud=$('hud');
hud.insertAdjacentHTML('beforeend','<button id="act"></button><div id="job"></div>');
$('dash').insertAdjacentHTML('beforeend','<div id="fuelB"><i></i></div>');
$('score').insertAdjacentHTML('afterend','<span class="pill" id="money" style="display:none"></span><span class="pill" id="pts" style="display:none"></span>');
const fx=document.querySelector('#hud .fx');fx.style.gridTemplateColumns='repeat(4,46px)';
fx.insertAdjacentHTML('beforeend','<button id="bHaz">⚠️<small>الوارنينگ</small></button><button id="bLit">💡<small>الضو</small></button><button id="bWip">🌧<small>المساحات</small></button>');
document.body.insertAdjacentHTML('beforeend',`<div class="panel" id="pnl"><div id="pnlIn"></div></div>
<div class="scr" id="wxs"><button class="back" data-go="home">رجوع ›</button><div class="ttl">🌦 الجو والوقت</div><div class="sub">الجو كيبان فالمدينة وكيأثر على السواقة: الشتا كيطول الفران، والغبرة كتنقص الرؤية، والريح كتجبد الطوموبيل.</div><div id="wxList"></div><div style="margin-top:14px"><b>الوقت:</b><div id="tmList"></div></div></div>
<div class="scr" id="jobs"><button class="back" data-go="home">رجوع ›</button><div class="ttl">🚕 الخدمة</div><div class="sub" id="jobSub"></div><div class="grid" id="jobList"></div></div>`);
const homeGrid=document.querySelector('#home .grid');
homeGrid.insertAdjacentHTML('beforeend','<button class="card" id="jobCard" data-go="jobs"><span class="ic">🚕</span><b>الخدمة</b><small id="jobCardS"></small></button><button class="card" data-go="wx"><span class="ic">🌦</span><b>الجو والوقت</b><small id="wxCardS"></small></button>');

/* ================= state ================= */
const S={wip:false,lit:false,haz:false,drops:0,cool:{},stops:[],lights:[],xings:[],peds:[],ai:[],job:null,exam:null,lastV:0,decel:0,turn:{acc:0,dist:0,indT:-99},spT:0,beltT:0,nightT:0,parts:{}};
E.S=S;
const fine=(k,force)=>{const f=FINE[k];if(!f)return;
 if(mode==='drive'){if(S.exam&&['red','stop','ped','hitped'].includes(k))return elim(f.t);pen(k==='sp10'?2:k==='belt'?2:4,f.t,'x'+k,8);return}
 if(mode!=='free'||WORLD!=='city')return;if(!force&&S.cool[k]&&T-S.cool[k]<15)return;S.cool[k]=T;
 SV.money=Math.max(0,SV.money-f.dh);SV.pts=Math.max(0,SV.pts-f.p);SV.fines.unshift([new Date().toISOString().slice(0,10),f.t,f.dh,f.p]);SV.fines=SV.fines.slice(0,30);
 flash('🚓 مخالفة: '+f.t+' · −'+f.dh+' د'+(f.p?' · −'+f.p+' نقط':''));snd('beep');
 if(SV.pts<=0&&SV.permis){SV.permis=false;SV.pts=30;setTimeout(()=>hint('🪪 تسحبات ليك الرخصة: سالاو النقط. خاصك تعاود امتحان المدينة.',7),2300);endJob(false)}
 save();hudVals()};
E.fine=fine;

/* ================= world additions (on city build) ================= */
let LAMPS=null,WIRES=null,AW=null,PARK=[];
E.onCity=d=>{try{
 const P=h2path();if(!P||P.length<2)return;ROOT=CITY;
 // اسم الشارع
 const m=h2at(H2L*.2);label('🪧 شارع الحسن الثاني',m.x,4.4,m.z,'#cfe8ff');const m2=h2at(H2L*.7);label('🪧 شارع الحسن الثاني',m2.x,4.4,m2.z,'#cfe8ff');
 // الستورات ديال الحوانت (ألوان من الفيديو)
 const AWC=[0xc62828,0x2e7d32,0x1565c0,0xef6c00,0x00897b,0xeeeeee,0x6d4c41];const aw=[];
 for(const h of d.houses){if(!H2.includes(h[9]))continue;const pr=h2proj(h[0],h[1]);if(pr.d>30)continue;const z=zone(pr.s/H2L);if(z==='open'||hrnd(h[0],h[1],5)>(z==='com'?.75:.4))continue;
  const[cx,cz,w,dd,fl,a,pi,shop,s]=h;const ux=Math.sin(a),uz=Math.cos(a),px=-uz,pz=ux,nx=-s*px,nz=-s*pz;aw.push([cx+nx*(dd/2+.55),cz+nz*(dd/2+.55),Math.min(w*.8,7),Math.atan2(nx,nz),AWC[Math.floor(hrnd(cx,cz,9)*AWC.length)]])}
 if(aw.length){const g=new THREE.BoxGeometry(1,.1,1.1);const im=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color:0xffffff}),aw.length);const o=new THREE.Object3D(),col=new THREE.Color();
  aw.forEach(([x,z,w,ry,c],i)=>{o.position.set(x,2.75,z);o.rotation.set(0,ry,0);o.rotateX(.28);o.scale.set(w,1,1);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,col.setHex(c))});CITY.add(im);AW=im}
 // خيوط الضو بين البوطوات
 const LP=(window.CITY_LP||[]).filter(q=>h2proj(q[0],q[1]).d<14).map(q=>({q,s:h2proj(q[0],q[1]).s,side:Math.sign((q[0]-h2proj(q[0],q[1]).qx)*-h2proj(q[0],q[1]).uz+(q[1]-h2proj(q[0],q[1]).qz)*h2proj(q[0],q[1]).ux)}));
 const wv=[];for(const sd of[-1,1]){const L=LP.filter(o=>o.side===sd).sort((a,b)=>a.s-b.s);for(let i=0;i<L.length-1;i++){const a=L[i].q,b=L[i+1].q;if(Math.hypot(a[0]-b[0],a[1]-b[1])>45)continue;const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;wv.push(a[0],5.7,a[1],mx,5.1,mz,mx,5.1,mz,b[0],5.7,b[1])}}
 if(wv.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wv,3));WIRES=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x222222}));CITY.add(WIRES)}
 // ضو البوطوات فالليل
 const lp=[];for(const q of window.CITY_LP||[])lp.push(q[0],5.95,q[1]);
 if(lp.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));LAMPS=new THREE.Points(g,new THREE.PointsMaterial({color:0xffd27a,size:1.6,sizeAttenuation:true,transparent:true,opacity:.95,depthWrite:false}));LAMPS.visible=false;CITY.add(LAMPS)}
 // پلاكات: ممنوع الوقوف + أعط الأسبقية فالرومبوان
 for(let s=90;s<H2L-50;s+=160){const q=h2at(s),rx=-q.uz,rz=q.ux,sd=(s/160|0)%2?1:-1;sign(q.x+rx*5.4*sd,q.z+rz*5.4*sd,0,'nopark')}
 const rb=[-950.29,-1443.17];for(const r of d.roads){if(r.t==='track'||r.d)continue;for(const e of[r.p[0],r.p[r.p.length-1]]){const dd=Math.hypot(e[0]-rb[0],e[1]-rb[1]);if(dd>12&&dd<22){const ux=(rb[0]-e[0])/dd,uz=(rb[1]-e[1])/dd;sign(e[0]-uz*(r.w/2+1.2),e[1]+ux*(r.w/2+1.2),0,'yield')}}}
 // الزيبرا على شارع الحسن الثاني
 const zm=new THREE.MeshLambertMaterial({color:0xf2f2f2});
 for(const s of[40,230,470,640,860,1120].filter(s=>s<H2L-20)){const q=h2at(s),rx=-q.uz,rz=q.ux,hw=4;
  for(let k=-3;k<=3;k++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.5,3),zm);m.rotation.x=-Math.PI/2;m.rotation.z=Math.atan2(-q.ux,-q.uz);m.position.set(q.x+rx*k*1.1,.075,q.z+rz*k*1.1);CITY.add(m)}
  S.xings.push({x:q.x,z:q.z,ux:q.ux,uz:q.uz,hw,ped:null})}
 // طوموبيلات واقفين فالتجاري
 const pc=[0xe0e0e0,0x9e9e9e,0x37474f,0xb71c1c,0x1a237e,0x5d4037,0xf5f5f5];
 for(let s=25;s<H2L*.40;s+=14+hrnd(s,1)*22){if(S.xings.some(x=>Math.abs(h2proj(x.x,x.z).s-s)<10))continue;const sd=hrnd(s,2)<.5?1:-1,q=h2at(s),rx=-q.uz,rz=q.ux,x=q.x+rx*3.0*sd,z=q.z+rz*3.0*sd;
  const g=new THREE.Group();box(1.7,.75,4.1,pc[Math.floor(hrnd(s,3)*pc.length)],0,.6,0,g);box(1.5,.55,2.1,0x263238,0,1.22,.15,g);g.position.set(x,0,z);g.rotation.y=Math.atan2(-q.ux,-q.uz);CITY.add(g);PARKG.push({g,i:PARKG.length});
  COBB.push([x,z,q.ux,q.uz,2.05,.85]);const id=COBB.length-1;for(let a=Math.floor((x-3)/20);a<=Math.floor((x+3)/20);a++)for(let b=Math.floor((z-3)/20);b<=Math.floor((z+3)/20);b++)(CG[a+','+b]=CG[a+','+b]||[]).push(id);PARK.push([x,z])}
 // الميكانيكي والمغسلة
 const mq=h2at(H2L*.32),mrx=-mq.uz,mrz=mq.ux;S.mech={x:mq.x+mrx*6,z:mq.z+mrz*6};label('🔧 ميكانيكي',S.mech.x+mrx*3,5.5,S.mech.z+mrz*3,'#ffd166');
 const fuels=d.pois.filter(p=>p.t==='fuel');S.fuel=fuels.map(p=>({x:p.x,z:p.z}));if(fuels[0]){S.wash={x:fuels[0].x+10,z:fuels[0].z+6};label('🧽 غسيل الطوموبيلات',S.wash.x,4.2,S.wash.z,'#9ad1ff')}
 // الضو والستوب ديال المحرر
 for(const q of CFG.signs||[]){if(q.t==='light')S.lights.push({x:q.x,z:q.z});if(q.t==='stop')S.stops.push({x:q.x,z:q.z,min:99,near:false})}
 for(const p of d.pois)if(p.t==='stop')S.stops.push({x:p.x,z:p.z,min:99,near:false});
 // نقط ديال الخدمة (بلايص حقيقية)
 S.spots=d.pois.filter(p=>p.t!=='mini_roundabout'&&p.t!=='stop').map(p=>({x:p.x,z:p.z,n:(p.n.match(/[؀-ۿ][؀-ۿ\s]+/)||[''])[0].trim()||({pharmacy:'الصيدلية',cafe:'المقهى',restaurant:'المطعم',post_office:'البريد',school:'المدرسة',fuel:'محطة البنزين',taxi:'محطة الطاكسيات',convenience:'الحانوت',place_of_worship:'المسجد',bicycle:'حانوت البشكليطات'}[p.t]||'')}));
 for(const s of[.05,.2,.35,.55,.75,.92]){const q=h2at(H2L*s);S.spots.push({x:q.x-q.uz*6,z:q.z+q.ux*6,n:'شارع الحسن الثاني'})}
 ROOT=TRAIN;buildAiGraph(d);applyWx();preload()}catch(e){console.error('EXT.onCity',e)}};

/* ================= weather / time ================= */
let HEMI=null;const WX={clear:'☀️ صحو',cloud:'⛅ غائم',wind:'🌬 ريح عادية',dust:'🌪 ريح قوية + غبرة',rain:'🌧 شتا',fog:'🌫 ضباب'};
let PRT=null,PRTv=null,HL1=null,HL2=null;
function ensureFx(){if(!HEMI)HEMI=SC.children.find(o=>o.isHemisphereLight);
 if(!PRT){const n=1400,g=new THREE.BufferGeometry(),a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=(Math.random()-.5)*80;a[i*3+1]=Math.random()*18;a[i*3+2]=(Math.random()-.5)*80}g.setAttribute('position',new THREE.BufferAttribute(a,3));PRT=new THREE.Points(g,new THREE.PointsMaterial({color:0xb58a55,size:.12,transparent:true,opacity:.7,depthWrite:false}));PRT.frustumCulled=false;PRT.visible=false;SC.add(PRT);PRTv=a}
 if(!HL1){const mk=x=>{const l=new THREE.SpotLight(0xfff1cc,0,70,.42,.5,1.2);l.position.set(x,.8,-2.2);const t=new THREE.Object3D();t.position.set(x*1.4,0,-25);CAR.add(t);l.target=t;CAR.add(l);return l};HL1=mk(-.6);HL2=mk(.6)}}
function applyWx(){ensureFx();const w=SV.wx,n=SV.night,city=WORLD==='city';
 const fogC={clear:0xd6e4ee,cloud:0xb8c2cc,wind:0xd8d2c4,dust:0xb8946a,rain:0x8e9aa6,fog:0xe2e6ea}[w];
 const far={clear:city?1100:430,cloud:city?900:400,wind:city?800:380,dust:75,rain:320,fog:55}[w],near={clear:city?150:90,cloud:120,wind:110,dust:8,rain:30,fog:4}[w];
 const c=new THREE.Color(fogC);if(n)c.lerp(new THREE.Color(0x0a1020),.85);SC.fog.color.copy(c);SC.fog.near=near;SC.fog.far=n?Math.min(far,city?260:200):far;SC.background=c.clone();
 SKY.material.color.set(n?0x1a2238:{clear:0xffffff,cloud:0xaab4bf,wind:0xf0e6d6,dust:0xc9a070,rain:0x9aa6b2,fog:0xe8ecef}[w]);
 const li={clear:1,cloud:.7,wind:.95,dust:.6,rain:.55,fog:.7}[w]*(n?.16:1);if(HEMI)HEMI.intensity=.95*li;SUN.intensity=(w==='cloud'||w==='rain'||w==='fog'?.35:.95)*(n?.05:1);
 if(LAMPS)LAMPS.visible=n;PRT.visible=(w==='dust'||w==='wind'||w==='rain')&&(mode==='drive'||mode==='free');PRT.material.color.set(w==='rain'?0xc8d6e6:0xb58a55);PRT.material.size=w==='rain'?.06:w==='dust'?.16:.1;
 litApply()}
E.applyWx=applyWx;
function litApply(){ensureFx();const on=S.lit&&!(SV.dmg[SV.car]||{}).light;HL1.intensity=HL2.intensity=on?(SV.night?2.2:.6):0;$('bLit')&&$('bLit').classList.toggle('on',S.lit)}
function wxTick(dt){if(!PRT||!PRT.visible)return;const a=PRTv,w=SV.wx,cx=C.x,cz=C.z;const gust=w==='dust'?1:w==='wind'?.45:0;const vx=(w==='rain'?1.5:14*gust),vy=w==='rain'?-16:-.4;
 for(let i=0;i<a.length;i+=3){a[i]+=vx*dt*(.6+((i*7)%10)/20);a[i+1]+=vy*dt;a[i+2]+=(w==='rain'?0:2*gust)*dt;
  if(a[i+1]<0)a[i+1]+=18;if(a[i]-cx>40)a[i]-=80;if(a[i]-cx<-40)a[i]+=80;if(a[i+2]-cz>40)a[i+2]-=80;if(a[i+2]-cz<-40)a[i+2]+=80}PRT.geometry.attributes.position.needsUpdate=true}
function glassTick(dt){const show=(mode==='drive'||mode==='free');gl.style.display=show?'block':'none';if(!show)return;
 if(SV.wx==='rain')S.drops=S.wip?Math.max(0,S.drops-dt*2):Math.min(1,S.drops+dt*.12);else S.drops=Math.max(0,S.drops-dt*.2);
 gl.firstChild.style.opacity=S.drops*.9;gl.classList.toggle('wipe',S.wip);gl.children[1].style.opacity=clamp(SV.dirt/100,0,.85)}

/* ================= physics wrappers ================= */
const _phys=physics;
physics=function(dt){const w=SV.wx,dm=SV.dmg[SV.car]||{};const b0=C.brk,h0=C.h;
 if(w==='rain')C.brk*=.55; // الطريق فازگة: مسافة الفران كتقريبا تتضاعف
 _phys(dt);C.brk=b0;
 if(w==='rain'&&Math.abs(C.v)>9){C.h=h0+(C.h-h0)*.8}
 const sp=Math.abs(C.v);
 if((w==='wind'||w==='dust')&&sp>.5){const g=(Math.sin(T*.7)+.45*Math.sin(T*1.9+1))*(w==='dust'?1:.45);const k=g*Math.min(sp/12,1)*dt;C.x+=-Math.cos(C.h)*k*.9;C.z+=Math.sin(C.h)*k*.9;C.h+=k*.012}
 if(dm.align&&sp>.5)C.h+=dm.align*.004*C.v*dt}
const _start=startEngine;
startEngine=function(){if(!C.eng&&fuelOf()<=0){hint('⛽ ما بقاش المازوط. عمر فالمحطة.',3);snd('stall');return}_start()};

/* ================= fuel / damage / dirt ================= */
const tank=()=>{const m=CARS[SV.car].m||1300;return m>2000?75:m>1600?60:50};
const fuelOf=()=>{if(SV.fuel[SV.car]===undefined)SV.fuel[SV.car]=tank()*.8;return SV.fuel[SV.car]};
const cons=()=>{const m=CARS[SV.car].m||1300;return(m>2000?12.5:m>1600?9:6.8)/100000}; // لتر فالمتر
function carTick(dt){const sp=Math.abs(C.v);
 if(C.eng){let f=fuelOf();f-=sp*dt*cons()*(.7+.6*C.gas+(C.rpm>3500?.4:0))+dt*.8/3600;SV.fuel[SV.car]=Math.max(0,f);
  if(f<=0){stall('⛽ سالا المازوط');hint('سالا المازوط! وقف ودفع الطوموبيل حتى للمحطة… ولا 🔄',5)}}
 const fb=$('fuelB').firstChild;const pc=fuelOf()/tank()*100;fb.style.width=pc+'%';fb.style.background=pc<10?'#ff4d4d':'#ffc83d';
 SV.dirt=Math.min(100,SV.dirt+sp*dt*(SV.wx==='dust'?.004:SV.wx==='rain'?.003:.0006));
 // تباطؤ قوي (للراكب والسلعة)
 const acc=(S.lastV-C.v)/Math.max(dt,1e-3);S.lastV=C.v;S.decel=acc;if(S.job&&S.job.stage==='ride')S.job.dist=(S.job.dist||0)+sp*dt;if(S.job&&acc>5.5&&sp>2){S.job.harsh++;if(S.job.kind==='deliv'){S.job.dmg+=8;flash('📦 فرانيتي بالقوة! السلعة تقدر تهرس')}else flash('🙋 الراكب: شوية بشوية آ خويا')}}
E.onHit=(v,what)=>{const kmh=v*3.6;if(S.exam&&mode==='drive'&&kmh>=2)return elim(what==='ped'?'ضربتي راجل':'ضربتي');if(kmh<4)return;const d=SV.dmg[SV.car]=SV.dmg[SV.car]||{body:0,mirL:0,mirR:0,light:0,align:0};
 d.body=Math.min(100,d.body+kmh*.9);if(kmh>12&&Math.random()<.35)d.light=1;if(kmh>8&&Math.random()<.3)(Math.random()<.5?d.mirL=1:d.mirR=1);if(kmh>15)d.align=clamp(d.align+(Math.random()<.5?-1:1)*kmh/60,-1.5,1.5);
 dmgApply();if(S.job){S.job.dmg+=kmh*1.5;S.job.harsh+=2}if(mode==='free')flash('💥 ضربة '+Math.round(kmh)+' كم/س · الطوموبيل تضررات');save()};
function dmgApply(){const d=SV.dmg[SV.car]||{};if(RTs.left)RTs.left.pl.material.color.setHex(d.mirL?0x3a3a3a:0xffffff);if(RTs.right)RTs.right.pl.material.color.setHex(d.mirR?0x3a3a3a:0xffffff);litApply()}

/* ================= road rules (city) ================= */
function rulesTick(dt){if(WORLD!=='city')return;const sp=Math.abs(C.v)*3.6,fx=-Math.sin(C.h),fz=-Math.cos(C.h);
 if(mode==='free'){const ov=sp-LIMIT;if(ov>10){S.spT+=dt;if(S.spT>3){fine(ov>30?'sp30':ov>20?'sp20':'sp10');S.spT=-12}}else S.spT=Math.max(0,S.spT-dt)}
 if(mode==='free'&&!C.belt&&sp>15){S.beltT+=dt;if(S.beltT>8){fine('belt');S.beltT=-20}}
 if(SV.night&&!S.lit&&sp>10){S.nightT+=dt;if(S.nightT>6){fine('night');S.nightT=-25}}else S.nightT=Math.max(0,S.nightT-dt);
 for(const s of S.stops){const d=Math.hypot(s.x-C.x,s.z-C.z);if(d<14){s.near=true;s.min=Math.min(s.min,sp)}else if(s.near&&d>16){if(s.pass&&s.min>2)fine('stop');s.near=false;s.min=99;s.pass=false}if(d<7)s.pass=true}
 for(const l of S.lights){const d=Math.hypot(l.x-C.x,l.z-C.z);if(d<6&&sp>8&&TL.st==='r'&&!(l.t&&T-l.t<10)){l.t=T;fine('red')}}
 // الكلينيوطان فالدورات
 const tr=S.turn;if(C.ind)tr.indT=T;const dh=Math.atan2(Math.sin(C.h-(tr.h0??C.h)),Math.cos(C.h-(tr.h0??C.h)));tr.h0=C.h;tr.acc+=dh;tr.dist+=Math.abs(C.v)*dt;
 if(tr.dist>28){tr.acc*=.4;tr.dist=0}if(Math.abs(tr.acc)>1.0&&sp>6){if(T-tr.indT>6){if(mode==='drive')pen(2,'دورتي بلا كلينيوطان','xind',6);else flash('↪️ نسيتي الكلينيوطان')}tr.acc=0}}

/* ================= pedestrians ================= */
const PEDM=[0x455a64,0x6d4c41,0x1e88e5,0x8d6e63,0xeeeeee,0x2e7d32,0x5e35b1,0xc62828];
function mkPed(c){if(MODELS.ped_man&&MODELS.ped_woman){const k=PEDK[(Math.random()*2)|0],g=new THREE.Group(),m=new THREE.Mesh(MODELS[k].body,MODELS[k].mat);g.add(m);g.userData.body=m;g.userData.ph=Math.random()*6;CITY.add(g);return g}
 const g=new THREE.Group();const b=new THREE.Mesh(new THREE.CylinderGeometry(.2,.26,1.05,8),M(c));b.position.y=1.05;g.add(b);const hd=new THREE.Mesh(new THREE.SphereGeometry(.15,8,6),M(0xc69c6d));hd.position.y=1.72;g.add(hd);
 const l1=new THREE.Mesh(new THREE.BoxGeometry(.12,.55,.14),M(0x263238)),l2=l1.clone();l1.position.set(-.09,.28,0);l2.position.set(.09,.28,0);g.add(l1,l2);g.userData.l=[l1,l2];CITY.add(g);return g}
function walkAnim(g,sw){const u=g.userData;if(u.l){u.l[0].rotation.x=sw;u.l[1].rotation.x=-sw;return}if(!u.body)return;const k=Math.abs(sw)>.001?1:0,ph=T*6.5+u.ph;u.body.position.y=k*Math.abs(Math.sin(ph))*.035;u.body.rotation.z=k*Math.sin(ph)*.03;u.body.rotation.x=k*.025}
function pedTick(dt){if(WORLD!=='city'||!CD)return;
 // walkers on sidewalks near the player
 const want=SV.night?6:16;
 while(S.peds.length<want){const w=CD.walks[Math.floor(Math.random()*CD.walks.length)];if(!w||w.p.length<2)break;const i=Math.floor(Math.random()*(w.p.length-1)),q=w.p[i],d=Math.hypot(q[0]-C.x,q[1]-C.z);if(d<25||d>170){if(S.peds.length&&Math.random()<.97)break;continue}
  S.peds.push({w:w.p,i,t:Math.random(),dir:Math.random()<.5?1:-1,v:1.1+Math.random()*.5,g:mkPed(PEDM[S.peds.length%PEDM.length])})}
 S.peds=S.peds.filter(p=>{const a=p.w[p.i],b=p.w[p.i+1];const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;p.t+=p.dir*p.v*dt/L;
  if(p.t>1){if(p.i<p.w.length-2){p.i++;p.t=0}else{p.dir=-1;p.t=1}}if(p.t<0){if(p.i>0){p.i--;p.t=1}else{p.dir=1;p.t=0}}
  const A=p.w[p.i],B=p.w[p.i+1],x=A[0]+(B[0]-A[0])*p.t,z=A[1]+(B[1]-A[1])*p.t;p.g.position.set(x,.13,z);p.g.rotation.y=Math.atan2((B[0]-A[0])*p.dir,(B[1]-A[1])*p.dir);const sw=Math.sin(T*7+p.i)*.5;walkAnim(p.g,sw);
  if(Math.hypot(x-C.x,z-C.z)>220){CITY.remove(p.g);return false}return true});
 // crossers on zebras
 for(const xg of S.xings){const dp=Math.hypot(xg.x-C.x,xg.z-C.z);if(dp>160){if(xg.ped){CITY.remove(xg.ped.g);xg.ped=null}continue}
  if(!xg.ped)xg.ped={g:mkPed(PEDM[(Math.random()*8)|0]),u:-1,dir:1,wait:3+Math.random()*8,walking:false};
  const p=xg.ped,rx=-xg.uz,rz=xg.ux,W=xg.hw+1.4;
  if(!p.walking){p.wait-=dt;const car=Math.hypot(xg.x-C.x,xg.z-C.z);if(p.wait<=0&&(car>18||Math.abs(C.v)<.5)&&!S.ai.some(a=>Math.hypot(a.x-xg.x,a.z-xg.z)<12)){p.walking=true}}
  else{p.u+=p.dir*1.15*dt/W;if(Math.abs(p.u)>=1){p.u=Math.sign(p.u);p.dir=-p.dir;p.walking=false;p.wait=6+Math.random()*12}}
  const x=xg.x+rx*p.u*W,z=xg.z+rz*p.u*W;p.g.position.set(x,.08,z);p.g.rotation.y=Math.atan2(rx*p.dir,rz*p.dir);const sw=p.walking?Math.sin(T*7)*.5:0;walkAnim(p.g,sw);
  // القاعدة: الراجل فالطريق ← خاصك توقف
  const onRoad=p.walking&&Math.abs(p.u)<.85;const[lx,lz]=local(xg.x,xg.z);
  if(onRoad&&Math.abs(lz)<2.2&&Math.abs(C.v)>1.5&&Math.hypot(xg.x-C.x,xg.z-C.z)<xg.hw+2){if(!xg.t||T-xg.t>8){xg.t=T;fine('ped')}}
  const[px,pz]=local(x,z);if(Math.abs(px)<HW()+.25&&Math.abs(pz)<HL()+.25&&Math.abs(C.v)>.3){C.v=0;p.u=Math.sign(p.u||1);p.walking=false;p.wait=10;if(!xg.th||T-xg.th>5){xg.th=T;fine('hitped');E.onHit(3,'ped')}}}
 for(const p of S.peds){const[px,pz]=local(p.g.position.x,p.g.position.z);if(Math.abs(px)<HW()+.2&&Math.abs(pz)<HL()+.2&&Math.abs(C.v)>.3){C.v=0;p.dir=-p.dir;if(!p.th||T-p.th>5){p.th=T;fine('hitped')}}}}

/* ================= models (Meshy) ================= */
const TRAF=[{k:'car_sedan',w:4,tint:[0xffffff,0xb0b0b0,0x5b6770,0x4a5a8a,0xc9b8a0,0xc0504d]},{k:'car_taxi',w:3},{k:'car_old',w:2,tint:[0xffffff,0xe8e0d0,0xb8c4cc]},
 {k:'car_van',w:2,tint:[0xffffff,0xe6e6e6]},{k:'car_pickup',w:2,tint:[0xffffff,0xd8d8d8]},{k:'car_school',w:1,slow:1},{k:'car_truck',w:1,slow:1}];
const PARKK=['car_sedan','car_old','car_van','car_pickup','car_taxi','car_sedan'];const PEDK=['ped_man','ped_woman'];
let MREADY=false,PREL=false;const MT={};
function preload(){if(PREL)return;PREL=true;Promise.all([...TRAF.map(t=>t.k),...PEDK].map(k=>loadModel(k).then(m=>{m.body.computeBoundingBox();return m}).catch(e=>console.warn('model',k,e)))).then(()=>{MREADY=TRAF.every(t=>MODELS[t.k]);dressParked()})}
function tmat(k,tint){const m=MODELS[k];if(!tint||tint===0xffffff)return m.mat;const key=k+tint;if(!MT[key]){MT[key]=m.mat.clone();MT[key].color.setHex(tint)}return MT[key]}
function modelGroup(k,tint){const m=MODELS[k],g=new THREE.Group(),mat=tmat(k,tint);g.add(new THREE.Mesh(m.body,mat));g.userData.wh=[];
 for(const w of m.wheels){const mw=new THREE.Mesh(w.g,mat);mw.position.set(...w.c);g.add(mw);g.userData.wh.push(mw)}const bb=m.body.boundingBox;g.userData.hw=(bb.max.x-bb.min.x)/2*.9;g.userData.hl=(bb.max.z-bb.min.z)/2;g.userData.h=bb.max.y;g.userData.wr=m.wr||.33;return g}
const pickT=()=>{const tot=TRAF.reduce((s,t)=>s+t.w,0);let r=Math.random()*tot;for(const t of TRAF){r-=t.w;if(r<=0)return t}return TRAF[0]};
const PARKG=[];
function dressParked(){if(!MREADY)return;for(const o of PARKG){if(o.done)continue;const k=PARKK[o.i%PARKK.length],T_=TRAF.find(t=>t.k===k),tint=T_.tint?T_.tint[o.i%T_.tint.length]:0;const g=modelGroup(k,tint);o.g.clear();g.children.slice().forEach(c=>o.g.add(c));o.done=true}}

/* ================= AI traffic ================= */
let AG=null;const AIC=[0xf5f5f5,0x9e9e9e,0x212121,0xb71c1c,0x0d47a1,0x6d4c41,0x2e7d32,0xc0ca33];
function buildAiGraph(d){const N=new Map(),pts=[],adj=[];const id=(x,z)=>{const k=x.toFixed(1)+','+z.toFixed(1);let i=N.get(k);if(i===undefined){i=pts.length;N.set(k,i);pts.push([x,z]);adj.push([])}return i};
 for(const r of d.roads){if(r.d||r.t==='track'||r.t==='construction'||r.t==='service')continue;for(let i=0;i<r.p.length-1;i++){const a=id(...r.p[i]),b=id(...r.p[i+1]);if(a!==b){adj[a].push(b);adj[b].push(a)}}}AG={pts,adj}}
function mkAi(){if(MREADY){const t=pickT(),tint=t.tint?t.tint[(Math.random()*t.tint.length)|0]:0,g=modelGroup(t.k,tint),u=g.userData;
  const bl=new THREE.Group();for(const sx of[-1,1]){const b=new THREE.Mesh(new THREE.BoxGeometry(.28,.14,.05),M(0x550000));b.position.set(sx*u.hw*.78,Math.min(1.05,u.h*.55),u.hl+.03);bl.add(b)}g.add(bl);
  u.bl={set material(m){bl.children.forEach(c=>c.material=m)}};u.slow=!!t.slow;u.kind=t.k;CITY.add(g);return g}
 const g=new THREE.Group();g.userData.hw=.86;g.userData.hl=2.0;g.userData.wh=[];const c=AIC[(Math.random()*AIC.length)|0];box(1.72,.72,4.0,c,0,.62,0,g);box(1.5,.55,2.0,0x263238,0,1.22,.2,g);box(1.4,.12,.05,0xaa0000,0,.85,2.02,g);
 const bl=box(1.5,.1,.04,0x550000,0,.8,2.03,g);g.userData.bl=bl;CITY.add(g);return g}
function aiSpawn(){if(!AG)return;for(let k=0;k<30;k++){const a=(Math.random()*AG.pts.length)|0;const q=AG.pts[a],d=Math.hypot(q[0]-C.x,q[1]-C.z);if(d<70||d>230||!AG.adj[a].length)continue;
  const b=AG.adj[a][(Math.random()*AG.adj[a].length)|0];const g=mkAi();return{a,b,t:0,v:0,vmax:g.userData.slow?(6.5+Math.random()*1.5):(9+Math.random()*3),g,x:q[0],z:q[1],stop:0,hw:g.userData.hw||.86,hl:g.userData.hl||2}}return null}
function aiTick(dt){if(WORLD!=='city'||!AG)return;const want=SV.night?4:9;if(S.ai.length<want&&Math.random()<.05){const a=aiSpawn();if(a)S.ai.push(a)}
 S.ai=S.ai.filter(a=>{const A=AG.pts[a.a],B=AG.pts[a.b];const L=Math.hypot(B[0]-A[0],B[1]-A[1])||1,ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L,rx=-uz,rz=ux;
  // obstacles ahead (player, ai, pedestrian on zebra)
  let ahead=99;const chk=(x,z,lat)=>{const dx=x-a.x,dz=z-a.z,f=dx*ux+dz*uz,l=dx*rx+dz*rz;if(f>0&&f<ahead&&Math.abs(l)<lat)ahead=f};
  chk(C.x,C.z,2.6);for(const o of S.ai)if(o!==a)chk(o.x,o.z,2.2);for(const xg of S.xings)if(xg.ped&&xg.ped.walking&&Math.abs(xg.ped.u)<.9)chk(xg.x,xg.z,4.5);
  for(const l of S.lights)if(TL.st!=='g')chk(l.x,l.z,6);
  let tv=a.vmax*(SV.wx==='rain'||SV.wx==='fog'||SV.wx==='dust'?.65:1);if(ahead<a.hl+14)tv=Math.min(tv,Math.max(0,(ahead-a.hl-4)*.9));if(L-a.t*L<8)tv=Math.min(tv,6);
  a.v+=clamp(tv-a.v,-7*dt,2.2*dt);a.t+=a.v*dt/L;
  if(a.t>=1){const nb=AG.adj[a.b].filter(n=>n!==a.a);const n=nb.length?nb[(Math.random()*nb.length)|0]:a.a;a.a=a.b;a.b=n;a.t=0}
  const A2=AG.pts[a.a],B2=AG.pts[a.b],L2_=Math.hypot(B2[0]-A2[0],B2[1]-A2[1])||1,u2x=(B2[0]-A2[0])/L2_,u2z=(B2[1]-A2[1])/L2_;
  const tx=A2[0]+(B2[0]-A2[0])*a.t-u2z*1.9,tz=A2[1]+(B2[1]-A2[1])*a.t+u2x*1.9;a.x=lerp(a.x,tx,Math.min(1,dt*6));a.z=lerp(a.z,tz,Math.min(1,dt*6));
  a.g.position.set(a.x,0,a.z);const hy=Math.atan2(-u2x,-u2z);let dh=hy-a.g.rotation.y;dh=Math.atan2(Math.sin(dh),Math.cos(dh));a.g.rotation.y+=dh*Math.min(1,dt*5);
  a.g.userData.bl.material=M(a.v<tv-.5||tv<1?0xff1a1a:0x550000);for(const w of a.g.userData.wh)w.rotation.x-=a.v*dt/(a.g.userData.wr||.33);
  // collision with player
  const[lx,lz]=local(a.x,a.z);if(Math.abs(lx)<HW()+a.hw&&Math.abs(lz)<HL()+a.hl){const rel=Math.abs(C.v)+a.v;C.v=0;a.v=0;if(!a.hitT||T-a.hitT>3){a.hitT=T;if(mode==='drive'&&S.exam)elim('ضربتي طوموبيل');else{pen(8,'ضربتي طوموبيل','aihit',3);E.onHit(rel,'car')}}}
  if(Math.hypot(a.x-C.x,a.z-C.z)>280){CITY.remove(a.g);return false}return true})}
function clearLife(){for(const p of S.peds)CITY&&CITY.remove(p.g);S.peds=[];for(const a of S.ai)CITY&&CITY.remove(a.g);S.ai=[];for(const x of S.xings)if(x.ped){CITY.remove(x.ped.g);x.ped=null}}

/* ================= context actions ================= */
let actFn=null;function setAct(t,fn){const b=$('act');if(!t){b.style.display='none';actFn=null;return}b.textContent=t;b.style.display='block';actFn=fn}
$('act').onclick=()=>actFn&&actFn();
function near(o,r){return o&&Math.hypot(o.x-C.x,o.z-C.z)<r}
function actTick(){if(WORLD!=='city'||mode!=='free'){setAct(null);return}const still=Math.abs(C.v)<.3;
 if(still&&fuelOf()<=0)return setAct('📞 جيب جيريكان 5 لتر · 120 د',()=>{if(SV.money<120)return flash('💰 ما عندكش الفلوس');SV.money-=120;SV.fuel[SV.car]=5;flash('⛽ جابو ليك 5 لتر',1);save();hudVals()});
 if(S.job)return jobAct(still);
 if(still&&S.fuel&&S.fuel.some(f=>near(f,20))){if(C.eng)return setAct('⛽ طفي الموطور باش تعمر',null);const need=tank()-fuelOf();if(need>.5)return setAct(`⛽ عمر ${need.toFixed(0)} لتر · ${Math.ceil(need*FUEL_PRICE)} د`,refuel)}
 if(still&&near(S.wash,14)&&SV.dirt>5)return setAct(`🧽 غسل الطوموبيل · ${WASH} د`,()=>{if(SV.money<WASH)return flash('💰 ما عندكش الفلوس');SV.money-=WASH;SV.dirt=0;flash('✨ الطوموبيل تغسلات',1);save();hudVals()});
 if(still&&near(S.mech,16))return setAct('🔧 الميكانيكي',mechPanel);
 setAct(null)}
function refuel(){const need=tank()-fuelOf(),cost=Math.ceil(need*FUEL_PRICE);let l=need;if(SV.money<cost){l=SV.money/FUEL_PRICE;if(l<1)return flash('💰 ما عندكش الفلوس')}
 SV.fuel[SV.car]=fuelOf()+l;SV.money-=Math.ceil(l*FUEL_PRICE);flash(`⛽ عمرتي ${l.toFixed(0)} لتر`,1);save();hudVals()}
function panel(html){$('pnlIn').innerHTML=html;$('pnl').style.display='grid'}
$('pnl').addEventListener('click',e=>{if(e.target.id==='pnl'||e.target.dataset.x!==undefined)$('pnl').style.display='none'});
function mechPanel(){const d=SV.dmg[SV.car]=SV.dmg[SV.car]||{body:0,mirL:0,mirR:0,light:0,align:0};
 const it=[['body','الكاروسري',Math.round(d.body*REPAIR.body),d.body>1,d.body>1?Math.round(d.body)+'%':'سليمة'],['mirL','المرايا اليسرى',REPAIR.mirror,d.mirL,d.mirL?'مهرسة':'سليمة'],['mirR','المرايا اليمنى',REPAIR.mirror,d.mirR,d.mirR?'مهرسة':'سليمة'],['light','الضو القدامي',REPAIR.light,d.light,d.light?'مهرس':'خدام'],['align','الپاراليلزم (كتجبد)',REPAIR.align,Math.abs(d.align)>.05,Math.abs(d.align)>.05?'كتجبد لجهة':'مزيان']];
 panel(`<h3>🔧 الميكانيكي</h3><div style="font-size:13px;color:#c8d2ee;margin-bottom:6px">«مرحبا! شوف شنو بغيتي نصلح ليك.» · 💰 ${SV.money} د</div>`+it.map(([k,n,c,b,s])=>`<div class="row"><span>${n}: <b>${s}</b></span>${b?`<button class="b" data-fix="${k}" data-c="${c}">${c} د</button>`:'✓'}</div>`).join('')+'<button class="g" data-x>سد</button>');
 $('pnlIn').querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>{const c=+b.dataset.c;if(SV.money<c)return flash('💰 ما عندكش الفلوس');SV.money-=c;const k=b.dataset.fix;if(k==='body')d.body=0;else if(k==='align')d.align=0;else d[k]=0;dmgApply();save();hudVals();mechPanel()})}

/* ================= jobs (locked until permis) ================= */
function endJob(ok){if(!S.job)return;if(S.job.mk)CITY.remove(S.job.mk);S.job=null;$('job').style.display='none';DEST=null;ROUTE2=null;$('gps').style.display='none';setAct(null)}
function marker(x,z,col){const g=new THREE.Group();const c=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,.15,24),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.55}));c.position.y=.1;g.add(c);const p=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,9,6),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.5}));p.position.y=4.5;g.add(p);g.position.set(x,0,z);CITY.add(g);return g}
function pick(minD,from){const L=S.spots.filter(s=>Math.hypot(s.x-from.x,s.z-from.z)>minD&&Math.hypot(s.x-from.x,s.z-from.z)<1500);return L.length?L[(Math.random()*L.length)|0]:S.spots[(Math.random()*S.spots.length)|0]}
function newJob(kind){const p=pick(60,{x:C.x,z:C.z}),q=pick(280,p);S.job={kind,from:p,to:q,stage:'pick',harsh:0,dmg:0,t0:T,m0:0,mk:marker(p.x,p.z,kind==='taxi'?0xffc83d:0x4fc3ff)};
 setDest(p.x,p.z);jobHud();hint(kind==='taxi'?`🙋 راكب كيتسناك حدا ${p.n||'الطريق'}. تبع الخط الزرق.`:`📦 سير جيب السلعة من ${p.n||'الحانوت'}.`,6)}
function jobHud(){const j=S.job;if(!j)return;const e=$('job');e.style.display='block';
 if(j.kind==='taxi')e.innerHTML=j.stage==='pick'?`🚕 سير للراكب: ${j.from.n||''}`:`🚕 الكونطور: <b>${fare(j)} د</b> → ${j.to.n||''}`;
 else e.innerHTML=j.stage==='pick'?`📦 الشحنة فـ ${j.from.n||''}`:`📦 وصل لـ ${j.to.n||''} · السلعة: ${Math.max(0,100-Math.round(j.dmg))}%`}
const fare=j=>Math.round(7+((j.dist||0)/1000)*4+((T-j.tb)/60)*.5); // تقريبي: الفتحة + الكيلومتر + الانتظار
function jobAct(still){const j=S.job,tgt=j.stage==='pick'?j.from:j.to;jobHud();
 if(!near(tgt,9))return setAct(null);if(!still)return setAct('⏸ وقف باش '+(j.stage==='pick'?(j.kind==='taxi'?'يركب':'تشحن'):(j.kind==='taxi'?'ينزل':'تسلم')),null);
 setAct(j.stage==='pick'?(j.kind==='taxi'?'🙋 ركب الراكب':'📦 شحن السلعة'):(j.kind==='taxi'?'💵 خلص ونزل':'✅ سلم السلعة'),()=>{
  if(j.stage==='pick'){j.stage='ride';j.tb=T;j.dist=0;CITY.remove(j.mk);j.mk=marker(j.to.x,j.to.z,0x3ddc84);setDest(j.to.x,j.to.z);flash(j.kind==='taxi'?'🙋 ركب. «لـ'+(j.to.n||'تما')+' عافاك»':'📦 السلعة فالطوموبيل. سوق بشوية',1);jobHud();setAct(null);return}
  let pay,msg;if(j.kind==='taxi'){pay=fare(j);const stars=clamp(5-j.harsh-Math.floor(j.dmg/10),1,5);const tip=stars>=5?5:stars>=4?2:0;pay+=tip;msg=`⭐ ${'★'.repeat(stars)} · ${pay} د`+(tip?` (بقشيش ${tip})`:'');SV.stats.rides++}
  else{const base=20+Math.round(Math.hypot(j.to.x-j.from.x,j.to.z-j.from.z)/40);pay=Math.round(base*Math.max(0,100-j.dmg)/100);msg=`✅ تسلمات · ${pay} د`+(j.dmg>0?` (نقص ${Math.round(j.dmg)}% على السلعة)`:'');SV.stats.deliv++}
  SV.money+=pay;save();hudVals();flash(msg,1);const k=j.kind;endJob(true);setTimeout(()=>{if(mode==='free'&&WORLD==='city')newJob(k)},2500)})}

/* ================= city exam (امتحان المدينة) ================= */
function elim(msg){if(!S.exam||mode!=='drive')return;LOG.push('❌ غلطة كتسقط: '+msg);score=Math.min(score,0);flash('❌ '+msg);setTimeout(()=>finish(false),900)}
E.startExam=async()=>{await startStage(-2);if(!CD)return;const q=h2at(8),q1=h2at(20);C.x=q.x-q.uz*2.2;C.z=q.z+q.ux*2.2;C.h=Math.atan2(-q.ux,-q.uz);
 mode='drive';score=40;LOG=[];S.exam={stage:'go',s0:{x:C.x,z:C.z},t:T};$('score').style.display='';$('stName').textContent='🎓 امتحان المدينة';
 const end=h2at(H2L-25);setDest(end.x,end.z);hint('المفتش: «شعل بالترتيب، وتبع شارع الحسن الثاني حتى للرومبوان. احترم السرعة 60، الستوب، والراجلين.»',8);clearLife()};
function examTick(){const X=S.exam;if(!X||mode!=='drive')return;
 if(X.stage==='go'&&!DEST){X.stage='back';setDest(X.s0.x,X.s0.z);hint('المفتش: «دور فالرومبوان (عطي الأسبقية للي داخلو)، ورجع لنقطة البداية.»',7)}
 if(X.stage==='back'&&Math.hypot(X.s0.x-C.x,X.s0.z-C.z)<14){if(C.v===0&&C.hb)finish(true);else hint('المفتش: «وقف هنا وطلع فرامة اليد.»',2)}
 // turn announcements from the GPS route
 if(ROUTE2&&ROUTE2.length>2){let bi=0,bd=1e9;ROUTE2.forEach((q,i)=>{const d=Math.hypot(q[0]-C.x,q[1]-C.z);if(d<bd){bd=d;bi=i}});let acc=0;
  for(let i=Math.max(1,bi);i<ROUTE2.length-1&&acc<90;i++){acc+=Math.hypot(ROUTE2[i][0]-ROUTE2[i-1][0],ROUTE2[i][1]-ROUTE2[i-1][1]);const a1=Math.atan2(ROUTE2[i][0]-ROUTE2[i-1][0],ROUTE2[i][1]-ROUTE2[i-1][1]),a2=Math.atan2(ROUTE2[i+1][0]-ROUTE2[i][0],ROUTE2[i+1][1]-ROUTE2[i][1]);let da=Math.atan2(Math.sin(a2-a1),Math.cos(a2-a1));
   if(Math.abs(da)>.6&&acc>15){const key=i+':'+ROUTE2.length;if(X.ann!==key){X.ann=key;hint(`المفتش: «بعد ${Math.round(acc/10)*10} متر، دور على ${da>0?'اليسار':'اليمين'}.»`,4)}break}}}}
const _fin=finish;
finish=function(ok){if(!S.exam){$('toQuiz').style.display='';return _fin(ok)}const pass=score>=30&&ok!==false;S.exam=null;mode='end';$('hud').style.display='none';snd('stopall');DEST=null;ROUTE2=null;
 const allSt=[0,1,2,3].every(i=>(SV.best[i]||0)>=30);if(pass&&allSt){SV.permis=true;SV.pts=30}save();
 $('rT').textContent=pass?(allSt?'🎉 نجحتي! الرخصة ديالك':'✅ نجحتي فامتحان المدينة'):'❌ ما نجحتيش فامتحان المدينة';$('rS').textContent=Math.max(0,score)+'/40';$('rS').className='res '+(pass?'ok':'ko');
 $('rM').textContent=pass?(allSt?'تحلات ليك الخدمة: الطاكسي والتوصيل 🚕📦':'باقي خاصك تنجح فالمراحل 1–4 باش تاخد الرخصة.'):'عاود من بعد. الغلطات اللي كتسقط: الضو الأحمر، الستوب، الراجلين، والضربة.';
 $('rLog').innerHTML=LOG.length?LOG.join('<br>'):'بلا حتى غلطة 👏';show('result');$('toQuiz').style.display='none';setTimeout(()=>{$('qEnd').innerHTML=''},0);
 if(!$('rHome')){$('result').insertAdjacentHTML('beforeend','<button class="ghost" id="rHome" data-go="home">الرئيسية</button>')}};

/* ================= menus ================= */
const _stList=stList;
stList=function(){_stList();const allSt=[0,1,2,3].every(i=>(SV.best[i]||0)>=30);
 $('stList').insertAdjacentHTML('beforeend',`<button class="card ${SV.permis?'hot':''}" id="examCard"><b>5. 🎓 امتحان المدينة</b><small>فأوطاط الحاج، شارع الحسن الثاني: المفتش كيعطيك الطريق. الضو الأحمر، الستوب، الراجلين والضربة كيسقطو مباشرة.</small><small>${SV.permis?'🪪 عندك الرخصة ✅':allSt?'المراحل 1–4 ناجحين ✅ · دوز الامتحان':'خاصك تنجح فالمراحل 1–4 باش تاخد الرخصة'}</small></button>`);
 $('examCard').onclick=()=>E.startExam()};
const _carList=carList;
carList=function(){_carList();document.querySelectorAll('#carList [data-car]').forEach(b=>{const k=b.dataset.car;if(own(k))return;const p=PRICES[k]||8000;b.dataset.buy=k;b.removeAttribute('data-car');b.style.opacity=.75;b.insertAdjacentHTML('beforeend',`<span class="tag">🔒 ${p} د</span>`)});
 const sub=document.querySelector('#garage .sub');if(sub)sub.textContent=`💰 ${SV.money} د · ${SV.permis?'🪪 '+SV.pts+' نقطة':'بلا رخصة'} · الطوموبيلات اللي فيهم 🔒 كتشريهم بالفلوس ديال الخدمة.`};
document.addEventListener('click',e=>{const b=e.target.closest('[data-buy],[data-go="jobs"],[data-go="wx"],[data-job],[data-wx],[data-tm]');if(!b)return;const d=b.dataset;
 if(d.buy){const p=PRICES[d.buy]||8000;if(SV.money<p){flash('💰 خاصك '+p+' د');return panel(`<h3>🔒 ${CARS[d.buy].n}</h3><div>الثمن: ${p} د · عندك: ${SV.money} د</div><div style="margin-top:6px;color:#c8d2ee">خدم فالطاكسي ولا التوصيل باش تجمع الفلوس.</div><button class="g" data-x>واخا</button>`)}
  return panel(`<h3>🚘 ${CARS[d.buy].n}</h3><div>${CARS[d.buy].d}</div><div style="margin-top:6px">الثمن: <b>${p} د</b> · عندك: ${SV.money} د</div><button class="b" id="buyOk" style="margin-top:10px">شري</button> <button class="g" data-x>لا</button>`),$('buyOk').onclick=()=>{SV.money-=p;SV.owned.push(d.buy);SV.car=d.buy;save();$('pnl').style.display='none';carList();ensureModel().then(()=>{buildCar();layoutHud();setGate();dmgApply()})}}
 if(d.go==='jobs'){e.stopPropagation();jobsScreen();show('jobs')}
 if(d.go==='wx'){e.stopPropagation();wxScreen();show('wxs')}
 if(d.job){if(!SV.permis)return;startStage(-2).then(()=>{if(!CD)return;newJob(d.job)})}
 if(d.wx){SV.wx=d.wx;save();wxScreen()}if(d.tm){SV.night=d.tm==='n';save();wxScreen()}},true);
function jobsScreen(){$('jobSub').innerHTML=SV.permis?`💰 ${SV.money} د · 🪪 ${SV.pts}/30 نقطة · 🚕 ${SV.stats.rides} رحلة · 📦 ${SV.stats.deliv} توصيلة`:'🔒 الخدمة كتحل غير ملي تاخد الرخصة: نجح فالمراحل 1–4 ومن بعد فامتحان المدينة.';
 $('jobList').innerHTML=`<button class="card ${SV.permis?'hot':'lock'}" data-job="taxi"><span class="ic">🚕</span><b>طاكسي صغير</b><small>هز الراكب من بلاصة حقيقية فالمدينة ووصلو. الكونطور كيحسب الكيلومترات، والراكب كيعطيك النجوم والبقشيش على حساب السواقة.</small></button>
 <button class="card ${SV.permis?'hot':'lock'}" data-job="deliv"><span class="ic">📦</span><b>التوصيل</b><small>شحن السلعة من حانوت ووصلها. الفران القوي والضربات كيهرسو السلعة وكينقصو من الخلصة.</small></button>
 <div class="card"><b>🧾 المخالفات</b><small>${SV.fines.length?SV.fines.slice(0,6).map(f=>`${f[0]} · ${f[1]} · −${f[2]} د${f[3]?' · −'+f[3]+' نقط':''}`).join('<br>'):'ما عندك حتى مخالفة 👏'}</small></div>`}
function wxScreen(){$('wxList').innerHTML=Object.entries(WX).map(([k,t])=>`<button class="wxb ${SV.wx===k?'on':''}" data-wx="${k}">${t}</button>`).join('');
 $('tmList').innerHTML=`<button class="wxb ${!SV.night?'on':''}" data-tm="d">🌞 النهار</button><button class="wxb ${SV.night?'on':''}" data-tm="n">🌙 الليل</button>`;$('wxCardS').textContent=WX[SV.wx]+(SV.night?' · ليل':'')}
function homeCards(){const c=$('jobCard');c.classList.toggle('lock',!SV.permis);$('jobCardS').textContent=SV.permis?`طاكسي وتوصيل · 💰 ${SV.money} د`:'🔒 كتحل ملي تنجح فالبيرمي';$('wxCardS').textContent=WX[SV.wx]+(SV.night?' · ليل':'')}

/* ================= HUD buttons ================= */
$('bHaz').onclick=()=>{S.haz=!S.haz;$('bHaz').classList.toggle('on',S.haz);snd('clk')};
$('bLit').onclick=()=>{S.lit=!S.lit;litApply();snd('clk')};
$('bWip').onclick=()=>{S.wip=!S.wip;$('bWip').classList.toggle('on',S.wip);snd('clk')};
let hzT=0;
function hudVals(){const city=WORLD==='city'&&(mode==='free');$('money').style.display=city?'':'none';$('pts').style.display=city&&SV.permis?'':'none';$('money').textContent='💰 '+SV.money+' د';$('pts').textContent='🪪 '+SV.pts;}
E.hudVals=hudVals;

/* ================= main tick ================= */
let lastMode='',slowT=0;
E.tick=dt=>{try{
 if(mode+WORLD!==lastMode){lastMode=mode+WORLD;applyWx();dmgApply();hudVals();if(WORLD!=='city'){clearLife();endJob(false);S.exam=null}}
 carTick(dt);wxTick(dt);glassTick(dt);rulesTick(dt);pedTick(dt);aiTick(dt);examTick();
 if(S.haz){hzT+=dt;if(hzT>.45){hzT=0;snd('tick');$('indL').classList.toggle('on');$('indR').classList.toggle('on')}}
 slowT+=dt;if(slowT>.25){slowT=0;actTick();if((T|0)%5===0)save()}}catch(e){console.error('EXT.tick',e)}};

// menus refresh
const _show=show;show=function(id){_show(id);if(id==='home'){homeCards()}if(id){gl.style.display='none';setAct(null)}};
homeCards();if(SV.dmg[SV.car])dmgApply();
})();
