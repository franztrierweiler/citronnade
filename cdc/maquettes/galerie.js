// Galerie des 100 animations de passants (voir ../animations-passants.md).
// Dépend de moteur.js (primitives, décor, stands, Camille, passants).
F['?'] = '110001010000010';

// ---------- stands manquants (niveaux 1 et 3), sol local à 58 ----------
function stand1(g){ P(g,2,38,88,3,WOOD); P(g,2,38,88,1,WOODL); P(g,2,40,88,1,WOODD); P(g,22,38,1,3,WOODD); P(g,68,38,1,3,WOODD);
  [4,24,66,86].forEach(x=>P(g,x,41,2,17,WOODD)); sacks(g,30,58); lemonPile(g,6,34); pitcher(g,26,38); pitcher(g,34,38); cupStack(g,46,38,6); cupStack(g,52,38,6); lemonPile(g,70,34); }
function stand3(g){ P(g,11,14,2,22,GOLD); P(g,75,14,2,22,GOLD); awning(g,6,8,76,6,'#2e9d5a','#ffffff',6,true,false);
  P(g,10,36,68,3,WOOD); P(g,10,36,68,1,WOODL); P(g,12,39,64,13,WOODD);
  P(g,2,38,8,1,'#c8c8d0'); P(g,2,38,1,4,'#c8c8d0'); P(g,78,38,8,1,'#c8c8d0'); P(g,85,38,1,4,'#c8c8d0');
  sign(g,27,41); wheel(g,18,54,4,false); wheel(g,70,54,4,false);
  lemonPile(g,14,32); pitcher(g,36,36); pitcher(g,43,36); cupStack(g,56,36,6); cupStack(g,62,36,6); }
const STANDS={0:[stand0,62,58],1:[stand1,92,58],2:[stand2,76,58],3:[stand3,90,58],4:[stand4,128,82],5:[stand5,146,90]};

// ---------- l'oncle Franz (sprite cam-anim, agrandi ×1,5) ----------
const FR_ROWS=['......eeeeee......','.....eeeeeeee.....','....eeeeeeeeee....','....eSSSSSSSSe....',
'...SgggSSSSgggS...','...SgEgggggEgS....','...SgggSSSSgggS...','....SSSSssSSSS....','....SSSMMMMSSS....',
'.....SSSSSSSS.....','.......wwww.......','...oommmwwmmmoo...','..oommmmmmmmmmoo..','..mmmmmmmmmmmmmm..',
'..mmmmmmmmmmmmmm..','..mmmmmmmmmmmmmm..','..mmmmmmmmmmmmmm..','..SS.mmmmmmmm.SS..','.....PPPPPPPP.....',
'.....PPPPPPPP.....','.....PPP..PPP.....','.....PPP..PPP.....','.....PPP..PPP.....','.....PPP..PPP.....',
'.....PPP..PPP.....','.....PPP..PPP.....','....GGGG..GGGG....'];
const FR_PAL={e:'#8b6a45',S:'#f2c7a5',g:'#111111',E:'#2a1a10',s:'#d9a283',M:'#b0554a',w:'#b8c8e0',o:'#d4af37',m:'#2b3046',P:'#1e1e1e',G:'#151515'};
function franz(g,cx,by){ g.save(); g.translate(cx,by); g.scale(1.5,1.5);
  FR_ROWS.forEach((row,j)=>[...row].forEach((ch,i)=>{ if(ch!=='.') P(g,i-9,j-FR_ROWS.length,1,1,FR_PAL[ch]); })); g.restore(); }

// ---------- accessoires ----------
function bubble(g,x,y,s){ s=norm(s); const w=textW(s)+6,h=9; const bx=Math.max(1,Math.min(W-w-1,Math.round(x-w/2))), by=y-h-3;
  P(g,bx-0.5,by-0.5,w+1,h+1,'#2b2b2b'); P(g,bx,by,w,h,'#ffffff'); P(g,x-1.5,by+h,3,1,'#ffffff'); P(g,x-0.5,by+h+1,1,1.5,'#ffffff');
  text(g,s,bx+3,by+2,'#1a1a1a'); }
function Q(g,r,x,by,ex){ const o=rndPerson(r,ex||{}); person(g,x,by,o); const tH=Math.round(o.h*0.3);
  return {x,by,h:o.h,top:by-o.h,hx:x+10,hy:by-o.h+8+tH-2,o}; }
const say=(g,p,s)=>bubble(g,p.x+5,p.top-2,s);
const sayCam=(g,I,s)=>bubble(g,I.cam,I.gy-33,s);
function armUp(g,p){ P(g,p.x+9,p.top+2,1,7,p.o.skin); }
function dog(g,x,by,c,s){ c=c||'#a0703a'; s=s||1;
  P(g,x,by-6*s,10*s,4*s,c); P(g,x+8*s,by-9*s,4*s,4*s,c); P(g,x+8*s,by-10*s,1.5*s,2.5*s,'#5e3a1e'); P(g,x+12*s,by-7.5*s,1.5*s,1.5*s,c);
  P(g,x+13*s,by-7.5*s,0.8,0.8,'#1a1a1a'); P(g,x+10*s,by-8*s,0.7,0.7,'#1a1a1a');
  [1,3.5,6.5,8.5].forEach(k=>P(g,x+k*s,by-2*s,1.5*s,2*s,c)); thin(g,x,by-5.5*s,x-2.5*s,by-9*s,c); return [x+9*s,by-6*s]; }
const leash=(g,p,n)=>thin(g,p.hx,p.hy,n[0],n[1],'#d8312f');
function cat(g,x,by){ P(g,x,by-3,8,3,'#e08a3a'); P(g,x+6,by-5,3,3,'#e08a3a'); P(g,x+6,by-6,1,1,'#e08a3a'); P(g,x+8,by-6,1,1,'#e08a3a'); P(g,x-3,by-1,4,1,'#e08a3a'); for(let i=0;i<8;i+=2) P(g,x+i,by-3,1,3,'#c06a20'); }
function zzz(g,x,y){ text(g,'Z',x,y,'#ffffff'); text(g,'Z',x+4,y-6,'#ffffff'); }
function gull(g,x,y,fly){ if(fly){ thin(g,x-5,y-2,x,y,'#ffffff'); thin(g,x,y,x+5,y-2,'#ffffff'); P(g,x-5,y-2.5,1,1,'#555'); P(g,x+4.5,y-2.5,1,1,'#555'); P(g,x-1,y-0.5,2.5,1.5,'#ffffff'); }
  else { P(g,x,y-4,6,3,'#ffffff'); P(g,x+1,y-4,4,1.5,'#9aa3ad'); P(g,x+5,y-6,2,2,'#ffffff'); P(g,x+7,y-5.5,1.5,0.8,'#f2b21a'); P(g,x+2,y-1,0.5,1,'#f2b21a'); P(g,x+4,y-1,0.5,1,'#f2b21a'); P(g,x-1,y-3.5,1.5,1,'#555'); } }
function balloon(g,x,y,c){ disc(g,x,y,3,c); P(g,x-1.5,y-2,1,1,'#ffffff'); thin(g,x,y+3,x+1,y+14,'#888'); }
function ball(g,x,y){ disc(g,x,y,2.5,'#ffffff'); P(g,x-2,y-0.5,4.5,1,'#e23b2e'); P(g,x-0.5,y-2,1,4.5,'#3a7bd5'); }
function kite(g,x,y,c){ for(let i=0;i<5;i++){ P(g,x-i,y+i,2*i+1,1,c); P(g,x-4+i,y+5+i,9-2*i,1,c); } line(g,x,y,x,y+9,'#333');
  for(let i=0;i<14;i+=2) P(g,x+Math.round(Math.sin(i/3)*2),y+10+i,1,1,i%4?'#e23b2e':'#3a7bd5'); }
function stroller(g,x,by,c){ P(g,x,by-11,12,6,c||'#3a7bd5'); for(let i=0;i<5;i++) P(g,x+i*0.5,by-16+i,6-i*0.5,1,'#2b3046');
  disc(g,x+2,by-2,1.5,'#1c1c22'); disc(g,x+10,by-2,1.5,'#1c1c22'); thin(g,x+12,by-10,x+16,by-16,'#555'); }
function scooter(g,x,by,c){ P(g,x,by-2.5,9,1.2,c||'#e23b2e'); line(g,x+8,by-3,x+8,by-15,'#888'); P(g,x+6,by-15,5,1,'#333'); disc(g,x+1,by-1,1,'#1c1c22'); disc(g,x+8,by-1,1,'#1c1c22'); }
function bike(g,x,by,c){ ring(g,x+4,by-4,2.5,4,'#1c1c22'); ring(g,x+18,by-4,2.5,4,'#1c1c22');
  [[4,-4,10,-4],[10,-4,16,-11],[4,-4,8,-11],[8,-11,16,-11],[16,-11,18,-4]].forEach(([a,b,cc,d])=>line(g,x+a,by+b,x+cc,by+d,c));
  P(g,x+6,by-13,4,1,'#2b2b2b'); P(g,x+15,by-14,4,1,'#2b2b2b'); }
function phone(g,x,y){ P(g,x,y,2,3,'#1a1a1a'); P(g,x+0.5,y+0.5,1,2,'#7fd0ff'); }
function crab(g,x,y){ P(g,x,y,4,2,'#e23b2e'); P(g,x-1,y-1,1,1.5,'#e23b2e'); P(g,x+4,y-1,1,1.5,'#e23b2e'); P(g,x+0.5,y+2,0.5,1,'#a8231b'); P(g,x+3,y+2,0.5,1,'#a8231b'); }
function bucket(g,x,by,c){ P(g,x,by-5,5,5,c); P(g,x-0.5,by-5,6,1,'#ffffff'); thin(g,x,by-5,x+2.5,by-8,'#555'); thin(g,x+2.5,by-8,x+5,by-5,'#555'); }
function drops(g,r,x,y,n,c){ for(let i=0;i<n;i++) P(g,x+Math.floor(r()*14)-7,y+Math.floor(r()*12),0.8,1.5,c||'#7fd0ff'); }
function motion(g,x,y,n){ for(let i=0;i<n;i++) P(g,x-7-i*2,y+i*3,4,0.6,'rgba(255,255,255,0.9)'); }
function coins(g,x,y,n){ for(let i=0;i<n;i++) disc(g,x+i*2.5,y,1,GOLD); }
function jar(g,x,y){ P(g,x,y-7,6,7,'#dff1fb'); P(g,x,y-7,6,1,'#a8cfe6'); coins(g,x+1.5,y-2,2); }
function tpe(g,x,y){ P(g,x,y-6,4,6,'#2b2b2b'); P(g,x+0.5,y-5.5,3,2,'#7fd0ff'); P(g,x+0.5,y-3,3,2,'#888'); }
function flash(g,x,y){ P(g,x-3,y,7,0.7,'#ffffff'); P(g,x,y-3,0.7,7,'#ffffff'); P(g,x-2,y-2,0.7,0.7,'#ffffff'); P(g,x+2,y+2,0.7,0.7,'#ffffff'); }
function vanH(g,x,by){ const c='#9aa3aa'; P(g,x,by-24,40,18,c); for(let i=x+1;i<x+40;i+=2) P(g,i,by-24,0.7,18,'#7f878e');
  P(g,x+40,by-21,9,15,c); for(let i=0;i<4;i++) P(g,x+40+i*0.5,by-24+i,9-i,1,c); P(g,x+41,by-20,7,5,'#bfe0f5');
  P(g,x+44,by-12,5,4,'#7f878e'); for(let i=x+44.5;i<x+49;i+=1) P(g,i,by-12,0.4,4,'#555'); disc(g,x+47,by-14,1.3,'#fff6c8');
  P(g,x,by-6,49,2,'#5a6066'); [9,40].forEach(k=>{ disc(g,x+k,by-4,4,'#1c1c22'); disc(g,x+k,by-4,2,'#c8c8d0'); });
  P(g,x+2,by-23,36,12,'#2e9d5a'); g.save(); g.translate(x+4,by-22); g.scale(0.62,1); text(g,'PRIMEUR RANVEL',0,0,'#ffffff'); g.restore(); g.save(); g.translate(x+3,by-16); g.scale(0.55,0.55); text(g,'VILLERS-SUR-MER',0,0,'#ffe9a0'); g.restore(); }
function crates(g,x,by,n){ for(let i=0;i<n;i++){ const cx=x+i*11; P(g,cx,by-6,10,6,'#c79a52'); P(g,cx,by-6,10,1,'#8a6a2a'); lemon(g,cx+1,by-9); lemon(g,cx+5,by-9); } }
function drone(g,x,y,cup){ P(g,x-3,y-1,6,2,'#2b2b2b'); thin(g,x-3,y-1,x-7,y-3,'#555'); thin(g,x+3,y-1,x+7,y-3,'#555');
  g.globalAlpha=0.7; P(g,x-10,y-3.5,6,0.8,'#e0e0e0'); P(g,x+4,y-3.5,6,0.8,'#e0e0e0'); g.globalAlpha=1;
  P(g,x-1,y,0.8,0.8,'#ff4040'); P(g,x+0.5,y,0.8,0.8,'#40ff60');
  if(cup){ thin(g,x,y+1,x,y+7,'#888'); P(g,x-1.5,y+7,3,4,'#ffffff'); P(g,x-1.5,y+7,3,1,'#f7e36a'); } }
function pin(g,x,y){ disc(g,x,y-4,2.5,'#e23b2e'); P(g,x-0.5,y-2,1,2,'#e23b2e'); P(g,x-0.5,y-4.5,1,1,'#ffffff'); }
function fog(g){ g.globalAlpha=0.65; P(g,0,HZ-25,W,38,'#e6ecef'); g.globalAlpha=0.35; P(g,0,HZ+13,W,20,'#e6ecef'); g.globalAlpha=1; }
function rainbow(g,cx,cy,R){ const cs=['#e23b2e','#f08a24','#f2d21a','#2e9d5a','#3a7bd5','#7a4fb0']; g.globalAlpha=0.6;
  cs.forEach((c,k)=>{ for(let a=0;a<=Math.PI;a+=0.008) P(g,cx+Math.cos(a)*(R-k*1.5),cy-Math.sin(a)*(R-k*1.5)*0.55,1.5,1.5,c); }); g.globalAlpha=1; }
function confetti(g,r,x,y,w,h,n){ const cs=['#e23b2e','#f2d21a','#3a7bd5','#2e9d5a','#e87ab0','#ffffff']; for(let i=0;i<n;i++) P(g,x+r()*w,y+r()*h,1,1,pick(r,cs)); }
function soap(g,r,x,y,n){ for(let i=0;i<n;i++){ const bx=x+r()*34, by=y-r()*30, rr=1.5+r()*2; ring(g,bx,by,rr-0.6,rr,'rgba(200,230,255,0.95)'); P(g,bx-rr/2,by-rr/2,0.6,0.6,'#ffffff'); } }
function lightning(g,x,y){ [[x,y,x-3,y+8],[x-3,y+8,x+1,y+8],[x+1,y+8,x-4,y+18]].forEach(([a,b,c,d])=>line(g,a,b,c,d,'#fff6a0')); }
function darkCloud(g,x,y,s){ [[0,0,s],[s,-s*0.5,s*1.2],[2*s,0,s],[3*s,1,s*0.8]].forEach(([dx,dy,rr])=>disc(g,x+dx,y+dy,Math.round(rr),'#4a5260')); }
function fanIt(g,x,y){ for(let i=0;i<4;i++) P(g,x+i,y-i,1,i+1,'#e87ab0'); }
function easel(g,x,by){ line(g,x,by,x+6,by-24,WOODD); line(g,x+12,by,x+6,by-24,WOODD); line(g,x+6,by-24,x+6,by,WOODD);
  P(g,x-1,by-24,14,10,'#f4efe0'); P(g,x,by-23,12,4,'#8fc9f0'); P(g,x,by-19,12,4,'#2f80c0'); P(g,x+7,by-22,2,1,'#ffffff'); }
function horse(g,x,y){ P(g,x,y-6,9,3,'#6b4423'); P(g,x+8,y-9,2,4,'#6b4423'); P(g,x+9,y-10,3,2,'#6b4423'); [0.5,2,6,7.5].forEach(k=>P(g,x+k,y-3,0.8,3,'#5e3a1e'));
  P(g,x-1,y-6,1,3,'#3a2a1a'); P(g,x+3,y-11,2,5,'#e23b2e'); P(g,x+3,y-13,2,2,'#f2c7a5'); }
function iceCart(g,x,by){ P(g,x,by-22,40,16,'#ffffff'); for(let i=x;i<x+40;i+=6) P(g,i,by-22,3,16,'#f6c0d8'); P(g,x,by-6,40,1.5,'#888');
  disc(g,x+6,by-3,3,'#1c1c22'); disc(g,x+34,by-3,3,'#1c1c22'); P(g,x+19,by-40,1,18,'#888'); awning(g,x+4,by-44,32,4,'#e87ab0','#ffffff',4,true,false);
  for(let i=0;i<5;i++) P(g,x+16+i*0.5,by-30+i,6-i,1,'#e0a040'); disc(g,x+19,by-31,2.5,'#f6c0d8'); }

// ---------- décors ----------
const PRE={
  jour:{sky:['#4a9be0','#6fb4ea','#93c9f0','#bfe0f5'],sea:['#2a5d8f','#2f6fa8','#3a85bf','#4d9ccf'],hl:'#bfe3f7',sand:['#e3cf9a','#b9a578','#d4bd84'],cl:['#5b5146','#4f7a3a','#4a4238'],hv:'#9fb3c8',sun:[250,18]},
  matin:{sky:['#8ab8e0','#b4d0e8','#e0e0dc','#f6dcc0'],sea:['#3a6a98','#4479a8','#5a8fb8','#78a8c8'],hl:'#e8f0f4',sand:['#e0cc98','#b8a478','#d0ba84'],cl:['#5b5146','#4f7a3a','#4a4238'],hv:'#b8c0cc',sun:[285,40]},
  chaud:{sky:['#2f86d6','#55a6e6','#8fc9f0','#dcecdc'],sea:['#2668a8','#2f80c0','#3a98d2','#58b0de'],hl:'#d2f0fc',sand:['#ead6a0','#bfab7c','#d8c28a'],cl:['#5b5146','#4f7a3a','#4a4238'],hv:'#b8c6c8',sun:[205,12]},
  gris:{sky:['#8a96a4','#9aa5b2','#aab4bf','#bcc4cc'],sea:['#4a6a80','#557488','#628092','#708c9a'],hl:'#d0dce4',sand:['#cdbb90','#a8996f','#bcab80'],cl:['#4f463e','#46603a','#423a34'],hv:'#a0aab4',over:['#9aa4b0','#a8b2bc']},
  pluie:{sky:['#5f6873','#747d88','#8a929c','#9ea5ad'],sea:['#4a5a66','#55666f','#61737a','#6f8084'],hl:'#c2ccd0',sand:['#b8a57a','#9a8a64','#a8966c'],cl:['#4a423a','#3f5a34','#3c3530'],hv:'#8d969f',over:['#6a737e','#7f8892','#939ba4'],rain:true},
  soir:{sky:['#3b4a8a','#8a5a8a','#e0806a','#f6b26b'],sea:['#2a3f6a','#34476e','#4a5070','#6a5a70'],hl:'#f6b26b',sand:['#c8a880','#a08060','#b89870'],cl:['#3a2f34','#3a4030','#2e262a'],hv:'#6a5a7a',set:true,lit:true},
};
function base(g,r,o){ const p=PRE[o.p||'jour'];
  sky(g,p.sky);
  if(p.sun) sun(g,p.sun[0],p.sun[1],7);
  if(p.set) disc(g,250,HZ+1,9,'#ffd27a');
  if(p.over) overcast(g,r,p.over); else if(o.clouds!==0){ cumulus(g,20+Math.floor(r()*60),14+Math.floor(r()*12),4); cumulus(g,150+Math.floor(r()*60),12+Math.floor(r()*14),3); }
  if(o.sky) o.sky(g,r);
  havre(g,p.hv); sea(g,r,p.sea,p.hl);
  if(o.boats!==false){ cargo(g,110+Math.floor(r()*90),HZ+1); sailboat(g,70+Math.floor(r()*40),64); }
  beach(g,r,p.sand[0],p.sand[1],p.sand[2]); cliffs(g,p.cl[0],p.cl[1],p.cl[2]);
  if(o.preCab) o.preCab(g,r);
  cabinRow(g,o.open!=null?o.open:0.4,r); digue(g); lamp(g,24,p.lit); lamp(g,292,p.lit); if(p.lit){ lampGlow(g,24); lampGlow(g,292); }
  const I={p,gy:172}, lv=o.stand===undefined?2:o.stand;
  if(lv!==null){ const [fn,w,lg]=STANDS[lv], x0=lv>=4?96:120; Object.assign(I,{x0,w,front:x0-14,cam:x0+w+12});
    at(g,fn,x0,172,lg); if(o.cam!==false) camille(g,I.cam,172); }
  return I; }

// ---------- vues spéciales ----------
function heads(g,r,x,y){ disc(g,x,y,3.5,pick(r,SHIRTS)); disc(g,x,y-0.5,2.3,pick(r,HAIRS)); }
function topView(g,r,night){
  const gr=g.createLinearGradient(0,0,0,60); gr.addColorStop(0,night?'#0c1534':'#2a5d8f'); gr.addColorStop(1,night?'#1a2c58':'#4d9ccf'); g.fillStyle=gr; g.fillRect(0,0,W,60);
  for(let k=0;k<90;k++) P(g,r()*W,r()*57,2+r()*4,0.5,night?'#2a3a6a':'#bfe3f7');
  for(let x=0;x<W;x++) P(g,x,58.5+Math.sin(x/6)*1.2,1,1.5,'#f4f8fa');
  P(g,0,61,W,8,'#b9a578'); P(g,0,69,W,43,'#e3cf9a'); for(let k=0;k<300;k++) P(g,r()*W,69+r()*43,0.6,0.6,'#d4bd84');
  for(let i=0;i<14;i++){ const x=r()*300,y=72+r()*30; towel(g,x,y,pick(r,['#e23b2e','#3a7bd5','#f2b21a','#2e9d5a']));
    if(r()<0.5){ disc(g,x+12,y,4.5,pick(r,['#e23b2e','#3a7bd5','#f2b21a'])); disc(g,x+12,y,1.5,'#ffffff'); } }
  for(let i=0;i<18;i++) heads(g,r,r()*W,64+r()*44);
  for(let i=0;i<16;i++){ const x=4+i*20; P(g,x,112,14,10,'#f4f1ea'); P(g,x,116.5,14,1,CAB_COLS[i%6]); P(g,x,121.5,14,0.5,'#c8c2b4'); }
  P(g,0,124,W,3,'#ece8dc'); P(g,0,127,W,1,'#c9c3b3');
  P(g,0,128,W,52,'#d3cab6'); for(let x=0;x<W;x+=16) P(g,x,128,0.5,52,'#bdb39c'); for(let y=128;y<180;y+=12) P(g,0,y,W,0.5,'#bdb39c');
  [24,292].forEach(x=>disc(g,x,132,2.5,'#1f3b2e'));
  // stand vu de dessus : auvent rayé, table, Camille, citrons
  P(g,128,156,64,6,'#7a3b1e'); for(let i=0;i<7;i++) disc(g,134+i*3,158.5,1.2,'#f5d614'); for(let i=0;i<5;i++) P(g,160+i*5,157,3,3,'#ffffff');
  disc(g,160,168,4.5,'#f2c230'); disc(g,160,167,3,'#8a5a32');
  for(let i=0;i<64;i++) P(g,128+i,138,1,16,(Math.floor(i/6)%2)?'#ffffff':'#d8312f'); P(g,128,154,64,1,GOLD);
  for(let i=0;i<7;i++) heads(g,r,112-i*12,160+(i%2)*4);
  for(let i=0;i<10;i++) heads(g,r,205+r()*80,134+r()*42);
  if(night){ g.globalAlpha=0.55; P(g,0,0,W,H,'#080c2c'); g.globalAlpha=1;
    [24,292].forEach(x=>{ g.globalAlpha=0.3; disc(g,x,132,16,'#ffd86b'); g.globalAlpha=1; });
    for(let x=128;x<192;x+=4) P(g,x,154,1,1,['#ff5050','#ffe050','#50ff80','#50a0ff'][(x/4|0)%4]); }
  else { g.globalAlpha=0.25; P(g,236,96,10,4,'#000'); g.globalAlpha=1; }
  hud(g, night ? 'VUE DRONE - 14 JUILLET' : 'VUE DRONE'); }
function closeUp(g,r){ const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#8fc9f0'); gr.addColorStop(1,'#f4dcb0'); g.fillStyle=gr; g.fillRect(0,0,W,H);
  for(let i=0;i<14;i++){ g.globalAlpha=0.22; disc(g,r()*W,r()*90,6+Math.floor(r()*8),'#ffffff'); } g.globalAlpha=1;
  P(g,0,132,W,48,'#b07a45'); P(g,0,132,W,2,'#d8a26a');
  P(g,100,118,120,16,'#cfe8f5'); P(g,103,121,114,9,'#f7e36a'); P(g,103,121,114,1,'#fff6b0');
  for(let y=-28;y<=0;y+=0.5) for(let x=-38;x<=38;x+=0.5) if(x*x/1444+y*y/784<=1) P(g,160+x,118+y,0.5,0.5,'#f5d614');
  for(let k=0;k<120;k++) P(g,160+(r()-0.5)*66,96+r()*20,0.6,0.6,'#d1b10c');
  P(g,136,0,18,70,'#f2c7a5'); P(g,166,0,18,70,'#f2c7a5'); P(g,131,0,28,14,'#f2c230'); P(g,161,0,28,14,'#f2c230');
  disc(g,145,80,13,'#f2c7a5'); disc(g,175,80,13,'#f2c7a5'); P(g,120,84,8,18,'#f2c7a5'); P(g,192,84,8,18,'#f2c7a5');
  P(g,153,70,1,20,'#d9a283'); P(g,167,70,1,20,'#d9a283');
  for(let i=0;i<26;i++){ const a=r()*Math.PI, d=40+r()*30; P(g,160+Math.cos(a)*d*1.3,124-Math.sin(a)*d*0.5,1.5,1.5,'#f7e36a'); }
  hud(g,'GROS PLAN'); }
function seaView(g,r){ sky(g,['#4a9be0','#93c9f0','#cfe6f5']); cumulus(g,40,16,5); cumulus(g,230,12,4);
  for(let i=0;i<7;i++){ const x=6+i*46, w=36, top=38+(i%3)*4; P(g,x,top,w,42,'#f4f1ea');
    for(let k=x+3;k<x+w;k+=6) P(g,k,top,1.2,42,'#6b4423'); P(g,x,top+13,w,1.2,'#6b4423'); P(g,x,top+26,w,1.2,'#6b4423'); thin(g,x+3,top+26,x+9,top+13,'#6b4423');
    for(let k=0;k<14;k++) P(g,x-2+k,top-1-k,w+4-2*k,1,'#4a4a58'); P(g,x+w-10,top-18,3,8,'#8a3a1a');
    P(g,x+8,top+16,6,7,'#3a5a7a'); P(g,x+22,top+16,6,7,'#3a5a7a'); }
  for(let i=0;i<16;i++) tiny(g,10+Math.floor(r()*300),73,r);
  P(g,140,72,1,8,'#555'); P(g,170,72,1,8,'#555'); awning(g,138,66,34,4,'#d8312f','#ffffff',4,true,true); P(g,140,75,30,2,WOOD); P(g,144,72,3,3,'#f2c230');
  P(g,0,80,W,3,'#ece8dc'); for(let x=1;x<W;x+=4) P(g,x,83,1.5,5,'#ece8dc'); P(g,0,88,W,2,'#ece8dc');
  P(g,0,90,W,22,'#bfb7a5'); for(let y=92;y<112;y+=4) P(g,0,y,W,0.5,'#a8a090');
  for(let i=0;i<16;i++){ const x=4+i*20; P(g,x,112,12,12,'#f4f1ea'); for(let k=0;k<5;k++) P(g,x-1+k,111-k,14-2*k,1,CAB_COLS[i%6]); P(g,x+4,116,4,8,CAB_COLS[i%6]); }
  P(g,0,124,W,18,'#e3cf9a'); for(let k=0;k<200;k++) P(g,r()*W,124+r()*18,0.6,0.6,'#d4bd84');
  for(let i=0;i<5;i++) parasol(g,20+i*60+Math.floor(r()*20),126,pick(r,['#e23b2e','#3a7bd5','#f2b21a']));
  const gr=g.createLinearGradient(0,142,0,H); gr.addColorStop(0,'#4d9ccf'); gr.addColorStop(1,'#2a5d8f'); g.fillStyle=gr; g.fillRect(0,142,W,H-142);
  for(let x=0;x<W;x++) P(g,x,141.5+Math.sin(x/5),1,1.5,'#f4f8fa');
  for(let k=0;k<160;k++) P(g,r()*W,145+r()*34,2+r()*6,0.7,'#bfe3f7');
  for(let i=0;i<30;i++) P(g,i*1.5,180-i,W*0,0,'#fff'); P(g,0,168,60,12,'#ffffff'); for(let i=0;i<12;i++) P(g,60+i,168+i,1,12-i,'#ffffff'); P(g,0,168,72,1.5,'#1f5ab0');
  gull(g,250,40,true); hud(g,'VUE DEPUIS LA MER'); }

// ---------- les 100 vignettes ----------
const E=[];
const A=(n,t,o,d)=>E.push({n,t,o,d});
// A. Clients et achats
A(1,'Un client achète et repart en buvant',{},(g,r,I)=>{ Q(g,r,I.front,173); Q(g,r,30,175,{cup:true,walk:true}); });
A(2,'Le prix est trop élevé',{},(g,r,I)=>{ say(g,Q(g,r,I.front,173),'TROP CHER !'); });
A(3,'La file est trop longue, le dernier repart',{p:'chaud'},(g,r,I)=>{ for(let i=0;i<5;i++) Q(g,r,I.front-i*13,173+(i%2)); say(g,Q(g,r,6,177,{walk:true}),"J'AI ASSEZ ATTENDU !"); });
A(4,'Un client revient avec un ami',{stand:3},(g,r,I)=>{ const a=Q(g,r,I.front,173,{cup:true}); Q(g,r,I.front-14,174); say(g,a,"JE T'AVAIS DIT, ELLE EST SUPER !"); });
A(5,'Pouce levé pour le verre de luxe',{stand:4,p:'chaud'},(g,r,I)=>{ const a=Q(g,r,I.front-6,175,{cup:true}); P(g,a.hx+1,a.hy-4,1.5,2,a.o.skin); say(g,a,'MMM, DELICIEUX !'); });
A(6,'Paiement par carte sur le TPE',{stand:3},(g,r,I)=>{ tpe(g,I.x0+12,150); P(g,I.x0+12.5,141,2,3,'#ffffff'); say(g,Q(g,r,I.front,173),'BIP ! PAYE PAR CARTE'); });
A(7,'Paiement par téléphone',{stand:3},(g,r,I)=>{ const a=Q(g,r,I.front,173,{h:38,long:true}); phone(g,a.hx,a.hy-3); say(g,a,'JE PAYE AVEC MON TEL'); });
A(8,'Pas de monnaie, pas de TPE',{stand:1},(g,r,I)=>{ const a=Q(g,r,I.front,173,{pants:'#e8d3a0'}); P(g,a.x+1,a.by-a.h*0.45,1.5,2.5,'#ffffff'); P(g,a.x+7.5,a.by-a.h*0.45,1.5,2.5,'#ffffff'); say(g,a,'ZUT, PAS DE MONNAIE...'); });
A(9,'Un pourboire dans le bocal',{},(g,r,I)=>{ jar(g,I.x0+20,150); disc(g,I.front+13,138,1,GOLD); Q(g,r,I.front,173); sayCam(g,I,'MERCI !'); });
A(10,'Cinq cyclistes commandent d\'un coup',{p:'chaud'},(g,r,I)=>{ let f; for(let i=0;i<5;i++){ bike(g,i*20,177,pick(r,['#3a7bd5','#e23b2e','#2e9d5a'])); const p=Q(g,r,4+i*20,174,{hat:false}); P(g,p.x+2,p.top-1,6,2,'#f2b21a'); if(i===4) f=p; } say(g,f,'5 CITRONNADES !'); });
A(11,'Une commande sans sucre',{},(g,r,I)=>{ say(g,Q(g,r,I.front,173),'SANS SUCRE ?'); sayCam(g,I,'HEU...'); });
A(12,'La serveuse du casino prend un plateau',{stand:3},(g,r,I)=>{ const a=Q(g,r,I.front,173,{shirt:'#ffffff',pants:'#1a1a1a',dress:false}); P(g,a.hx-3,a.hy-5,11,1,'#c8c8d0'); for(let k=0;k<3;k++) P(g,a.hx-2+k*3,a.hy-8,2,3,'#f7e36a'); say(g,a,'6 VERRES POUR LE CASINO !'); });
A(13,'Un verre renversé, Camille en offre un autre',{},(g,r,I)=>{ P(g,I.front-6,174,16,2,'#f7e36a'); P(g,I.front+11,171,3,2,'#ffffff'); Q(g,r,I.front,173); sayCam(g,I,"OUPS ! JE T'EN OFFRE UN"); });
A(14,'Un client photographie le stand',{stand:3},(g,r,I)=>{ const a=Q(g,r,40,175); armUp(g,a); phone(g,a.x+9,a.top); flash(g,a.x+10,a.top-2); say(g,a,'CLIC !'); });
A(15,'Un touriste anglais',{},(g,r,I)=>{ say(g,Q(g,r,I.front,173,{hat:true,shirt:'#ffffff'}),'ONE LEMONADE, PLEASE !'); });
A(16,'Le chien boit dans la gamelle de Camille',{p:'chaud'},(g,r,I)=>{ const a=Q(g,r,I.front,173); const n=dog(g,I.front-24,175); leash(g,a,n); P(g,I.front-11,173,5,2,'#3a7bd5'); P(g,I.front-10,173,3,0.7,'#7fd0ff'); });
A(17,'Attiré par l\'affiche',{},(g,r,I)=>{ P(g,20,124,10,13,'#f2d21a'); lemon(g,23,128); P(g,21,133,8,1,'#e23b2e'); const a=Q(g,r,44,175); thin(g,a.x,a.top+10,a.x-10,a.top+5,a.o.skin); say(g,a,"C'EST ICI !"); });
A(18,'Un client arrive avec un tract',{},(g,r,I)=>{ const a=Q(g,r,I.front,173); P(g,a.hx,a.hy-4,4,5,'#ffffff'); P(g,a.hx+1,a.hy-3,2,1.5,'#f5d614'); say(g,a,"J'AI VU VOTRE TRACT"); });
A(19,'L\'avion à banderole attire les regards',{stand:4,p:'chaud'},(g,r,I)=>{ plane(g,140,16); banner(g,156,13,'CITRONNADE DE CAMILLE'); say(g,Q(g,r,30,175,{back:true}),'OH, REGARDE !'); Q(g,r,I.front,175); });
A(20,'L\'habitué de tous les jours',{},(g,r,I)=>{ say(g,Q(g,r,I.front,173,{hair:'#cfcfcf',hat:true,h:44}),"COMME D'HABITUDE !"); sayCam(g,I,'BONJOUR M. LUCIEN !'); });
// B. Familles et enfants
A(21,'Un enfant au ballon salue Camille',{},(g,r,I)=>{ const a=Q(g,r,60,175,{h:28,walk:true}); ball(g,a.x+15,172); say(g,a,'SALUT CAMILLE !'); });
A(22,'Le ballon s\'envole avec le vent',{p:'gris'},(g,r,I)=>{ const a=Q(g,r,60,175,{h:28}); armUp(g,a); balloon(g,95,34,'#e23b2e'); say(g,a,'MON BALLON !'); });
A(23,'Une famille avec poussette',{},(g,r,I)=>{ stroller(g,30,175); Q(g,r,48,175,{h:44}); say(g,Q(g,r,I.front,175,{h:28}),'JE VEUX UNE CITRONNADE !'); });
A(24,'Un enfant en pleurs retrouve le sourire',{p:'chaud'},(g,r,I)=>{ Q(g,r,I.front-14,175); const b=Q(g,r,I.front,175,{h:28}); P(g,b.x+3,b.top+5,0.7,2,'#7fd0ff'); P(g,b.x+6,b.top+5,0.7,2,'#7fd0ff'); say(g,b,'OUIIIN !'); });
A(25,'Course de trottinettes',{},(g,r,I)=>{ [20,62].forEach(x=>{ scooter(g,x,176); const p=Q(g,r,x,174,{h:28}); motion(g,x,p.top+10,3); }); });
A(26,'Chute de trottinette',{},(g,r,I)=>{ P(g,46,173.5,10,1.2,'#e23b2e'); disc(g,47,175,1,'#1c1c22'); disc(g,55,175,1,'#1c1c22'); say(g,Q(g,r,64,176,{h:22}),'AIE !'); sayCam(g,I,'CA VA ?'); });
A(27,'La colonie de vacances en file indienne',{},(g,r,I)=>{ const a=Q(g,r,4,175,{shirt:'#f08a24'}); P(g,a.hx,a.top-12,1,22,'#555'); P(g,a.hx+1,a.top-12,8,5,'#f2d21a'); for(let i=0;i<7;i++) Q(g,r,18+i*12,175-(i%2),{h:26+(i%3),shirt:'#f2d21a'}); say(g,a,'ON RESTE EN FILE !'); });
A(28,'Un enfant montre son crabe (marée basse)',{},(g,r,I)=>{ const a=Q(g,r,70,175,{h:28,shirt:'#1fb5b5'}); armUp(g,a); crab(g,a.x+8,a.top-1); bucket(g,a.x+13,175,'#e23b2e'); say(g,a,'REGARDE MON CRABE !'); });
A(29,'Le bébé tend les bras vers les citrons',{},(g,r,I)=>{ const x=I.front-6; stroller(g,x,175); disc(g,x+6,162,2,'#f6d3b8'); P(g,x+4,157,1,3,'#f6d3b8'); P(g,x+8,157,1,3,'#f6d3b8'); Q(g,r,x-22,175); bubble(g,x+6,154,'AREU !'); });
A(30,'Un copain propose d\'échanger des cartes',{},(g,r,I)=>{ const a=Q(g,r,I.cam+16,175,{h:30}); P(g,a.x-3,a.hy-3,3,4,'#3a7bd5'); P(g,a.x-2.5,a.hy-2.5,2,1,'#f2d21a'); say(g,a,'ON ECHANGE ?'); });
A(31,'Bulles de savon devant le stand',{},(g,r,I)=>{ const a=Q(g,r,60,175,{h:28,long:true,dress:true}); P(g,a.hx,a.hy-6,0.8,6,'#e87ab0'); ring(g,a.hx+0.5,a.hy-7.5,1,2,'#e87ab0'); soap(g,r,70,150,12); });
A(32,'Un enfant ruisselant arrive de la plage',{p:'chaud'},(g,r,I)=>{ const a=Q(g,r,I.front,175,{h:30,shirt:'#f2c7a5',pants:'#e23b2e'}); drops(g,r,a.x+5,a.top+4,12); say(g,a,'UN VERRE, VITE !'); });
A(33,'« Lucas, reviens ! »',{},(g,r,I)=>{ say(g,Q(g,r,30,175,{long:true,h:44}),'LUCAS, REVIENS !'); const b=Q(g,r,I.cam+22,175,{h:28,walk:true}); motion(g,b.x,b.top+10,2); });
A(34,'Des jumelles commandent deux verres',{},(g,r,I)=>{ const tw={h:29,skin:'#f2c7a5',hair:'#d9b15a',shirt:'#e87ab0',pants:'#ffffff',long:true}; person(g,I.front,175,tw); person(g,I.front-12,175,tw); bubble(g,I.front-1,144,'DEUX, PAREILLES !'); });
A(35,'Un enfant compte ses pièces',{stand:1},(g,r,I)=>{ coins(g,I.x0+4,150,4); say(g,Q(g,r,I.front,175,{h:30}),'UN, DEUX, TROIS...'); });
// C. Animaux
A(36,'Le petit chien et son maître',{},(g,r,I)=>{ const a=Q(g,r,40,175); leash(g,a,dog(g,58,175,'#d9b15a')); });
A(37,'Le chien s\'échappe',{},(g,r,I)=>{ const n=dog(g,I.cam+20,175,'#5e3a1e'); thin(g,n[0]-9,n[1],n[0]-20,n[1]+5,'#d8312f'); motion(g,I.cam+20,163,2); say(g,Q(g,r,40,175,{walk:true}),'REX ! REVIENS !'); });
A(38,'Un goéland vole un citron',{stand:0},(g,r,I)=>{ gull(g,I.x0+18,154,false); gull(g,170,108,true); lemon(g,169,109); sayCam(g,I,'HE ! MON CITRON !'); });
A(39,'Les mouettes tournent en criant',{},(g,r,I)=>{ for(let i=0;i<6;i++) gull(g,40+i*45,18+((i*7)%15),true); });
A(40,'Le chat dort sous la table',{stand:1},(g,r,I)=>{ cat(g,I.x0+38,172); zzz(g,I.x0+48,160); });
A(41,'Un chien mouillé s\'ébroue',{},(g,r,I)=>{ Q(g,r,20,175); dog(g,46,175,'#3a3a3a',1.3); drops(g,r,56,150,30); });
A(42,'Les goélands rentrent vers la côte (mauvais temps)',{p:'gris'},(g,r,I)=>{ for(let i=0;i<7;i++) gull(g,150+i*8,26+Math.abs(i-3)*4,true); });
A(43,'Un cavalier au bord de l\'eau',{},(g,r,I)=>{ horse(g,200,73); });
A(44,'Un papillon autour des citrons',{},(g,r,I)=>{ [[I.x0+30,136,'#e87ab0'],[I.x0+44,128,'#7fb0e0']].forEach(([x,y,c])=>{ P(g,x-2.5,y-1,2.5,2,c); P(g,x+1,y-1,2.5,2,c); P(g,x,y-1.5,1,3,'#2b2b2b'); }); sayCam(g,I,'OH, UN PAPILLON !'); });
A(45,'La dame au perroquet',{},(g,r,I)=>{ const a=Q(g,r,50,175,{long:true,dress:true,h:42}); P(g,a.x+8,a.top+4,3,4,'#2e9d5a'); P(g,a.x+9,a.top+3,2,2,'#e23b2e'); P(g,a.x+11,a.top+3.5,1,0.8,'#f2b21a'); P(g,a.x+9,a.top+8,1,4,'#3a7bd5'); bubble(g,a.x+10,a.top+1,'CITRON ! CITRON !'); });
A(46,'Le teckel en gilet de sauvetage',{},(g,r,I)=>{ const a=Q(g,r,40,175,{hat:true,shirt:'#f2d21a'}); thin(g,a.hx,a.hy,a.hx+16,a.top-14,'#555'); thin(g,a.hx+16,a.top-14,a.hx+18,a.top+2,'#cccccc'); dog(g,56,175,'#8a4a1e'); P(g,58,168.8,5,4,'#f08a24'); });
A(47,'Une guêpe attirée par le sucre',{p:'chaud'},(g,r,I)=>{ const x=I.x0+30; P(g,x,140,2,1.2,'#f2d21a'); P(g,x+1,140,0.6,1.2,'#1a1a1a'); P(g,x+0.5,139,1,0.8,'#ffffff'); P(g,I.cam-13,148,5,4,'#e87ab0'); sayCam(g,I,'OUSTE, LA GUEPE !'); });
// D. Sport et loisirs
A(48,'Le joggeur fait demi-tour',{p:'matin'},(g,r,I)=>{ const a=Q(g,r,40,175,{shirt:'#e23b2e',pants:'#1a1a1a',walk:true,hat:false}); P(g,a.x+2,a.top+2,6,1,'#ffffff'); motion(g,a.x,a.top+12,3); say(g,a,'UN VERRE, VITE !'); });
A(49,'Des cerfs-volants au-dessus de la plage',{},(g,r,I)=>{ kite(g,80,12,'#e23b2e'); kite(g,150,22,'#3a7bd5'); kite(g,240,8,'#f2b21a'); });
A(50,'Le ballon de beach-volley atterrit sur la digue',{},(g,r,I)=>{ for(let t=0;t<1;t+=0.08) P(g,120-t*60,90-Math.sin(t*Math.PI)*40+t*70,1,1,'#ffffff'); ball(g,60,168); say(g,Q(g,r,24,175,{shirt:'#ffffff'}),'PARDON, LE BALLON !'); });
A(51,'Un groupe de marche nordique',{p:'matin'},(g,r,I)=>{ [8,32,56].forEach(x=>{ const p=Q(g,r,x,175,{walk:true}); thin(g,p.hx,p.hy,p.hx+3,p.by,'#888'); thin(g,p.x,p.hy,p.x-3,p.by,'#888'); }); });
A(52,'Les véliplanchistes filent sur la mer',{},(g,r,I)=>{ [[180,'#e23b2e'],[230,'#f2d21a']].forEach(([x,c])=>{ P(g,x,66,10,1.2,'#ffffff'); for(let i=0;i<12;i++) P(g,x+4,54+i,Math.floor(i*0.6)+1,1,c); P(g,x+3,59,1.5,6,'#2b2b2b'); for(let i=0;i<4;i++) P(g,x-3-i*2,66+i%2,2,0.6,'#ffffff'); }); });
A(53,'Un paddle passe lentement',{},(g,r,I)=>{ P(g,140,68,14,1.2,'#f2b21a'); P(g,146,61,2,6,'#3a7bd5'); P(g,146,59,2,2,'#f2c7a5'); thin(g,149,60,152,70,'#555'); });
A(54,'Une figure en skate',{},(g,r,I)=>{ skateboard(g,38,158); const a=Q(g,r,42,153,{shirt:'#7a4fb0',h:42}); motion(g,38,150,3); sayCam(g,I,'BRAVO !'); });
A(55,'Le pêcheur à pied rentre',{},(g,r,I)=>{ const a=Q(g,r,40,175,{hat:true,pants:'#3a7bd5'}); thin(g,a.hx,a.hy,a.hx+10,a.top-6,'#8a6a2a'); ring(g,a.hx+12,a.top-8,2,3,'#555'); P(g,a.x-7,170,6,5,'#c79a52'); crab(g,a.x-6,168); say(g,a,"BELLE PECHE AUJOURD'HUI"); });
A(56,'Le vendeur de chichis (concurrent)',{p:'chaud'},(g,r,I)=>{ const a=Q(g,r,40,175,{shirt:'#ffffff',hat:true}); P(g,a.x-1,a.hy-2,12,5,'#c8a060'); P(g,a.x,a.hy-3,10,1,'#e8a040'); say(g,a,'CHICHIS, BEIGNETS !'); });
A(57,'Le club de rollers',{},(g,r,I)=>{ for(let i=0;i<3;i++){ const p=Q(g,r,8+i*28,174,{walk:true}); [1.5,7.5].forEach(k=>{ disc(g,p.x+k,175.5,0.8,'#e23b2e'); disc(g,p.x+k+1.5,175.5,0.8,'#e23b2e'); }); motion(g,p.x,p.top+12,2); } });
A(58,'Course en sacs du club de plage',{},(g,r,I)=>{ for(let i=0;i<4;i++){ const by=172-(i%2)*4, p=Q(g,r,8+i*22,by,{h:28}); P(g,p.x+1,by-13,8,13,'#c8a878'); P(g,p.x+1,by-13,8,1,'#8a6a2a'); } });
A(59,'Un peintre devant la mer',{},(g,r,I)=>{ easel(g,40,175); const a=Q(g,r,60,175,{hat:true,shirt:'#3a7bd5'}); thin(g,a.x,a.hy,a.x-6,a.hy-6,'#5e3a1e'); });
A(60,'Photo de mariage devant les cabines',{stand:3},(g,r,I)=>{ const a=Q(g,r,24,175,{dress:true,shirt:'#ffffff',long:true,hair:'#5e3a1e'}); g.globalAlpha=0.8; P(g,a.x+1,a.top,8,8,'#ffffff'); g.globalAlpha=1; Q(g,r,38,175,{shirt:'#1a1a2e',pants:'#1a1a2e'}); const c=Q(g,r,76,175); P(g,c.x-3,c.top+9,4,3,'#1a1a1a'); flash(g,c.x-3,c.top+9); say(g,c,'SOURIEZ !'); });
// E. Personnages récurrents
A(61,'Le grand-père goûte',{},(g,r,I)=>{ say(g,Q(g,r,I.front,175,{hair:'#e8e8e8',hat:false,h:44,shirt:'#3a7bd5',pants:'#e8d3a0',glasses:true,cup:true}),'PAS MAL, MON GRAND !'); });
A(62,'La grand-mère et la casquette',{p:'chaud'},(g,r,I)=>{ const a=Q(g,r,I.front,175,{hair:'#e8e8e8',long:false,dress:true,shirt:'#e87ab0',h:42,hat:false}); P(g,a.hx,a.hy-1,6,4,'#c79a52'); say(g,a,'ET TA CASQUETTE ?'); });
A(63,'Le maître-nageur en pause',{p:'chaud'},(g,r,I)=>{ const a=Q(g,r,I.front,175,{shirt:'#f2d21a',pants:'#e23b2e',cup:true,hat:false}); P(g,a.x+5,a.top+9,1,2,'#ffffff'); say(g,a,'UNE PAUSE BIEN MERITEE'); });
A(64,'Le facteur à vélo',{p:'matin'},(g,r,I)=>{ bike(g,30,176,'#f2d21a'); const a=Q(g,r,34,170,{shirt:'#3a7bd5',pants:'#2b3046',hat:false}); P(g,a.x-2,a.top+12,4,6,'#5e3a1e'); armUp(g,a); say(g,a,'BONJOUR CAMILLE !'); });
A(65,'Le boulanger offre un croissant',{p:'matin'},(g,r,I)=>{ const a=Q(g,r,I.front,175,{shirt:'#ffffff',pants:'#ffffff',hat:false}); P(g,a.x+2,a.top-4,6,4,'#ffffff'); P(g,a.hx,a.hy-2,4,2,'#e0a040'); P(g,a.hx+0.5,a.hy-2.5,3,0.6,'#f0c060'); say(g,a,'POUR BIEN COMMENCER LA JOURNEE !'); });
A(66,'Le vieux pêcheur lit le ciel',{p:'soir',sky:(g,r)=>{ for(let i=0;i<140;i++) P(g,r()*W,6+r()*28,1.5,1,'#f8d8d0'); }},(g,r,I)=>{ const a=Q(g,r,40,175,{hair:'#e8e8e8',hat:true,shirt:'#2b4a8a'}); P(g,a.x+7,a.top+6,3,1,'#5e3a1e'); say(g,a,'CIEL POMMELE, FEMME FARDEE...'); });
A(67,'Le policier municipal passe',{stand:3},(g,r,I)=>{ const a=Q(g,r,I.front,175,{shirt:'#2b4a8a',pants:'#1a2a50',hat:false}); P(g,a.x+1,a.top-1,8,3,'#1a2a50'); P(g,a.x+1,a.top+1.5,9,0.8,'#1a1a1a'); P(g,a.hx,a.hy-3,3,4,'#ffffff'); say(g,a,'TOUT EST EN ORDRE !'); });
A(68,'Un marchand de glaces s\'installe',{p:'chaud'},(g,r,I)=>{ iceCart(g,226,175); Q(g,r,270,175,{shirt:'#ffffff',hat:true}); sayCam(g,I,'OH NON, UN CONCURRENT !'); });
A(69,'Un camarade de classe en vacances',{},(g,r,I)=>{ say(g,Q(g,r,I.front,175,{h:30,hat:true}),"T'ES LA TOUT L'ETE ?"); });
A(70,'Le journaliste du journal local',{stand:3},(g,r,I)=>{ const a=Q(g,r,I.front,175,{shirt:'#7a4fb0'}); P(g,a.hx,a.hy-6,1,6,'#2b2b2b'); disc(g,a.hx+0.5,a.hy-7,1.5,'#555'); const b=Q(g,r,40,175,{shirt:'#2b2b2b'}); P(g,b.x+6,b.top+5,8,5,'#1a1a1a'); P(g,b.x+14,b.top+6,3,3,'#3a5a7a'); say(g,a,'CAMILLE, VOTRE SECRET ?'); });
A(71,'L\'oncle Franz passe en août',{stand:4,p:'chaud'},(g,r,I)=>{ franz(g,I.front+4,175); bubble(g,I.front+4,133,'UN GROS POURBOIRE POUR TA CAGNOTTE !'); });
A(72,'Le primeur livre avec son camion',{p:'matin'},(g,r,I)=>{ vanH(g,30,176); crates(g,82,176,2); bubble(g,62,150,'LIVRAISON DU JOUR !'); });
// F. Météo et heure du jour
A(73,'L\'averse : tout le monde court',{p:'pluie',open:0},(g,r,I)=>{ Q(g,r,30,175,{umbrella:true,walk:true}); Q(g,r,70,175,{umbrella:true,walk:true}); const c=Q(g,r,I.cam+22,175,{walk:true,shirt:'#e23b2e'}); P(g,c.x,c.top-1,10,3,'#e23b2e'); motion(g,c.x,c.top+12,2); });
A(74,'Les parasols se ferment, le vent forcit',{p:'gris'},(g,r,I)=>{ for(let i=0;i<5;i++){ const x=80+i*40; P(g,x,64,2,10,pick(r,['#e23b2e','#3a7bd5','#f2b21a'])); P(g,x+0.5,74,1,4,'#ffffff'); } for(let i=0;i<6;i++) P(g,40+i*45,100+(i%3)*8,10,0.6,'rgba(255,255,255,0.8)'); });
A(75,'Une casquette s\'envole',{p:'gris'},(g,r,I)=>{ P(g,120,108,6,2,'#e23b2e'); P(g,124,109,3,1,'#e23b2e'); motion(g,120,106,3); say(g,Q(g,r,60,175,{walk:true}),'MA CASQUETTE !'); });
A(76,'Grosse chaleur : on s\'évente dans la file',{stand:4,p:'chaud'},(g,r,I)=>{ let f; for(let i=0;i<5;i++){ const p=Q(g,r,I.front-6-i*13,175); fanIt(g,p.hx,p.hy-2); if(!i) f=p; } for(let x=0;x<W;x+=7) P(g,x,166+Math.sin(x)*1,3,0.5,'rgba(255,255,255,0.5)'); say(g,f,'QUELLE CHALEUR !'); });
A(77,'La brume du matin cache les bateaux',{p:'matin',fog:true},null);
A(78,'Les cabines s\'ouvrent, Camille s\'installe',{stand:0,p:'matin',open:0.5},(g,r,I)=>{ sayCam(g,I,"C'EST PARTI !"); });
A(79,'Marée haute : la mer au pied des cabines',{preCab:(g,r)=>{ P(g,0,SH-1,W,10,'#4d9ccf'); for(let x=0;x<W;x++) P(g,x,SH+8+((x>>2)%3===0?1:0),1,1,'#f4f8fa'); }},null);
A(80,'Coucher de soleil sur la mer',{p:'soir'},(g,r,I)=>{ for(let i=0;i<4;i++) Q(g,r,10+i*22,175,{back:true}); });
A(81,'Les lampadaires s\'allument',{p:'soir'},(g,r,I)=>{ bench(g,236); Q(g,r,40,175,{walk:true}); });
A(82,'Arc-en-ciel après l\'averse',{p:'gris',sky:(g,r)=>rainbow(g,170,HZ+2,95)},(g,r,I)=>{ puddle(g,30,168,20); puddle(g,250,174,26); Q(g,r,50,175,{walk:true}); });
// G. Événements rares et gags
A(83,'Le mime imite Camille',{stand:3},(g,r,I)=>{ const a=Q(g,r,40,175,{shirt:'#ffffff',pants:'#1a1a1a',skin:'#ffffff',hair:'#1a1a1a',hat:false,glasses:false}); for(let k=0;k<4;k++) P(g,a.x+1,a.top+9+k*3,8,1,'#1a1a1a'); P(g,a.x+2,a.top-1,6,2,'#1a1a1a'); Q(g,r,10,175,{back:true}); sayCam(g,I,'HA HA !'); });
A(84,'Un pied de chaque côté du méridien',{},(g,r,I)=>{ for(let y=PROM;y<H;y++) P(g,62-(y-PROM)*0.15,y,2,1,'#c8c8d0'); text(g,'MERIDIEN 0°',36,170,'#7a7a88'); const a=Q(g,r,52,176,{walk:true}); const c=Q(g,r,90,175); P(g,c.x-3,c.top+9,4,3,'#1a1a1a'); say(g,a,'UN PIED DANS CHAQUE MONDE !'); });
A(85,'Un dinosaure distribue des prospectus',{},(g,r,I)=>{ P(g,40,134,14,36,'#4f9a3a'); P(g,44,122,14,12,'#4f9a3a'); P(g,54,126,2,2,'#1a1a1a'); for(let i=0;i<4;i++) P(g,46+i*3,133,1.5,1.5,'#ffffff'); for(let i=0;i<5;i++) P(g,38,136+i*6,2,3,'#2e6b3e'); thin(g,40,165,28,172,'#4f9a3a'); P(g,42,170,4,5,'#4f9a3a'); P(g,49,170,4,5,'#4f9a3a'); P(g,56,146,4,5,'#ffffff'); bubble(g,50,120,'ROAR ! VISITEZ LE MUSEE !'); });
A(86,'Un voilier tire un bord près de la plage',{boats:false},(g,r,I)=>{ g.save(); g.translate(150,74); g.scale(2.4,2.4); sailboat(g,0,0,'#e23b2e'); g.restore(); bubble(g,162,40,'COUCOU !'); });
A(87,'La fanfare du 14 juillet',{p:'chaud'},(g,r,I)=>{ for(let i=0;i<5;i++){ const p=Q(g,r,4+i*20,175,{shirt:'#d8312f',pants:'#1a1a2e',hat:false}); P(g,p.x+1,p.top-2,8,3,'#1a1a2e'); if(i%2){ P(g,p.hx-3,p.hy-6,7,1.5,GOLD); disc(g,p.hx+4,p.hy-5.5,1.5,GOLD); } else disc(g,p.x+5,p.hy,3,'#ffffff'); } for(let i=0;i<4;i++){ P(g,30+i*20,120-i*3,1,4,'#1a1a1a'); disc(g,29.5+i*20,124-i*3,1,'#1a1a1a'); } });
A(88,'Le canot des sauveteurs file au large',{p:'gris'},(g,r,I)=>{ P(g,140,64,18,4,'#f08a24'); P(g,146,60,6,4,'#ffffff'); for(let i=0;i<8;i++) P(g,158+i*3,65+(i%2),3,0.8,'#ffffff'); });
A(89,'Un passant trébuche sur le skate',{stand:0,p:'matin'},(g,r,I)=>{ skateboard(g,98,173); g.save(); g.translate(80,176); g.rotate(-0.45); person(g,-5,0,rndPerson(r,{})); g.restore(); bubble(g,70,130,'OUPS !'); sayCam(g,I,'PARDON !'); });
A(90,'Pluie de confettis pour un mariage',{stand:3},(g,r,I)=>{ Q(g,r,30,175,{dress:true,shirt:'#ffffff',long:true}); Q(g,r,44,175,{shirt:'#1a1a2e',pants:'#1a1a2e'}); confetti(g,r,4,104,100,60,180); });
A(91,'Le petit chien revient seul',{},(g,r,I)=>{ dog(g,I.front-4,175,'#d9b15a'); P(g,I.front+11,173,5,2,'#3a7bd5'); sayCam(g,I,'TU ES PERDU, TOI ?'); });
A(92,'Un client célèbre incognito',{stand:3},(g,r,I)=>{ const a=Q(g,r,I.front,175,{glasses:true,hat:false,shirt:'#1a1a1a',pants:'#1a1a1a'}); P(g,a.x+1,a.top-1,8,2.5,'#1a1a1a'); P(g,a.hx,a.hy-4,4,5,'#ffffff'); sayCam(g,I,'UN AUTOGRAPHE ?'); });
A(93,'Un orage éclate sur Le Havre',{p:'gris',sky:(g,r)=>{ darkCloud(g,248,28,6); lightning(g,262,36); }},(g,r,I)=>{ say(g,Q(g,r,20,175,{back:true}),'ORAGE SUR LE HAVRE !'); Q(g,r,40,175,{back:true}); });
A(94,'Un cerf-volant pris dans l\'auvent',{p:'gris'},(g,r,I)=>{ kite(g,I.x0+52,114,'#e23b2e'); say(g,Q(g,r,I.front,175,{h:28}),'MON CERF-VOLANT !'); sayCam(g,I,'JE LE DECROCHE !'); });
A(101,'Le 14 juillet, la Patrouille de France passe au-dessus de la plage',{p:'chaud',sky:(g,r)=>{
    const jets=[[200,14],[188,19],[212,19],[176,24],[224,24],[164,29],[236,29],[200,26]];
    const cs=['#2f5fd0','#ffffff','#d8312f'];
    jets.forEach(([x,y],i)=>{ g.globalAlpha=0.75; for(let k=0;k<90;k++) P(g,x+6+k*1.6,y+1+Math.sin(k/9)*0.6,1.8,1.6,cs[i%3]); g.globalAlpha=1;
      P(g,x,y,7,1.5,'#5a6a80'); P(g,x+2,y-1,3,1,'#5a6a80'); P(g,x+3,y+1.5,3,1,'#3f4c60'); P(g,x+6,y-1.5,1,1.5,'#5a6a80'); P(g,x,y+0.5,1,0.5,'#d8312f'); }); }},
  (g,r,I)=>{ for(let i=0;i<5;i++) Q(g,r,6+i*18,175,{back:true}); armUp(g,Q(g,r,I.cam+16,175,{h:28})); bubble(g,40,128,'LA PATROUILLE DE FRANCE !'); });
// H. Vues spéciales
A(95,'Vue drone : Camille au travail',{custom:(g,r)=>topView(g,r,false)},null);
A(96,'Vue drone de nuit, le 14 juillet',{custom:(g,r)=>{ topView(g,r,true); burst(g,90,24,18,'#ffd34e','#ff8a2a'); burst(g,200,30,22,'#ff5a7a','#ffffff'); }},null);
A(97,'Gros plan : Camille presse un citron',{custom:closeUp},null);
A(98,'Le drone livre un verre sur la plage',{stand:3,p:'chaud'},(g,r,I)=>{ P(g,I.x0+60,148,10,2,'#2b2b2b'); drone(g,190,58,true); pin(g,232,74); tiny(g,236,74,r); sayCam(g,I,'LIVRAISON EN COURS !'); });
A(99,'Vue depuis la mer',{custom:seaView},null);
A(100,'Fin de journée : Camille rentre en skate',{stand:null,cam:false,p:'soir'},(g,r,I)=>{ P(g,156,146,14,2,'#c9c9c9'); line(g,157,148,168,152,'#888'); camille(g,160,169); skateboard(g,151,173); motion(g,151,150,3); bubble(g,160,136,'A DEMAIN !'); });

// ---------- rendu progressif ----------
const grid=document.getElementById('galerie');
let k=0;
function next(){ if(k>=E.length) return; const e=E[k++];
  const f=document.createElement('figure'), c=document.createElement('canvas'); c.width=W*2; c.height=H*2;
  const g=c.getContext('2d'); const r=rng(e.n*97+13);
  try{ if(window.RENDER3D){ const ow=typeof RW!=='undefined'?RW:480, oh=typeof RH!=='undefined'?RH:270; c.width=ow; c.height=oh; const off=document.createElement('canvas'); off.width=ow; off.height=oh;
      window.RENDER3D(off.getContext('2d'),r,e); g.imageSmoothingEnabled=false; g.drawImage(off,0,0,c.width,c.height); }
    else { g.scale(2,2); let I=null; if(e.o.custom) e.o.custom(g,r); else I=base(g,r,e.o); if(e.d) e.d(g,r,I); if(I&&I.p.rain) rain(g,r,260); if(e.o.fog) fog(g); } }
  catch(err){ g.setTransform(1,0,0,1,0,0); P(g,0,0,200,20,'#d8312f'); g.fillStyle='#fff'; g.fillText('ERREUR '+e.n,4,14); console.error(e.n,err); }
  f.appendChild(c); const fc=document.createElement('figcaption'); fc.innerHTML='<b>'+e.n+'.</b> '+e.t; f.appendChild(fc); grid.appendChild(f);
  setTimeout(next,0); }
next();
