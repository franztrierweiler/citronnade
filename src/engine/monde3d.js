// Monde 3D de la digue de Villers-sur-Mer, partagé par digue3d.html et galerie3d.html.
const RW=960, RH=540; CAM.W=RW; CAM.H=RH;
const T=CAM.P3, R=rng(11);
const quad=(a,b,c,d,col)=>({verts:[a,b,c,d],faces:[{i:[0,1,2,3],c:col}]});
const boxM=(a,b,c)=>T.box(a,b,c);
function extrudeX(prof,x0,x1,c){ const n=prof.length, verts=[]; prof.forEach(([z,y])=>verts.push([x0,y,z])); prof.forEach(([z,y])=>verts.push([x1,y,z]));
  const faces=[{i:prof.map((_,k)=>k),c},{i:prof.map((_,k)=>n+k).reverse(),c}]; for(let k=0;k<n;k++){ const k2=(k+1)%n; faces.push({i:[k,k2,n+k2,n+k],c}); } return {verts,faces}; }

// ---------------- décor ----------------
const M=[];
// promenade en enrobé rouge (z de -2 à 10), légères variations de teinte
// Repère : x croît vers l'est ; le stand de Camille (x ≈ -2) est côté casino, à environ 1 km à l'est des Vaches Noires (x ≈ -1000).
M.push(gridM(steps(-1000,-160,20),steps(-2,10,6),0,()=>'#9c4f46'));
M.push(gridM(steps(-160,40,2),steps(-2,10,2),0,()=>['#9c4f46','#984b43','#a05349'][Math.floor(R()*3)]));
// rue et trottoir côté ville
M.push(gridM(steps(-1000,60,10),[-14,-8,-2.4],0,(i,j)=>(i+j)%2?'#7b7f86':'#777b82'));
// bordure de la promenade côté ville
M.push(boxM([-1000,0,-2.4],[40,0.15,-2],'#c9c3b3'));
// muret blanc arrondi et mur de la digue jusqu'à la plage
// escaliers vers la plage tous les 30 m, avec garde-corps ; le muret s'interrompt à chaque escalier
const STAIRS=[-135,-105,-75,-45,-15,15], SW=1.2;
{ let a=-1000; const PAR=[[10,0],[10,0.15],[10.55,0.15],[10.55,-2.5],[10,-2.5]];
  const seg=(x0,x1)=>{ for(let x=x0;x<x1;){ const st=x<-200?6:2, x2=Math.min(x+st,x1); const xx=x; x=x2; { const x=xx; // tronçons courts : tri du peintre correct
    M.push(extrudeX(PAR,x,x2,'#c9c1b1'));
    M.push(boxM([x,0.15,10.15],[x+0.24,1.05,10.39],'#f6f6f2')); M.push(boxM([x+0.02,1.05,10.17],[x+0.22,1.09,10.37],'#ffffff'));
    [0.55,0.95].forEach(y=>M.push(boxM([x+0.24,y,10.24],[x2,y+0.06,10.3],'#f6f6f2'))); } } };
  for(const xs of STAIRS){ seg(a,xs-SW-0.2); a=xs+SW+0.2; } seg(a,40);
  for(const xs of STAIRS){
    for(let i=0;i<12;i++) M.push(boxM([xs-SW,-2.5,10+i*0.32],[xs+SW,-0.2*(i+1),10+(i+1)*0.32],i%2?'#dedbd2':'#e6e3da'));
    [xs-SW-0.2, xs+SW].forEach(x=>{
      M.push(extrudeX([[10,0.15],[10,-2.5],[13.84,-2.5],[13.84,-2.3]],x,x+0.2,'#c9c1b1'));
      const rx=x+0.07; M.push(extrudeX([[10,1.05],[10,0.98],[13.84,-1.42],[13.84,-1.35]],rx,rx+0.06,'#f6f6f2'));
      [[10.15,0.1],[12,-1.15],[13.7,-2.3]].forEach(([z,y])=>M.push(boxM([rx,y,z-0.03],[rx+0.06,y+0.95,z+0.03],'#f6f6f2'))); }); } }
// plage, sable mouillé, écume, mer (découpées en dalles : une face dont un sommet est derrière la caméra n'est pas dessinée)
function gridM(xs,zs,y,col){ const parts=[]; for(let i=0;i<xs.length-1;i++) for(let j=0;j<zs.length-1;j++) parts.push(quad([xs[i],y,zs[j]],[xs[i+1],y,zs[j]],[xs[i+1],y,zs[j+1]],[xs[i],y,zs[j+1]],typeof col==='function'?col(i,j):col)); return T.merge(...parts); }
function steps(a,b,s){ const r=[]; for(let v=a;v<b;v+=s) r.push(v); r.push(b); return r; }
M.push(gridM(steps(-1600,300,10),steps(10.55,62,6),-2.5,(i,j)=>(i+j)%2?'#dcc79c':'#d8c398'));
M.push(gridM(steps(-1600,300,10),[62,67,72],-2.5,'#b9a57c'));
M.push(gridM(steps(-1600,300,10),[71.5,73],-2.52,'#f4f8fa'));
M.push(gridM(steps(-1600,600,15),[73,85,100,120,145,175,210,250,300,360,430],-2.55,(i,j)=>(i+j)%2?'#3a80b8':'#3c84bc'));
M.push(gridM(steps(-3000,3000,100),[430,700,1200,2000,4000],-2.55,(i,j)=>(i+j)%2?'#3a80b8':'#3c84bc'));
// cabines blanches, dos à la digue
// Cabines de plage en bois blanc, dos à la digue, porte côté mer (d'après les photos).
// Détaillées près du stand : bardage vertical, débord de toit, faîtage, ouïe dans le pignon, porte à deux battants
// avec encadrement, poignées et numéro, socle. Plus simples au loin.
function cabin3d(x,n,detail){ const z0=10.75, z1=12.95, y0=-2.5, yw=0.25, yr=1.1, w=1.6, W1='#f4f2ec', W2='#e3e0d8', RF='#f8f7f2';
  M.push(boxM([x,y0,z0],[x+w,yw,z1],W1));
  M.push(T.prism([[x-0.12,yw],[x+w/2,yr],[x+w+0.12,yw]],z0-0.18,z1+0.22,RF));
  if(!detail) return;
  M.push(boxM([x-0.05,y0,z0-0.05],[x+w+0.05,y0+0.25,z1+0.05],'#cfcac0'));
  M.push(boxM([x+w/2-0.04,yr-0.03,z0-0.2],[x+w/2+0.04,yr+0.05,z1+0.24],'#d9d6ce'));
  for(let k=1;k<6;k++){ const bx=x+k*w/6-0.012; M.push(boxM([bx,y0+0.3,z0-0.012],[bx+0.025,yw,z0],W2)); }
  [x,x+w-0.06].forEach(cx=>{ M.push(boxM([cx,y0+0.25,z0-0.02],[cx+0.06,yw,z0+0.02],W2)); M.push(boxM([cx,y0+0.25,z1-0.02],[cx+0.06,yw,z1+0.02],W2)); });
  M.push(T.prism([[x+w/2-0.18,yw+0.18],[x+w/2,yw+0.42],[x+w/2+0.18,yw+0.18]],z1+0.005,z1+0.03,'#9a978f'));
  M.push(boxM([x+0.15,y0+0.3,z1],[x+w-0.15,y0+2.45,z1+0.03],W2));
  M.push(boxM([x+0.22,y0+0.35,z1+0.02],[x+w/2-0.02,y0+2.38,z1+0.05],W1)); M.push(boxM([x+w/2+0.02,y0+0.35,z1+0.02],[x+w-0.22,y0+2.38,z1+0.05],W1));
  for(let k=0;k<3;k++){ const bx=x+0.38+k*0.18; M.push(boxM([bx,y0+0.45,z1+0.05],[bx+0.02,y0+2.3,z1+0.06],W2)); M.push(boxM([bx+0.66,y0+0.45,z1+0.05],[bx+0.68,y0+2.3,z1+0.06],W2)); }
  M.push(boxM([x+w/2-0.12,y0+1.2,z1+0.05],[x+w/2-0.06,y0+1.35,z1+0.08],'#8a8a8a')); M.push(boxM([x+w/2+0.06,y0+1.2,z1+0.05],[x+w/2+0.12,y0+1.35,z1+0.08],'#8a8a8a'));
  M.push(boxM([x+w/2-0.14,y0+2.5,z1+0.03],[x+w/2+0.14,y0+2.68,z1+0.05],'#1f5ab0')); }
for(let x=-980,n=1;x<36;x+=1.9,n++){ if(STAIRS.some(xs=>Math.abs(x+0.8-xs)<2.2)) continue; cabin3d(x,n,x>-220); }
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
// poubelles vertes le long du muret, entre les bancs (sauf devant les escaliers)
for(let x=-145;x<36;x+=10){ if(STAIRS.some(xs=>Math.abs(x-xs)<2.5)) continue;
  M.push(boxM([x-0.25,0.05,8.75],[x+0.25,0.85,9.2],'#2e5e3e')); M.push(boxM([x-0.29,0.85,8.71],[x+0.29,0.93,9.24],'#24492f'));
  M.push(boxM([x-0.05,0,8.92],[x+0.05,0.05,9.02],'#555')); M.push(boxM([x-0.12,0.5,8.74],[x+0.12,0.6,8.75],'#e8e8e8')); }
// colline boisée derrière la ville, et villas Belle Époque (brique, ardoise, balcons blancs)
M.push(extrudeX([[-14,0],[-14,4],[-40,26],[-90,34],[-90,0]],-400,60,'#5f8a4a'));
for(let i=0;i<60;i++){ const x=-380+R()*430, z=-18-R()*60, y=4+(-(z+14))*0.85; M.push(boxM([x,y-1,z],[x+3+R()*3,y+2+R()*3,z-3],R()<0.5?'#4f7a3a':'#456c34')); }
// Villas de Villers-sur-Mer : style balnéaire anglo-normand et Belle Époque —
// colombages dans les pignons, brique et pierre en bandes, toits d'ardoise raides, lucarnes, tourelles, balcons blancs.
function hillY(z){ return z>=-14?0:Math.min(26,4+(-14-z)*22/26); }
function pyramid(x0,z0,x1,z1,yb,yt,c){ const cx=(x0+x1)/2, cz=(z0+z1)/2;
  return {verts:[[x0,yb,z0],[x1,yb,z0],[x1,yb,z1],[x0,yb,z1],[cx,yt,cz]],faces:[{i:[0,1,4],c},{i:[1,2,4],c},{i:[2,3,4],c},{i:[3,0,4],c}]}; }
const V={brick:'#a8583a',brick2:'#b8643f',stone:'#e8dcc4',render:'#f2ece0',tim:'#5a3a22',slate:'#3e4450',win:'#2f4a62'};
function finial(x,y,z){ M.push(boxM([x-0.05,y,z-0.05],[x+0.05,y+1.0,z+0.05],'#3a3f45')); M.push(pyramid(x-0.12,z-0.12,x+0.12,z+0.12,y+1.0,y+1.35,'#3a3f45')); }
// Pignon : toit d'ardoise à deux pans débordants, remplissage, colombage (poinçon, entrait, aisseliers),
// petite fenêtre de comble, rive en bois blanc découpée (lambrequin à dents), épi de faîtage.
function gable(x,w,yb,zf,zb,r,fill){ M.push(T.prism([[x-0.5,yb-0.15],[x+w/2,yb+r],[x+w+0.5,yb-0.15]],zb-0.4,zf+0.7,V.slate));
  M.push(T.prism([[x+0.1,yb],[x+w/2,yb+r-0.4],[x+w-0.1,yb]],zf+0.55,zf+0.62,fill));
  M.push(boxM([x+w/2-0.1,yb,zf+0.6],[x+w/2+0.1,yb+r-0.5,zf+0.66],V.tim)); M.push(boxM([x+0.3,yb+0.1,zf+0.6],[x+w-0.3,yb+0.3,zf+0.66],V.tim));
  M.push(T.prism([[x+w/2-0.12,yb+0.3],[x+w/2+0.12,yb+0.3],[x+w-0.6,yb+r*0.45],[x+w-0.85,yb+r*0.45]],zf+0.6,zf+0.66,V.tim));
  M.push(T.prism([[x+w/2-0.12,yb+0.3],[x+w/2+0.12,yb+0.3],[x+0.85,yb+r*0.45],[x+0.6,yb+r*0.45]],zf+0.6,zf+0.66,V.tim));
  M.push(boxM([x+w/2-0.45,yb+r*0.35,zf+0.6],[x+w/2+0.45,yb+r*0.35+0.9,zf+0.68],'#ffffff')); M.push(boxM([x+w/2-0.32,yb+r*0.35+0.12,zf+0.66],[x+w/2+0.32,yb+r*0.35+0.78,zf+0.7],V.win));
  M.push(T.prism([[x-0.6,yb-0.2],[x+w/2,yb+r+0.15],[x+w+0.6,yb-0.2],[x+w+0.25,yb-0.2],[x+w/2,yb+r-0.25],[x-0.25,yb-0.2]],zf+0.7,zf+0.78,'#ffffff'));
  const n=Math.floor(w/0.6); for(let k=1;k<n;k++){ const fx=k/n, px=x-0.4+fx*(w+0.8), py=yb-0.2+(fx<0.5?fx:1-fx)*2*(r+0.3); M.push(T.prism([[px-0.12,py-0.25],[px+0.12,py-0.25],[px,py-0.5]],zf+0.7,zf+0.76,'#ffffff')); }
  finial(x+w/2,yb+r,zf+0.6); }
// Fenêtre : encadrement blanc, croisillons, linteau, appui.
function windowF(x,y,zf,w,h,lintel){ M.push(boxM([x,y,zf],[x+w,y+h,zf+0.08],'#ffffff')); M.push(boxM([x+0.1,y+0.1,zf+0.05],[x+w-0.1,y+h-0.1,zf+0.1],V.win));
  M.push(boxM([x+w/2-0.04,y+0.1,zf+0.09],[x+w/2+0.04,y+h-0.1,zf+0.12],'#ffffff')); M.push(boxM([x+0.1,y+h*0.62,zf+0.09],[x+w-0.1,y+h*0.62+0.07,zf+0.12],'#ffffff'));
  M.push(boxM([x-0.15,y+h,zf],[x+w+0.15,y+h+0.25,zf+0.12],lintel)); M.push(boxM([x-0.1,y-0.12,zf],[x+w+0.1,y,zf+0.15],'#e8e2d6')); }
function villa(x,zf,type,w,h){ const zb=zf-9, y0=hillY(zf)-(zf<-14?2:0);
  const walls=[[V.brick,V.stone],[V.brick2,V.stone],[V.stone,V.brick],[V.render,V.brick]][type===1?1:type===2?2:(Math.floor(-x)%2?0:3)];
  M.push(boxM([x-0.1,y0,zb],[x+w+0.1,y0+0.9,zf+0.1],'#a9a294'));
  if(type===0){ M.push(boxM([x,y0+0.9,zb],[x+w,y0+3.5,zf],walls[0])); M.push(boxM([x,y0+3.5,zb],[x+w,y0+h,zf],V.render));
    for(let k=0;k<=4;k++) M.push(boxM([x+k*w/4-0.12,y0+3.5,zf],[x+k*w/4+0.12,y0+h,zf+0.06],V.tim));
    M.push(boxM([x,y0+3.4,zf],[x+w,y0+3.65,zf+0.06],V.tim)); M.push(boxM([x,y0+h*0.68,zf],[x+w,y0+h*0.68+0.2,zf+0.06],V.tim));
    for(let k=0;k<4;k++){ const a=x+k*w/4, b=a+w/4, ya=y0+h*0.68+0.2, yb=y0+h; M.push(T.prism([[a+0.15,ya],[a+0.35,ya],[b-0.15,yb],[b-0.35,yb]],zf,zf+0.05,V.tim)); }
    gable(x,w,y0+h,zf,zb,w*0.45,V.render);
  } else if(type===1){ M.push(boxM([x,y0+0.9,zb],[x+w,y0+h,zf],walls[0]));
    for(let y=y0+1.2;y<y0+h;y+=2.2) M.push(boxM([x,y,zf],[x+w,y+0.25,zf+0.05],V.stone));
    [x,x+w-0.6].forEach(cx=>{ for(let y=y0+0.9;y<y0+h;y+=0.8) M.push(boxM([cx-(Math.round(y*1.25)%2?0.1:0),y,zf],[cx+0.6,y+0.45,zf+0.08],V.stone)); });
    M.push(extrudeX([[zf+0.3,y0+h],[zf-1.2,y0+h+3.4],[zb+1.2,y0+h+3.4],[zb-0.3,y0+h]],x-0.2,x+w+0.2,V.slate));
    M.push(boxM([x-0.3,y0+h-0.1,zf],[x+w+0.3,y0+h+0.15,zf+0.4],'#ffffff'));
    for(let k=0;k<3;k++){ const dx=x+1.2+k*(w-2.4)/2-0.6;
      M.push(boxM([dx,y0+h+0.6,zf-1.0],[dx+1.2,y0+h+2.2,zf-0.4],'#ffffff')); M.push(boxM([dx+0.2,y0+h+0.8,zf-0.42],[dx+1.0,y0+h+1.9,zf-0.36],V.win));
      M.push(T.prism([[dx-0.15,y0+h+2.2],[dx+0.6,y0+h+2.95],[dx+1.35,y0+h+2.2]],zf-1.7,zf-0.3,V.slate)); finial(dx+0.6,y0+h+2.95,zf-0.4); }
    for(let k=0;k<12;k++) M.push(boxM([x+0.2+k*(w-0.4)/12,y0+h+3.4,zb+1.5],[x+0.3+k*(w-0.4)/12,y0+h+3.75,zb+1.6],'#3a3f45'));
  } else { M.push(boxM([x,y0+0.9,zb],[x+w,y0+h,zf],walls[0]));
    for(let y=y0+1.2;y<y0+h;y+=1.2) M.push(boxM([x,y,zf],[x+w,y+0.45,zf+0.04],walls[1]));
    gable(x+3,w-3,y0+h,zf,zb,(w-3)*0.5,V.render);
    const tx=x-0.6, tw=3.6; M.push(boxM([tx,y0,zf-3.4],[tx+tw,y0+h+2.5,zf+0.6],V.brick));
    for(let y=y0+1;y<y0+h+2.5;y+=1.6) M.push(boxM([tx-0.02,y,zf-3.4],[tx+tw+0.02,y+0.25,zf+0.64],V.stone));
    M.push(boxM([tx-0.25,y0+h+2.4,zf-3.65],[tx+tw+0.25,y0+h+2.7,zf+0.85],'#ffffff'));
    M.push(pyramid(tx-0.25,zf-3.65,tx+tw+0.25,zf+0.85,y0+h+2.7,y0+h+7.8,V.slate)); finial(tx+tw/2,y0+h+7.8,zf-1.4);
    windowF(tx+1.1,y0+h-0.8,zf+0.6,1.4,1.9,V.stone); windowF(tx+1.1,y0+h-4,zf+0.6,1.4,1.9,V.stone); }
  // bow-window sur deux niveaux, avec petit toit, et balcon blanc à balustres au-dessus
  const bx=type===2?x+4:x+w*0.25, bw=type===2?w-5:w*0.5;
  M.push(boxM([bx,y0+0.9,zf],[bx+bw,y0+5.6,zf+1.1],type===0?V.render:walls[0]));
  for(let k=0;k<3;k++){ windowF(bx+0.35+k*(bw-0.7)/3,y0+1.5,zf+1.1,(bw-0.7)/3-0.25,2.0,'#e8e2d6'); windowF(bx+0.35+k*(bw-0.7)/3,y0+4.0,zf+1.1,(bw-0.7)/3-0.25,1.4,'#e8e2d6'); }
  M.push(extrudeX([[zf+1.3,y0+5.6],[zf,y0+6.4],[zf,y0+5.6]],bx-0.15,bx+bw+0.15,V.slate));
  M.push(boxM([bx-0.2,y0+6.4,zf],[bx+bw+0.2,y0+6.55,zf+1.0],'#ffffff'));
  for(let k=0;k<=Math.floor(bw/0.3);k++) M.push(boxM([bx-0.1+k*0.3,y0+6.55,zf+0.9],[bx-0.03+k*0.3,y0+7.4,zf+0.97],'#f4f4f4'));
  M.push(boxM([bx-0.2,y0+7.4,zf+0.88],[bx+bw+0.2,y0+7.5,zf+1.0],'#ffffff'));
  // fenêtres des étages de part et d'autre du bow-window
  const levels=Math.floor((h-1)/3);
  for(let lv=0;lv<levels;lv++){ const y=y0+1.4+lv*3, x0=type===2?x+3.2:x, ww=type===2?w-3.2:w;
    [x0+0.6, x0+ww-1.7].forEach(wx=>{ if(wx+1.1<bx-0.2||wx>bx+bw+0.2) windowF(wx,y,zf,1.1,1.8,type===0&&lv>0?V.tim:V.stone); }); }
  // cheminées à mitrons
  [[x+w-2,zb+2],[x+1.2,zb+3]].forEach(([cx,cz],i)=>{ if(i&&type===2) return; M.push(boxM([cx,y0+h+1,cz],[cx+0.9,y0+h+5.8,cz+1.0],V.brick)); M.push(boxM([cx-0.1,y0+h+5.8,cz-0.1],[cx+1.0,y0+h+6.1,cz+1.1],V.stone));
    M.push(boxM([cx+0.2,y0+h+6.1,cz+0.3],[cx+0.4,y0+h+6.6,cz+0.5],'#b0603a')); M.push(boxM([cx+0.5,y0+h+6.1,cz+0.3],[cx+0.7,y0+h+6.5,cz+0.5],'#b0603a')); });
  // jardinet sur rue : muret, grille blanche, haies
  if(zf>-16){ M.push(boxM([x-0.5,0,zf+1.3],[x+w+0.5,0.5,zf+1.6],'#c9c1b1'));
    for(let k=0;k<=Math.floor((w+1)/0.35);k++) M.push(boxM([x-0.45+k*0.35,0.5,zf+1.42],[x-0.39+k*0.35,1.1,zf+1.48],'#ffffff'));
    M.push(boxM([x-0.5,1.05,zf+1.38],[x+w+0.5,1.12,zf+1.52],'#ffffff'));
    M.push(boxM([x-0.3,0,zf+0.4],[x+w*0.22,1.2,zf+1.2],'#4f7a3a')); M.push(boxM([x+w*0.78,0,zf+0.4],[x+w+0.3,1.2,zf+1.2],'#456c34')); } }
// villas simplifiées plus loin vers l'ouest (vues de loin)
for(let x=-990,i=0;x<-160;x+=14,i++){ const h=9+(i%4), y0=0, zf=-15-(i%3)*2, wall=[V.brick,V.stone,V.render][i%3];
  M.push(boxM([x,y0,zf-9],[x+11,y0+h,zf],wall)); M.push(T.prism([[x-0.4,h],[x+5.5,h+5],[x+11.4,h]],zf-9.4,zf+0.4,V.slate));
  M.push(boxM([x+1,h*0.45,zf],[x+10,h*0.45+0.3,zf+0.6],'#ffffff')); }
// le casino, près du stand de Camille
M.push(boxM([8,0,-13],[40,6,-3.5],'#f2f0ea')); M.push(boxM([8,6,-13],[40,6.6,-3.5],'#d8d4ca'));
for(let k=0;k<7;k++) M.push(boxM([10+k*4.3,1,-3.5],[13+k*4.3,5,-3.44],'#4a6a88'));
M.push(boxM([18,6.6,-4.2],[30,8.2,-3.9],'#1f3b5a'));
// première rangée le long de la rue, seconde rangée sur la colline
for(let x=-152,i=0;x<-28;x+=13,i++) villa(x,-15,i%3,10.5+(i%2),9+((i*5)%4));
for(let x=-146,i=0;x<-20;x+=15,i++) villa(x,-27,(i+1)%3,11,10+((i*3)%3));
// falaises des Vaches Noires : à ~1 km à l'ouest du stand, sur 6 km vers Houlgate ; argiles sombres, chaos de blocs, sommet boisé
for(let x0=-1060,k=0,sw=60;x0>-7000;x0-=sw,k++){ sw=x0>-2500?60:300; const hh=60+((Math.floor(-x0/300)*37)%45)+((k*13)%7), r2=rng(100+k);
  M.push(extrudeX([[45,-2.5],[38,hh*0.25],[25,hh*0.55],[5,hh*0.8],[-40,hh],[-300,hh+10],[-300,-2.5]],x0-sw,x0,k%2?'#3f3b37':'#47423c'));
  M.push(extrudeX([[-40,hh],[-300,hh+10],[-300,hh+13],[-40,hh+3]],x0-sw,x0,'#4f7a3a'));
  for(let b=0;b<Math.ceil(sw/50);b++){ const bx=x0-r2()*(sw-10), bz=40+r2()*12, s=2+r2()*4; M.push(boxM([bx,-2.5,bz],[bx+s,-2.5+s*0.7,bz+s],'#2f2c29')); } }
// la digue s'arrête au pied des falaises
M.push(boxM([-1060,-2.5,-14],[-1000,3,10.6],'#c9c1b1'));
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
const SIGN={pos:[-8.6,0,3.0],h:1.5,px:56,draw:g=>{ const s='VILLERS-SUR-MER', w=textW(s)+12;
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
  T.render(g,meshes,T.camera(cam.pos,cam.target,cam.fov||60),{fog:o.fog||'#cfe5f2',fogFar:o.fogFar||900,ambient:0.68,light:[-0.3,0.9,-0.4],sprites}); }

// bandeau d'état à l'échelle de l'image 3D
function hud3(g,s){ g.save(); g.scale(RW/320,RW/320); hud(g,s); g.restore(); }

// Bulle de dialogue lisible : police vectorielle lissée, trait fin, fond blanc arrondi, pointe vers le personnage.
// Au-delà d'environ 26 caractères, le texte passe sur deux lignes (coupure à l'espace la plus proche du milieu ;
// jamais avant ! ? : ; », ni après « : même règle que bubbleLines, src/render/scene.js, et breakAt, src/lecture.js).
// (x, y) = pointe de la bulle ; size = hauteur du texte dans le repère courant ; maxW = largeur du repère pour rester dans l'image.
function splitBubble(s){ if(s.length<=26) return [s]; const mid=s.length/2; let best=-1;
  for(let i=1;i<s.length-1;i++) if(s[i]===' '&&!'!?:;»'.includes(s[i+1])&&s[i-1]!=='«'&&s[i-1]!==' '&&(best<0||Math.abs(i-mid)<Math.abs(best-mid))) best=i;
  return best<0?[s]:[s.slice(0,best),s.slice(best+1)]; }
function bubbleHD(g,x,y,s,size,maxW){ size=size||20; maxW=maxW===undefined?RW:maxW; g.save();
  g.font='500 '+size+'px "Segoe UI", "Trebuchet MS", Arial, sans-serif'; const lines=splitBubble(s), lh=size*1.25;
  const w=Math.max(...lines.map(l=>g.measureText(l).width))+size*1.2, h=lines.length*lh+size*0.55;
  const bx=maxW?Math.max(size*0.2,Math.min(maxW-w-size*0.2,x-w/2)):x-w/2, by=y-h-size*0.6;
  g.fillStyle='#ffffff'; g.strokeStyle='#3a3a3a'; g.lineWidth=size*0.08; g.lineJoin='round';
  g.beginPath(); g.roundRect(bx,by,w,h,size*0.5); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x-size*0.35,by+h); g.lineTo(x,by+h+size*0.6); g.lineTo(x+size*0.35,by+h); g.fill(); g.stroke();
  g.fillRect(x-size*0.3,by+h-size*0.2,size*0.6,size*0.3);
  g.fillStyle='#222222'; g.textAlign='center'; g.textBaseline='middle';
  lines.forEach((l,i)=>g.fillText(l,bx+w/2,by+size*0.28+lh*(i+0.5))); g.restore(); }
