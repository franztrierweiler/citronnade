// Monde 3D de la digue de Villers-sur-Mer, partagé par digue3d.html et galerie3d.html.
const RW=480, RH=270; CAM.W=RW; CAM.H=RH;
const T=CAM.P3, R=rng(11);
const quad=(a,b,c,d,col)=>({verts:[a,b,c,d],faces:[{i:[0,1,2,3],c:col}]});
const boxM=(a,b,c)=>T.box(a,b,c);
function extrudeX(prof,x0,x1,c){ const n=prof.length, verts=[]; prof.forEach(([z,y])=>verts.push([x0,y,z])); prof.forEach(([z,y])=>verts.push([x1,y,z]));
  const faces=[{i:prof.map((_,k)=>k),c},{i:prof.map((_,k)=>n+k).reverse(),c}]; for(let k=0;k<n;k++){ const k2=(k+1)%n; faces.push({i:[k,k2,n+k2,n+k],c}); } return {verts,faces}; }

// ---------------- décor ----------------
const M=[];
// promenade pavée (z de -2 à 10), briques rouges en rangées décalées
{ const parts=[]; const reds=['#a65a46','#9a5040','#b06450','#94503e'];
  for(let z=-2;z<10;z+=0.5) for(let x=-160+((z*2)%2?0.5:0);x<40;x+=1) parts.push(quad([x,0,z],[x+1,0,z],[x+1,0,z+0.5],[x,0,z+0.5],reds[Math.floor(R()*4)]));
  M.push(T.merge(...parts)); }
// rue et trottoir côté ville
M.push(gridM(steps(-200,60,10),[-40,-25,-12,-2.4],0,(i,j)=>(i+j)%2?'#7b7f86':'#777b82'));
// bordure de la promenade côté ville
M.push(boxM([-160,0,-2.4],[40,0.15,-2],'#c9c3b3'));
// muret blanc arrondi et mur de la digue jusqu'à la plage
// escaliers vers la plage tous les 30 m, avec garde-corps ; le muret s'interrompt à chaque escalier
const STAIRS=[-135,-105,-75,-45,-15,15], SW=1.2;
{ let a=-160; const PAR=[[10,0],[10,0.85],[10.1,0.97],[10.4,0.97],[10.55,0.85],[10.55,-2.5],[10,-2.5]];
  const seg=(x0,x1)=>{ for(let x=x0;x<x1;x+=2) M.push(extrudeX(PAR,x,Math.min(x+2,x1),'#ece9e0')); }; // tronçons courts : tri du peintre correct
  for(const xs of STAIRS){ seg(a,xs-SW-0.2); a=xs+SW+0.2; } seg(a,40);
  for(const xs of STAIRS){
    for(let i=0;i<12;i++) M.push(boxM([xs-SW,-2.5,10+i*0.32],[xs+SW,-0.2*(i+1),10+(i+1)*0.32],i%2?'#dedbd2':'#e6e3da'));
    [xs-SW-0.2, xs+SW].forEach(x=>{
      M.push(extrudeX([[10,0.97],[10,-2.5],[13.84,-2.5],[13.84,-1.6]],x,x+0.2,'#ece9e0'));
      const rx=x+0.07; M.push(extrudeX([[10,1.9],[10,1.83],[13.84,-0.73],[13.84,-0.66]],rx,rx+0.06,'#9aa0a6'));
      [[10.15,0.87],[12,-0.37],[13.7,-1.5]].forEach(([z,y])=>M.push(boxM([rx,y,z-0.03],[rx+0.06,y+0.95,z+0.03],'#9aa0a6'))); }); } }
// plage, sable mouillé, écume, mer (découpées en dalles : une face dont un sommet est derrière la caméra n'est pas dessinée)
function gridM(xs,zs,y,col){ const parts=[]; for(let i=0;i<xs.length-1;i++) for(let j=0;j<zs.length-1;j++) parts.push(quad([xs[i],y,zs[j]],[xs[i+1],y,zs[j]],[xs[i+1],y,zs[j+1]],[xs[i],y,zs[j+1]],typeof col==='function'?col(i,j):col)); return T.merge(...parts); }
function steps(a,b,s){ const r=[]; for(let v=a;v<b;v+=s) r.push(v); r.push(b); return r; }
M.push(gridM(steps(-500,300,10),steps(10.55,62,6),-2.5,(i,j)=>(i+j)%2?'#dcc79c':'#d8c398'));
M.push(gridM(steps(-500,300,10),[62,67,72],-2.5,'#b9a57c'));
M.push(gridM(steps(-500,300,10),[71.5,73],-2.52,'#f4f8fa'));
M.push(gridM(steps(-3000,3000,100),[73,90,120,170,250,400,700,1200,2000,4000],-2.55,(i,j)=>(i+j)%2?'#3a80b8':'#3c84bc'));
// cabines blanches, dos à la digue
for(let x=-150;x<36;x+=1.9){ if(STAIRS.some(xs=>Math.abs(x+0.8-xs)<2.2)) continue; M.push(boxM([x,-2.5,10.7],[x+1.6,0.3,13],'#f2f0ea'));
  M.push(T.prism([[x-0.08,0.3],[x+0.8,1.12],[x+1.68,0.3]],10.62,13.08,'#f7f5f0')); }
// lampadaires blancs à deux bras
for(let x=-140;x<-20;x+=22){ M.push(boxM([x-0.08,0,0.5],[x+0.08,7.5,0.66],'#f2f2f2')); M.push(boxM([x-1.1,7.4,0.5],[x+1.1,7.5,0.66],'#f2f2f2'));
  M.push(boxM([x-1.25,7.1,0.45],[x-0.85,7.4,0.7],'#ffffff')); M.push(boxM([x+0.85,7.1,0.45],[x+1.25,7.4,0.7],'#ffffff')); }
// mâts et drapeaux
[[-30,'#1f5ab0'],[-75,'#d8312f'],[-120,'#1f5ab0']].forEach(([x,c])=>{ M.push(boxM([x,0,9.2],[x+0.08,8,9.28],'#dddddd')); M.push(quad([x+0.08,7.9,9.24],[x+1.6,7.7,9.24],[x+1.6,6.9,9.24],[x+0.08,7.1,9.24],c)); });
// jardinières fleuries et bancs
for(let x=-120;x<30;x+=30){ M.push(boxM([x,0,-1.6],[x+1.2,0.6,-0.8],'#7a8a80')); for(let k=0;k<5;k++) M.push(boxM([x+0.1+k*0.22,0.6,-1.4],[x+0.25+k*0.22,0.85,-1.0],k%2?'#d8312f':'#e87ab0'));
}
// bancs face à la mer le long du muret, tous les 10 m (sauf devant les escaliers)
for(let x=-150;x<36;x+=10){ if(STAIRS.some(xs=>Math.abs(x+1-xs)<3)) continue;
  for(let k=0;k<3;k++) M.push(boxM([x,0.42,8.55+k*0.15],[x+2,0.46,8.67+k*0.15],'#8a5a32'));
  for(let k=0;k<3;k++) M.push(boxM([x,0.55+k*0.13,8.47],[x+2,0.64+k*0.13,8.52],'#8a5a32'));
  [x+0.15,x+1.75].forEach(lx=>{ M.push(boxM([lx,0,8.5],[lx+0.1,0.42,8.56],'#2b3a33')); M.push(boxM([lx,0,8.92],[lx+0.1,0.42,8.98],'#2b3a33')); M.push(boxM([lx,0.42,8.45],[lx+0.1,0.95,8.5],'#2b3a33')); }); }
// villas normandes côté ville
for(let x=-150;x<-40;x+=13){ const h=9+Math.floor(R()*5), d0=-4, d1=-12;
  M.push(boxM([x,0,d1],[x+11,h,d0],'#efe6d2'));
  M.push(T.prism([[x-0.4,h],[x+5.5,h+5],[x+11.4,h]],d1-0.4,d0+0.4,'#4a4a58'));
  for(let k=0;k<5;k++) M.push(boxM([x+1+k*2.2,0.5,d0-0.01],[x+1.25+k*2.2,h,d0+0.05],'#6b4423'));
  M.push(boxM([x,h*0.5,d0-0.01],[x+11,h*0.5+0.25,d0+0.05],'#6b4423'));
  for(let k=0;k<3;k++){ M.push(boxM([x+1.8+k*3.4,1.6,d0-0.02],[x+3+k*3.4,3.2,d0+0.06],'#3a5a7a')); M.push(boxM([x+1.8+k*3.4,h*0.5+1,d0-0.02],[x+3+k*3.4,h*0.5+2.6,d0+0.06],'#3a5a7a')); } }
// falaises des Vaches Noires au loin (ouest)
for(let k=0;k<6;k++){ const x0=-3000+k*320, hh=24+((k*7)%5)*4; M.push(extrudeX([[220,-2.5],[220,hh*0.7],[280,hh],[420,hh+4],[420,-2.5]],x0,x0+330,k%2?'#5b5146':'#554b40')); M.push(extrudeX([[280,hh],[420,hh+4],[420,hh+6],[280,hh+2]],x0,x0+330,'#4f7a3a')); }
// porte-conteneurs et voilier au large
M.push(boxM([-60,-2.55,700],[20,6,712],'#1c1c22')); for(let k=0;k<8;k++) M.push(boxM([-56+k*8,6,701],[-49+k*8,11,711],['#c0392b','#2e86c1','#f1c40f','#27ae60'][k%4])); M.push(boxM([10,6,700],[18,18,712],'#f4f4f4'));
M.push(boxM([-20,-2.55,240],[-14,-1.8,242],'#ffffff')); M.push(T.prism([[-17,-1.8],[-17,6],[-13,-1.8]],240.9,241.1,'#ffffff'));


const STAND_M=[];
// ---------------- stand de Camille (niveau 2 : roulettes et auvent) ----------------
{ const x0=-2.2, x1=-0.4, z0=3.0, z1=3.8;
  STAND_M.push(boxM([x0,0.15,z0],[x1,0.82,z1],'#b07a45')); STAND_M.push(boxM([x0-0.05,0.82,z0-0.05],[x1+0.05,0.88,z1+0.05],'#d8a26a'));
  for(let k=0;k<5;k++) STAND_M.push(boxM([x0+0.05+k*0.36,0.2,z0-0.01],[x0+0.08+k*0.36,0.78,z0+0.01],'#6b4423'));
  [[x0+0.15,z0],[x1-0.15,z0]].forEach(([x,z])=>STAND_M.push(boxM([x-0.08,0,z-0.02],[x+0.08,0.16,z+0.02],'#222')));
  [[x0,z0],[x1,z0],[x0,z1],[x1,z1]].forEach(([x,z])=>STAND_M.push(boxM([x-0.03,0.88,z-0.03],[x+0.03,2.05,z+0.03],'#888')));
  for(let k=0;k<9;k++){ const a=x0-0.15+k*0.233, b=a+0.233; STAND_M.push(quad([a,2.15,z0-0.35],[b,2.15,z0-0.35],[b,2.05,z1+0.2],[a,2.05,z1+0.2],k%2?'#ffffff':'#f4d03f'));
    STAND_M.push(quad([a,2.15,z0-0.35],[b,2.15,z0-0.35],[b,1.95,z0-0.37],[a,1.95,z0-0.37],k%2?'#ffffff':'#f4d03f')); }
  for(let k=0;k<6;k++) STAND_M.push(boxM([x0+0.1+k*0.09,0.88,z0+0.2],[x0+0.17+k*0.09,0.95,z0+0.28],'#f5d614'));
  for(let k=0;k<4;k++) STAND_M.push(boxM([x0+1.0+k*0.12,0.88,z0+0.2],[x0+1.07+k*0.12,1.05,z0+0.27],'#ffffff'));
  STAND_M.push(boxM([x0+0.7,0.88,z0+0.25],[x0+0.82,1.1,z0+0.37],'#f7e36a')); }

// ---------------- sprites 2D ----------------
const PX=0.04; // mètres par pixel de sprite
function dog3d(g,x,by,c){ P(g,x,by-6,10,4,c); P(g,x+8,by-9,4,4,c); P(g,x+8,by-10,1.5,2.5,'#5e3a1e'); [1,3.5,6.5,8.5].forEach(k=>P(g,x+k,by-2,1.5,2,c)); P(g,x+12,by-7.5,1.5,1.5,c); }
function personSprite(r,x,z,ex,y){ const o=rndPerson(r,ex||{}); return {pos:[x,y||0,z],h:o.h*PX,px:o.h,draw:g=>person(g,-5,0,o)}; }
// panneau « Villers-sur-Mer » au bord de la promenade
const SIGN={pos:[-8.6,0,3.0],h:2.4,px:56,draw:g=>{ const s='VILLERS-SUR-MER', w=textW(s)+12;
  P(g,-w/2+4,-56,2,56,'#9aa0a6'); P(g,w/2-6,-56,2,56,'#9aa0a6');
  P(g,-w/2,-60,w,15,'#ffffff'); P(g,-w/2+1,-59,w-2,13,'#1f5ab0'); text(g,s,-w/2+6,-55,'#ffffff'); }};
// vacanciers et parasols sur la plage
const BEACH_S=[]; { const r=rng(23); for(let i=0;i<40;i++){ const x=-90+r()*110, z=16+r()*44;
  if(r()<0.35){ const c=pick(r,['#e23b2e','#3a7bd5','#f2b21a','#2e9d5a']); BEACH_S.push({pos:[x,-2.5,z],h:2.0,px:10,draw:g=>parasol(g,-4,-10,c)}); }
  else BEACH_S.push(personSprite(r,x,z,{},-2.5)); } }
// Camille, la file et les promeneurs autour du stand 3D
function promenadeSprites(r){ const S=[{pos:[-1.3,0,4.3],h:31*PX,px:31,draw:g=>camille(g,0,0)}];
  [[-1.8,1.9],[-0.6,1.6],[0.6,1.8],[1.8,1.5]].forEach(([x,z],i)=>S.push(personSprite(r,x,z,{walk:false,cup:i===3})));
  for(let i=0;i<14;i++) S.push(personSprite(r,-60+r()*70,0.3+r()*8.4,{walk:r()<0.6}));
  S.push({pos:[5,0,6],h:0.45,px:11,draw:g=>dog3d(g,-6,0,'#d9b15a')}); S.push(personSprite(r,6.5,6.2,{})); return S; }
// rendu d'une vue dans un canevas 480×270
function render3d(g,cam,meshes,sprites,o){ o=o||{};
  if(!o.noSky){ const sk=g.createLinearGradient(0,0,0,RH*0.6); sk.addColorStop(0,'#3f8fd8'); sk.addColorStop(1,'#cfe5f2'); g.fillStyle=sk; g.fillRect(0,0,RW,RH); }
  T.render(g,meshes,T.camera(cam.pos,cam.target,cam.fov||60),{fog:o.fog||'#cfe5f2',fogFar:900,ambient:0.68,light:[-0.3,0.9,-0.4],sprites}); }
