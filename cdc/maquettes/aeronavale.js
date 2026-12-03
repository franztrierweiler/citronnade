// Rafale Marine et porte-avions Charles de Gaulle en volumes 3D (mètres ; x vers l'avant, y vers le haut, z vers la droite = tribord).
// D'après des photos libres. Dépend de jet3d.js (ringMesh, cyl, slab, finSlab, shadeHex) et de poly3d.js (T).
//
// Rafale M : long nez à radôme, verrière bulle monobloc à teinte dorée avec arceau avant, perche de ravitaillement fixe à droite,
// fuselage aplati et « mixte » (plus large que haut au niveau de l'aile), grandes entrées d'air en demi-lune sous le cockpit,
// plans canard en flèche juste derrière le cockpit, aile delta (flèche ~48°) à rails de missiles en bout d'aile, dérive haute en flèche
// prolongée par une arête dorsale, deux tuyères rapprochées, crosse d'appontage, gris marine (dessous plus clair), cocardes.
const RF={g:'#7d858c', g2:'#8e969c', top:'#737b82', radome:'#6a7176', dk:'#22262a', glass:'#6a6340', frame:'#4a5056', metal:'#4a4f54'};
function rafaleMesh(afterburner){ const P=[];
  // fuselage : sections (x, demi-largeur, demi-hauteur, centre y) — aplati à l'arrière
  const ST=[[8.1,0.03,0.03,0.1],[7.5,0.16,0.17,0.1],[6.6,0.33,0.34,0.12],[5.6,0.48,0.47,0.15],[4.6,0.58,0.56,0.18],[3.6,0.66,0.6,0.2],
    [2.6,0.95,0.58,0.12],[1.2,1.2,0.58,0.06],[-0.6,1.28,0.56,0.04],[-2.6,1.25,0.54,0.04],[-4.6,1.12,0.5,0.04],[-6.3,0.95,0.46,0.04],[-7.2,0.82,0.42,0.04]];
  P.push(ringMesh(ST,14,(i,k)=>{ if(i<=1) return RF.radome; if(k>=8&&k<=12) return RF.g2; if(k>=2&&k<=5) return RF.top; return RF.g; }));
  // verrière bulle et arceau avant, arête dorsale jusqu'à la dérive
  P.push(ringMesh([[5.7,0.06,0.05,0.62],[5.1,0.36,0.32,0.64],[4.0,0.46,0.46,0.7],[2.8,0.42,0.42,0.72],[1.9,0.22,0.2,0.7],[1.6,0.05,0.04,0.68]],11,()=>RF.glass,true));
  P.push(ringMesh([[5.12,0.37,0.33,0.64],[5.02,0.37,0.33,0.64]],11,()=>RF.frame,true));
  P.push(ringMesh([[1.9,0.32,0.22,0.68],[0.0,0.4,0.28,0.62],[-2.5,0.32,0.22,0.58],[-3.4,0.12,0.1,0.56]],11,()=>RF.top,true));
  P.push(cyl(5.4,7.2,0.66,0.42,0.045,RF.metal,6)); P.push(cyl(5.4,5.6,0.66,0.42,0.08,RF.g,6));   // perche de ravitaillement fixe
  [-1,1].forEach(s=>{
    // entrées d'air en demi-lune, sous et en arrière du cockpit
    const it=ringMesh([[3.0,0.06,0.05,-0.18],[2.75,0.36,0.42,-0.18],[1.6,0.42,0.46,-0.16],[0.0,0.4,0.44,-0.12],[-1.6,0.3,0.34,-0.08]],12,()=>RF.g,false);
    it.verts.forEach(v=>v[2]+=s*0.92); P.push(it); P.push(cyl(2.76,2.8,-0.18,s*0.92,0.32,RF.dk,12));
    P.push(slab([[2.9,0.1,s*1.0],[2.3,0.1,s*1.25],[0.4,0.08,s*1.38],[0.0,0.08,s*1.1]],0.08,RF.g));                // carénage d'emplanture
    // plans canard en flèche, léger dièdre
    P.push(slab([[3.15,0.28,s*0.95],[1.95,0.42,s*2.35],[1.35,0.42,s*2.35],[1.55,0.28,s*0.95]],0.07,RF.g));
    // aile delta (bord d'attaque ~48°), bord de fuite droit, rail de missile et missile en bout d'aile
    P.push(slab([[1.4,0.0,s*1.15],[-3.6,-0.08,s*5.35],[-4.9,-0.08,s*5.35],[-6.7,-0.02,s*1.15]],0.16,RF.g));
    P.push(slab([[-3.4,-0.06,s*5.36],[-5.1,-0.06,s*5.36],[-5.1,-0.06,s*5.46],[-3.4,-0.06,s*5.46]],0.1,RF.metal));
    P.push(cyl(-2.2,-5.0,-0.18,s*5.45,0.08,'#e8e8e8',8)); P.push(cyl(-2.0,-2.2,-0.18,s*5.45,0.05,RF.dk,8));
    // deux tuyères rapprochées avec volets, sortie (post-combustion ou non)
    P.push(cyl(-7.15,-7.75,0.02,s*0.4,0.38,RF.metal,12)); P.push(cyl(-7.74,-7.78,0.02,s*0.4,0.3,afterburner?'#ff9a3a':RF.dk,12));
    if(afterburner) P.push(cyl(-7.78,-8.6,0.02,s*0.4,0.22,'#ffd27a',10));
    // cocarde sur l'entrée d'air
    const pts=[]; for(let k=0;k<16;k++){ const a=k/16*Math.PI*2; pts.push([Math.cos(a),Math.sin(a)]); }
    [[0.3,'#2f5fd0'],[0.2,'#ffffff'],[0.1,'#d8312f']].forEach(([rr,c],i)=>{ const m=finSlab(pts.map(([x,y])=>[0.9+x*rr,-0.05+y*rr]),0.01,c); m.verts.forEach(v=>v[2]+=s*(1.33+i*0.006)); P.push(m); }); });
  // dérive haute en flèche avec arête dorsale, carénage de bout de dérive
  P.push(finSlab([[-2.9,0.6],[-3.4,0.95],[-5.75,3.55],[-6.75,3.55],[-7.0,0.6]],0.16,RF.g));
  P.push(finSlab([[-5.7,3.55],[-6.9,3.55],[-6.95,3.68],[-5.9,3.68]],0.2,RF.metal));
  // réservoir ventral et crosse d'appontage
  P.push(cyl(1.4,-1.6,-0.68,0,0.3,RF.g2,10)); P.push(cyl(1.6,1.4,-0.68,0,0.18,RF.g2,10));
  P.push(T.box([-6.6,-0.5,-0.04],[-4.6,-0.42,0.04],RF.dk));
  // silhouette plus trapue : fuselage raccourci, plus épais et un peu plus large
  const m=T.merge(...P); m.verts=m.verts.map(([x,y,z])=>[x*0.88, y*1.15, z*(Math.abs(z)<1.5?1.12:1.0)]); return m; }

// Charles de Gaulle (R91) : 261 m, pont d'envol oblique côté bâbord, îlot côté tribord au milieu, étrave évasée,
// coque grise, pont gris foncé avec marquages blancs et jaunes, mât et radars, avions parqués.
const CG={hull:'#8f969b', hull2:'#7a8186', deck:'#484c50', island:'#a3a9ae', line:'#e8e8e8', yel:'#e8c020', dk:'#2b2f33'};
function cdgMesh(){ const P=[];
  P.push(T.box([-128,-8,-15.5],[105,10,15.5],CG.hull)); P.push(T.box([-128,-8,-15.6],[105,-6.5,15.6],'#5a2a24'));     // coque, antifouling
  P.push(slab([[105,10,-15.5],[132,10,-2.5],[132,10,2.5],[105,10,15.5]],18,CG.hull));                                 // étrave
  P.push(slab([[133,16,-7],[133,16,8],[60,16,21],[-132,16,21],[-132,16,-14],[-40,16,-33],[25,16,-31],[80,16,-15]],6,CG.hull2)); // pont d'envol et ses débords
  P.push(slab([[133,16.02,-7],[133,16.02,8],[60,16.02,21],[-132,16.02,21],[-132,16.02,-14],[-40,16.02,-33],[25,16.02,-31],[80,16.02,-15]],0.01,CG.deck));
  // marquages : axe de la piste oblique, catapultes avant (jaune), bordures
  for(let k=0;k<30;k++){ const t=k/30, x=-125+t*190, z=-9-t*14; P.push(T.box([x,16.03,z-0.25],[x+4,16.05,z+0.25],CG.line)); }
  [-2,4].forEach(z=>P.push(T.box([30,16.03,z-0.2],[130,16.05,z+0.2],CG.yel)));
  P.push(T.box([-131,16.03,-14],[-125,16.05,21],CG.line));
  // îlot côté tribord, mâts et radars
  P.push(T.box([0,16,13],[38,25,21],CG.island)); P.push(T.box([6,25,14],[32,31,20.5],CG.island)); P.push(T.box([10,31,15],[26,35,20],CG.island));
  for(let k=0;k<6;k++) P.push(T.box([2+k*6,22,12.95],[5+k*6,23.4,13.05],CG.dk));
  P.push(T.box([17,35,17],[18.5,52,18.5],CG.dk)); P.push(T.box([13,46,16],[22,47,19.5],CG.dk)); P.push(cyl(16,20,40,17.7,1.6,'#e8e8e8',10));
  P.push(T.box([28,35,16],[30,42,19],CG.dk));
  // avions parqués à l'arrière tribord
  const rm=rafaleMesh(false);
  [[-60,16],[-75,16],[-90,16],[-105,16],[-60,4],[-80,4]].forEach(([x,z],i)=>P.push(T.transform(rm,{ry:Math.PI*0.75,t:[x,16.6,z]})));
  return T.merge(...P); }
