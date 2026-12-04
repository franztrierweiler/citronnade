// Hélicoptère NH90 « Caïman » de l'armée de Terre en volumes 3D (mètres ; x vers l'avant, y vers le haut, z vers la droite).
// D'après des photos : fuselage arrondi et trapu, nez bombé avec tourelle optronique sous le menton, grandes vitres de cockpit,
// petites vitres carrées de cabine, porte latérale coulissante, carénages latéraux (sponsons) bas, capots moteurs sur le toit avec
// tuyères, poutre de queue qui remonte, dérive avec rotor anticouple à gauche et stabilisateur à droite, rotor principal à 4 pales
// (diamètre 16,3 m). Camouflage vert et brun mat, cocardes tricolores.
// Dépend de jet3d.js (ringMesh, cyl, slab, finSlab, shadeHex) et de poly3d.js (T).
const NH={g1:'#4b5534', g2:'#3b4429', br:'#5a4a32', dk:'#22261c', glass:'#2c3a44', metal:'#5a5f58', black:'#141614'};
function camo(i,k){ const n=(i*7+k*13)%9; return n<4?NH.g1:n<7?NH.g2:NH.br; }
function bladeSlab(cx,cy,cz,ang,r0,r1,w,c){ const ca=Math.cos(ang), sa=Math.sin(ang), px=-sa*w/2, pz=ca*w/2;
  const a=[cx+ca*r0+px,cy,cz+sa*r0+pz], b=[cx+ca*r1+px,cy,cz+sa*r1+pz], d=[cx+ca*r1-px,cy,cz+sa*r1-pz], e=[cx+ca*r0-px,cy,cz+sa*r0-pz];
  return slab([a,b,d,e],0.06,c); }
function nh90Mesh(rotorAngle){ const P=[], ra=rotorAngle||0;
  // fuselage : nez bombé, cabine, poutre de queue qui remonte
  const ST=[[8.1,0.2,0.25,1.25],[7.7,0.72,0.72,1.35],[7.1,1.0,0.98,1.48],[6.1,1.18,1.12,1.6],[4.6,1.26,1.22,1.66],[2.4,1.27,1.26,1.7],[0.4,1.27,1.26,1.72],
    [-1.4,1.2,1.2,1.78],[-3.0,0.88,0.84,2.02],[-5.0,0.55,0.55,2.32],[-7.0,0.36,0.4,2.58],[-8.3,0.28,0.32,2.72]];
  P.push(ringMesh(ST,14,(i,k)=>{ // k=0 flanc droit, 3-4 dessus, 7 flanc gauche, 10-11 dessous
    if(i>=1&&i<=2&&(k<=5||k>=13)) return NH.glass;     // grandes vitres du cockpit (avant et côtés)
    if(i===3&&(k===1||k===2||k===5||k===6)) return NH.glass;
    return camo(i,k); }));
  // tourelle optronique sous le menton
  P.push(cyl(7.75,7.2,0.72,0,0.28,NH.dk,10)); P.push(cyl(7.78,7.74,0.72,0,0.2,NH.glass,10));
  // vitres carrées de la cabine, porte coulissante, marchepied
  [-1,1].forEach(s=>{ [3.8,2.4,1.0,-0.4].forEach(wx=>P.push(T.box([wx-0.32,2.0,s*1.24-0.04],[wx+0.32,2.55,s*1.24+0.04],NH.glass)));
    P.push(T.box([1.2,0.95,s*1.26-0.03],[3.3,2.75,s*1.26+0.03],NH.dk)); P.push(T.box([1.25,1.0,s*1.27-0.03],[3.25,2.7,s*1.27+0.03],NH.g2));
    // sponsons (carénages des trains principaux)
    const sp=ringMesh([[3.4,0.15,0.2,0.85],[3.0,0.42,0.38,0.85],[1.0,0.46,0.42,0.85],[-0.6,0.4,0.36,0.88],[-1.0,0.12,0.15,0.9]],10,(i,k)=>camo(i+3,k)); sp.verts.forEach(v=>v[2]+=s*1.35); P.push(sp);
    P.push(cyl(0.6,0.2,0.32,s*1.35,0.32,NH.black,10));   // roue principale (vue de côté : disque approximatif)
    // tuyères des moteurs sur le toit
    P.push(cyl(-0.9,-2.0,3.25,s*0.55,0.22,NH.dk,10)); });
  P.push(T.box([6.4,0.18,-0.08],[6.6,0.62,0.08],NH.metal)); P.push(cyl(6.6,6.3,0.2,0,0.2,NH.black,10));   // train avant
  // capots moteurs et boîte de transmission sur le toit
  P.push(ringMesh([[3.4,0.35,0.2,2.95],[2.8,0.85,0.5,3.0],[0.4,0.9,0.55,3.05],[-1.4,0.75,0.45,3.05],[-2.2,0.25,0.2,2.95]],12,(i,k)=>camo(i+5,k)));
  P.push(T.box([1.0,3.3,-0.25],[1.6,3.9,0.25],NH.metal)); P.push(cyl(1.0,1.6,3.95,0,0.42,NH.dk,10));
  // rotor principal à 4 pales (moyeu au-dessus du mât)
  P.push(T.box([1.15,3.95,-0.12],[1.45,4.25,0.12],NH.metal));
  for(let b=0;b<4;b++) P.push(bladeSlab(1.3,4.2,0,ra+b*Math.PI/2,0.3,8.15,0.6,NH.black));
  // dérive, rotor anticouple à gauche, stabilisateur à droite
  P.push(finSlab([[-7.2,2.6],[-8.4,4.7],[-9.1,4.7],[-8.6,2.6]],0.18,NH.g2));
  P.push(T.box([-8.75,3.75,-0.22],[-8.55,3.95,-0.12],NH.metal));
  for(let b=0;b<4;b++){ const a=ra*2.3+b*Math.PI/2, ca=Math.cos(a), sa=Math.sin(a), cx=-8.65, cy=3.85;
    const m=finSlab([[cx+ca*0.15-sa*0.1,cy+sa*0.15+ca*0.1],[cx+ca*1.6-sa*0.1,cy+sa*1.6+ca*0.1],[cx+ca*1.6+sa*0.1,cy+sa*1.6-ca*0.1],[cx+ca*0.15+sa*0.1,cy+sa*0.15-ca*0.1]],0.04,NH.black);
    m.verts.forEach(v=>v[2]+=-0.27); P.push(m); }
  P.push(slab([[-8.0,3.3,0.15],[-8.6,3.3,1.9],[-9.1,3.3,1.9],[-8.9,3.3,0.15]],0.08,NH.g1));
  // cocardes tricolores sur la poutre de queue
  [-1,1].forEach(s=>{ [[0.32,'#2f5fd0'],[0.21,'#ffffff'],[0.1,'#d8312f']].forEach(([r,c],i)=>{ const pts=[]; for(let k=0;k<14;k++){ const a=k/14*Math.PI*2; pts.push([-4.6+Math.cos(a)*r, 2.32+Math.sin(a)*r]); }
    const m=finSlab(pts,0.01,c); m.verts.forEach(v=>v[2]+=s*(0.59+i*0.006)); P.push(m); }); });
  return T.merge(...P.filter(Boolean)); }
// Placement : position, cap (vecteur horizontal), tangage et roulis.
function placeModel(mesh,pos,dir,o){ o=o||{}; const ry=Math.atan2(-dir[2],dir[0]), opt={ry,rz:o.pitch||0,rx:o.roll||0,t:pos};
  return {mesh:T.transform(mesh,opt), at:(p)=>T.transform({verts:[p],faces:[]},opt).verts[0]}; }
// Disque flou du rotor (dessiné en 2D par-dessus le rendu) : cercle projeté, translucide.
function rotorBlur(g,cam,center,radius,alpha){ g.save(); g.globalAlpha=alpha||0.22; g.fillStyle='#1a1c18'; g.beginPath(); let first=true;
  for(let k=0;k<=32;k++){ const a=k/32*Math.PI*2, q=T.project([center[0]+Math.cos(a)*radius,center[1],center[2]+Math.sin(a)*radius],cam); if(!q) continue; if(first){ g.moveTo(q[0],q[1]); first=false; } else g.lineTo(q[0],q[1]); }
  g.closePath(); g.fill(); g.restore(); }
