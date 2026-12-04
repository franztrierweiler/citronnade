// Alpha Jet de la Patrouille de France en volumes 3D (unités : mètres ; x vers l'avant, y vers le haut, z vers la droite).
// Proportions de l'avion réel : longueur ~12,3 m, envergure ~9,1 m, hauteur ~4,2 m. Fuselage effilé à nez pointu et perche,
// cockpit biplace en tandem (place arrière surélevée), entrées d'air semi-circulaires sur les flancs, deux réacteurs en nacelles
// latérales, aile haute en flèche à dièdre négatif, empennage horizontal à dièdre négatif, dérive en flèche, nacelle fumigène.
// Livrée : bleu, bandes rouge et blanche le long du fuselage et sur l'aile, dérive tricolore.
const JET={blue:'#1e3a7e', blue2:'#284a96', red:'#d8312f', white:'#f2f2f2', glass:'#7fa9c4', frame:'#f2f2f2', metal:'#5a6068', dark:'#14161c'};
function ringMesh(stations,sides,colorAt,topOnly){ const verts=[], faces=[], n=sides;
  stations.forEach(([x,hw,hh,yc])=>{ for(let k=0;k<n;k++){ const a=topOnly?Math.PI*k/(n-1):2*Math.PI*k/n; verts.push([x,yc+hh*Math.sin(a),hw*Math.cos(a)]); } });
  for(let i=0;i<stations.length-1;i++) for(let k=0;k<(topOnly?n-1:n);k++){ const k2=(k+1)%n, a=i*n+k, b=i*n+k2, c=(i+1)*n+k2, d=(i+1)*n+k;
    faces.push({i:[a,b,c,d],c:colorAt(i,k)}); }
  return {verts,faces}; }
function slab(pts,th,c){ // plan mince (aile, dérive) : contour 3D pts, épaisseur th vers le bas
  const n=pts.length, verts=pts.map(p=>p.slice()).concat(pts.map(([x,y,z])=>[x,y-th,z]));
  const faces=[{i:pts.map((_,k)=>k),c},{i:pts.map((_,k)=>n+k).reverse(),c:shadeHex(c,0.8)}];
  for(let k=0;k<n;k++){ const k2=(k+1)%n; faces.push({i:[k,k2,n+k2,n+k],c:shadeHex(c,0.9)}); } return {verts,faces}; }
function finSlab(pts,th,c){ const n=pts.length, verts=pts.map(([x,y])=>[x,y,-th/2]).concat(pts.map(([x,y])=>[x,y,th/2]));
  const faces=[{i:pts.map((_,k)=>k),c},{i:pts.map((_,k)=>n+k).reverse(),c}]; for(let k=0;k<n;k++){ const k2=(k+1)%n; faces.push({i:[k,k2,n+k2,n+k],c:shadeHex(c,0.85)}); } return {verts,faces}; }
function shadeHex(hex,k){ const v=parseInt(hex.slice(1),16); const f=x=>Math.max(0,Math.min(255,Math.round(x*k))); return '#'+[f(v>>16),f((v>>8)&255),f(v&255)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
function cyl(x0,x1,y,z,r,c,n){ const st=[[x0,r,r,y],[x1,r,r,y]], m=ringMesh(st,n||8,()=>c); m.verts.forEach(v=>v[2]+=z); return m; }
function alphaJetMesh(){ const P=[];
  // fuselage : sections (x, demi-largeur, demi-hauteur, centre en y)
  const ST=[[6.6,0.03,0.03,-0.2],[6.1,0.2,0.22,-0.16],[5.2,0.42,0.48,-0.1],[4.2,0.56,0.66,-0.03],[3.2,0.63,0.76,0.03],[2.2,0.67,0.77,0.08],[1.2,0.7,0.8,0.08],
    [0.2,0.72,0.8,0.06],[-1.2,0.7,0.74,0.06],[-2.6,0.62,0.66,0.1],[-4.0,0.48,0.54,0.2],[-5.3,0.34,0.42,0.3],[-6.3,0.22,0.32,0.34]];
  P.push(ringMesh(ST,12,(i,k)=>{ const side=(k===0||k===6), low=(k===11||k===7);   // k=0 et 6 : flancs ; 3 : dessus ; 9 : dessous
    if(i===0) return '#1a1a1a'; if(i>=1&&i<=10&&low) return JET.red; if(i>=1&&i<=10&&k>=8&&k<=10) return JET.white; if(k>=8&&k<=10) return shadeHex(JET.blue,0.8); return JET.blue; }));
  P.push(cyl(6.55,7.3,0,0,0.025,JET.metal,6));   // perche de nez
  // verrières en tandem : avant, puis arrière surélevée
  P.push(ringMesh([[4.5,0.06,0.05,0.62],[4.0,0.4,0.3,0.62],[3.2,0.5,0.45,0.66],[2.5,0.46,0.42,0.7]],9,()=>JET.glass,true));
  P.push(ringMesh([[2.5,0.46,0.48,0.74],[1.8,0.5,0.6,0.76],[1.0,0.48,0.56,0.78],[0.3,0.3,0.3,0.78],[-0.4,0.06,0.05,0.78]],9,(i)=>i===3?JET.blue:JET.glass,true));
  P.push(ringMesh([[4.06,0.42,0.32,0.62],[3.94,0.42,0.32,0.62]],9,()=>JET.frame,true)); P.push(ringMesh([[4.6,0.52,0.1,0.6],[-0.5,0.52,0.1,0.72]],2,()=>JET.frame,false)); P.push(ringMesh([[2.52,0.47,0.5,0.74],[2.45,0.47,0.5,0.74]],9,()=>JET.frame,true));
  // entrées d'air semi-circulaires et nacelles des réacteurs, tuyères
  [-1,1].forEach(s=>{ P.push(ringMesh([[1.4,0.34,0.38,0],[0.6,0.38,0.42,0],[-1.5,0.38,0.42,0.02],[-3.4,0.32,0.36,0.08],[-4.3,0.26,0.3,0.1]],10,()=>JET.blue2,false));
    const m=P[P.length-1]; m.verts.forEach(v=>v[2]+=s*0.78);
    const mouth=cyl(1.41,1.45,0,s*0.78,0.3,JET.dark,10); P.push(mouth);
    P.push(cyl(-4.3,-4.65,0.1,s*0.78,0.24,JET.metal,10)); P.push(cyl(-4.64,-4.67,0.1,s*0.78,0.18,JET.dark,10)); });
  // aile haute en flèche à dièdre négatif (envergure 9,1 m), bandes rouge et blanche
  [-1,1].forEach(s=>{ const yR=0.6, yT=0.18, zR=0.65*s, zT=4.55*s;
    P.push(slab([[1.0,yR,zR],[-1.05,yT,zT],[-2.75,yT,zT],[-2.1,yR,zR]],0.12,JET.blue));
    P.push(slab([[0.15,yR+0.005,zR],[-1.55,yT+0.005,zT*0.8],[-1.95,yT+0.005,zT*0.8],[-0.45,yR+0.005,zR]].map(([x,y,z],i)=>[x,i===1||i===2?yR-(yR-yT)*0.8+0.005:y,z]),0.01,JET.red));
    P.push(slab([[-0.45,yR+0.006,zR],[-1.95,yR-(yR-yT)*0.8+0.006,zT*0.8],[-2.3,yR-(yR-yT)*0.8+0.006,zT*0.8],[-1.0,yR+0.006,zR]],0.01,JET.white));
    // empennage horizontal à dièdre négatif
    P.push(slab([[-4.6,0.38,0.25*s],[-5.7,0.08,2.3*s],[-6.35,0.08,2.3*s],[-6.2,0.38,0.25*s]],0.07,JET.blue)); });
  // dérive en flèche, tricolore
  P.push(finSlab([[-3.6,0.62],[-5.45,2.75],[-6.55,2.75],[-6.4,0.62]],0.1,JET.blue));
  P.push(finSlab([[-4.2,0.9],[-5.0,2.1],[-5.35,2.1],[-4.65,0.9]],0.115,JET.white)); P.push(finSlab([[-4.65,0.9],[-5.35,2.1],[-5.75,2.1],[-5.15,0.9]],0.115,JET.red));
  P.push(finSlab([[-5.15,0.9],[-5.75,2.1],[-6.0,2.1],[-5.55,0.9]],0.115,JET.white));
  // nacelle fumigène sous le fuselage
  P.push(cyl(1.0,-1.4,-0.92,0,0.14,JET.white,8)); P.push(cyl(-1.4,-1.5,-0.92,0,0.1,JET.dark,8));
  return T.merge(...P); }
const ALPHA=alphaJetMesh();
// Place un avion : position, cap (vecteur de direction horizontal), roulis, tangage. Rend aussi la position d'un point local.
function placeJet(pos,dir,o){ o=o||{}; const ry=Math.atan2(-dir[2],dir[0]);
  const opt={ry,rz:o.pitch||0,rx:o.roll||0,t:pos};
  return {mesh:T.transform(ALPHA,opt), at:(p)=>T.transform({verts:[p],faces:[]},opt).verts[0]}; }
// Traînée de fumée : sprites ronds qui grossissent vers l'arrière.
function smokeSprites(start,dir,len,color,step){ const S=[]; for(let d=0;d<len;){ const r=0.6+d*0.012, p=[start[0]-dir[0]*d,start[1]-dir[1]*d,start[2]-dir[2]*d]; // traînée continue : disques qui se recouvrent
  S.push({pos:p,h:r*2,px:10,draw:g=>{ g.globalAlpha=0.85; g.fillStyle=color; g.beginPath(); g.arc(0,-5,5,0,Math.PI*2); g.fill(); g.globalAlpha=1; }}); d+=r*0.55; } return S; }
// Pilote qui salue, en sprite, à placer dans la verrière avant.
function saluteSprite(pos){ return {pos,h:0.75,px:16,bias:2,draw:g=>{ g.fillStyle='#f4f4f4'; g.beginPath(); g.arc(0,-10,4.5,0,7); g.fill(); g.fillStyle='#2b2f40'; g.fillRect(-1,-12,5,2.6);
  g.fillStyle='#5a6a40'; g.fillRect(0.5,-8,3,2.4); g.strokeStyle='#3a4a2a'; g.lineWidth=2.4; g.beginPath(); g.moveTo(-4,0); g.lineTo(-7,-8); g.lineTo(-2,-12); g.stroke();
  g.fillStyle='#1a1a1a'; g.beginPath(); g.arc(-2,-12,1.5,0,7); g.fill(); g.fillStyle='#4a5a3a'; g.fillRect(-5,-5,10,6); }}; }

// Repère écran d'une caméra : vecteur avant, vecteur droit (vérifié par projection), vecteur haut.
function camAxes(cam){ const f=[cam.target[0]-cam.pos[0],cam.target[1]-cam.pos[1],cam.target[2]-cam.pos[2]], l=Math.hypot(...f); f[0]/=l; f[1]/=l; f[2]/=l;
  let r=[-f[2],0,f[0]]; const lr=Math.hypot(...r); r=[r[0]/lr,0,r[2]/lr];
  const c=T.camera(cam.pos,cam.target,cam.fov||60), q=T.project([cam.pos[0]+f[0]*40+r[0]*10,cam.pos[1]+f[1]*40,cam.pos[2]+f[2]*40+r[2]*10],c);
  if(q&&q[0]<RW/2) r=[-r[0],0,-r[2]]; return {f,r}; }
