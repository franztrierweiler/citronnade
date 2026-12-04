// ================= primitives =================
const W=320,H=180,HZ=52,SH=74,BAL=98,PROM=111;
const P=(g,x,y,w,h,c)=>{ g.fillStyle=c; g.fillRect(x,y,w,h); };
function line(g,x0,y0,x1,y1,c){ g.fillStyle=c; const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*2)); for(let i=0;i<=n;i++) g.fillRect(Math.round((x0+(x1-x0)*i/n)*2)/2,Math.round((y0+(y1-y0)*i/n)*2)/2,1,1); }
function lineOld(g,x0,y0,x1,y1,c){ g.fillStyle=c; x0|=0;y0|=0;x1|=0;y1|=0;
  let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,e=dx+dy;
  for(;;){ g.fillRect(x0,y0,1,1); if(x0===x1&&y0===y1)break; const e2=2*e;
    if(e2>=dy){e+=dy;x0+=sx;} if(e2<=dx){e+=dx;y0+=sy;} } }
function disc(g,cx,cy,r,c){ g.fillStyle=c;
  for(let y=-r;y<=r;y+=0.5)for(let x=-r;x<=r;x+=0.5) if((x+0.25)*(x+0.25)+(y+0.25)*(y+0.25)<=r*r+r*0.5) g.fillRect(cx+x,cy+y,0.5,0.5); }
function rng(seed){ return ()=>{ seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const pick=(r,a)=>a[Math.floor(r()*a.length)];

// police 3×5
const F={A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',
F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',
K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'110101101101101',O:'010101101101010',
P:'110101110100100',Q:'010101101110011',R:'110101110101101',S:'011100010001110',T:'111010010010010',
U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',
Z:'111001010100111','0':'111101101101111','1':'010110010010111','2':'110001010100111','3':'110001010001110',
'4':'101101111001001','5':'111100110001110','6':'011100111101111','7':'111001010010010','8':'111101111101111',
'9':'111101111001110','.':'000000000000010',',':'000000000010100',':':'000010000010000','-':'000000111000000',
'°':'010101010000000','%':'101001010100101','/':'001001010100100','!':'010010010000010',"'":'010010000000000',
'€':'011110100110011','+':'000010111010000','(':'010100100100010',')':'010001001001010'};
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
function text(g,s,x,y,c){ for(const ch of norm(s)){ const m=F[ch]; if(m) for(let i=0;i<15;i++) if(m[i]==='1') P(g,x+i%3,y+(i/3|0),1,1,c); x+=4; } }
const textW=s=>s.length*4-1;
function hud(g,s){ P(g,2,2,textW(norm(s))+6,9,'rgba(0,0,0,0.65)'); text(g,s,5,4,'#ffffff'); }

// ================= petits objets =================
const WOOD='#b07a45',WOODD='#6b4423',WOODL='#d8a26a',GOLD='#d4af37',GOLDL='#fff2a8';
const NAME='CAMILLE',NAMEW=textW(NAME);
function lemon(g,x,y){ P(g,x,y,4,3,'#f5d614'); P(g,x+1,y-1,2,1,'#f5d614'); P(g,x+1,y+3,2,1,'#d1b10c'); P(g,x+1,y,1,1,'#fff59a'); P(g,x+4,y+1,1,1,'#b89b0a'); }
function lemonPile(g,x,y){ lemon(g,x,y); lemon(g,x+5,y); lemon(g,x+10,y); lemon(g,x+2,y-4); lemon(g,x+7,y-4); lemon(g,x+5,y-8); }
function cupStack(g,x,y,n){ for(let i=0;i<n;i++){ P(g,x,y-i*2-2,4,2,i%2?'#ececec':'#ffffff'); P(g,x,y-i*2-2,1,2,'#c8c8c8'); } }
function pitcher(g,x,y){ P(g,x,y-8,6,8,'#cfe8f5'); P(g,x+1,y-6,4,5,'#f7e36a'); P(g,x+6,y-6,2,1,'#cfe8f5'); P(g,x+7,y-6,1,4,'#cfe8f5'); P(g,x+6,y-3,2,1,'#cfe8f5'); P(g,x,y-8,6,1,'#9fc4d8'); }
function wheel(g,cx,cy,r,spokes){ disc(g,cx,cy,r,'#1c1c22'); disc(g,cx,cy,r-2,spokes?'#c8c8d0':'#5a5a66');
  if(spokes){ line(g,cx-r+2,cy,cx+r-2,cy,'#7a7a88'); line(g,cx,cy-r+2,cx,cy+r-2,'#7a7a88'); }
  P(g,cx-1,cy-1,2,2,GOLD); }
function awning(g,x,y,w,h,c1,c2,st,scallop,fringe){
  for(let i=0;i<w;i++) P(g,x+i,y,1,h,(Math.floor(i/st)%2)?c2:c1);
  P(g,x,y,w,1,'rgba(0,0,0,0.2)');
  if(scallop) for(let s=0;s<w;s+=st){ const c=(Math.floor(s/st)%2)?c2:c1, ww=Math.min(st,w-s);
    P(g,x+s,y+h,ww,1,c); P(g,x+s+1,y+h+1,Math.max(0,ww-2),1,c); if(st>4) P(g,x+s+2,y+h+2,Math.max(0,ww-4),1,c); }
  if(fringe) for(let i=0;i<w;i+=2) P(g,x+i,y+h+(scallop?3:0),1,2,GOLD); }
function bell(g,x,y){ P(g,x+1,y,2,1,'#8a6a1a'); P(g,x,y+1,4,3,GOLD); P(g,x-1,y+4,6,1,GOLD); P(g,x+1,y+5,2,1,'#8a6a1a'); P(g,x+1,y+1,1,2,GOLDL); }
function flag(g,px,top,poleH){ P(g,px,top,1,poleH,'#555'); P(g,px-1,top-1,3,1,GOLD);
  P(g,px+1,top,NAMEW+4,9,'#1f5ab0'); P(g,px+1,top+8,NAMEW+4,1,'#173f80'); text(g,NAME,px+3,top+2,'#ffffff'); }
function sign(g,x,y){ P(g,x,y,NAMEW+6,9,'#f0ead0'); P(g,x,y,NAMEW+6,1,WOODD); P(g,x,y+8,NAMEW+6,1,WOODD);
  P(g,x,y,1,9,WOODD); P(g,x+NAMEW+5,y,1,9,WOODD); text(g,NAME,x+3,y+2,'#8a3a1a'); }

// ================= Camille (sprite cam-anim, tenue d'été) =================
const CAM_PAL={ H:'#8a5a32',h:'#9b6a3c',B:'#8a5a32',b:'#5e3a1e',S:'#f2c7a5',s:'#d9a283',E:'#2a1a10',M:'#b0554a',
  J:'#f2c230',j:'#c99a10',O:'#e23b2e',W:'#ffffff',G:'#f2c7a5',P:'#3a6fc0',p:'#2f5aa0',K:'#ffffff',R:'#e23b2e',r:'#a8231b' };
const CAM_ROWS=['......HHHHH.......','....HHhhHHHHH.....','...HHhhHHHHHHH....','...HHHHHHHHHHHH...',
'..BBHHHHHHHHHHBB..','..BBBBBBBBBBBBBB..','..BBbBSSSSSSBbBB..','..BBbSSSSSSSSbBB..','..BBbSESSSSESbBB..',
'..BBbSSSSSSSSbBB..','..BbbSSSsSSSSbbB..','...BbSSSMMSSSbB...','...BB.SSSSSS.BB...','......jWWWWj......',
'....JJJJWWJJJJ....','...JJJJJJJJJJJJ...','..JJjJOOJJJJjJJ...','..JJjJOOJJJJjJ....','..JJjJJJJJJJjGG...',
'..JJjJJJJJJJGG....','..GG.JJJJJJJJ.....','..GG.JJJJJJJJ.....','..SS.PPPPPPPP.....','.....PPPPPPPP.....',
'.....PPP..PPP.....','.....SSS..SSS.....','.....SSS..SSS.....','.....SSS..SSS.....','.....KKK..KKK.....',
'....RRRR..RRRR....','....RrRR..RrRR....'];
function camille(g,cx,by){ const x=cx-9,y=by-CAM_ROWS.length;
  CAM_ROWS.forEach((row,j)=>[...row].forEach((ch,i)=>{ if(ch!=='.') P(g,x+i,y+j,1,1,CAM_PAL[ch]); })); }
function skateboard(g,x,by){ P(g,x,by-4,18,2,'#2b2b2b'); P(g,x-1,by-5,1,1,'#2b2b2b'); P(g,x+18,by-5,1,1,'#2b2b2b'); P(g,x+1,by-4,16,1,'#c8a878');
  disc(g,x+3,by-1,1,'#f0ead0'); disc(g,x+15,by-1,1,'#f0ead0'); }

// ================= passants =================
const SHIRTS=['#e23b2e','#3a7bd5','#f2b21a','#2e9d5a','#ffffff','#e87ab0','#7a4fb0','#f08a24','#1fb5b5'];
const PANTS=['#2b3046','#3a7bd5','#e8d3a0','#ffffff','#5a3a2a','#c0392b'];
const SKINS=['#f2c7a5','#e0ac85','#c68a5e','#8d5a3b','#f6d3b8'];
const HAIRS=['#2a1a10','#5e3a1e','#8a5a32','#d9b15a','#cfcfcf','#1a1a1a'];
function person(g,x,by,o){ const h=o.h, y0=by-h, sk=o.skin;
  const tH=Math.round(h*0.3), sH=Math.round(h*0.14), lH=h-9-tH-sH;
  P(g,x+2,y0+1,6,6,sk); P(g,x+2,y0,6,2,o.hair); P(g,x+2,y0+2,1,2,o.hair); P(g,x+7,y0+2,1,2,o.hair);
  if(o.long){ P(g,x+1,y0+2,1,6,o.hair); P(g,x+8,y0+2,1,6,o.hair); }
  if(o.back){ P(g,x+2,y0+1,6,5,o.hair); } else { P(g,x+3,y0+4,1,1,'#2a1a10'); P(g,x+6,y0+4,1,1,'#2a1a10');
    if(o.glasses){ P(g,x+3,y0+4,4,1,'#1a1a1a'); } }
  if(o.hat){ P(g,x,y0+1,10,1,'#e8d3a0'); P(g,x+2,y0-1,6,2,'#e8d3a0'); P(g,x+2,y0,6,1,'#c0392b'); }
  P(g,x+4,y0+7,2,1,sk);
  const y1=y0+8; P(g,x+1,y1,8,tH,o.shirt); P(g,x+1,y1+tH-1,8,1,'rgba(0,0,0,0.15)');
  P(g,x,y1,1,2,o.shirt); P(g,x+9,y1,1,2,o.shirt); P(g,x,y1+2,1,tH-2,sk); P(g,x+9,y1+2,1,tH-2,sk);
  const y2=y1+tH; if(o.dress){ P(g,x+1,y2,8,sH+2,o.shirt); } else P(g,x+2,y2,6,sH,o.pants);
  const y3=y2+sH, st=o.walk?1:0;
  P(g,x+2-st,y3,2,lH,sk); P(g,x+6+st,y3,2,lH,sk);
  P(g,x+1-st,y3+lH,3,1,'#3a2a1a'); P(g,x+6+st,y3+lH,3,1,'#3a2a1a');
  if(o.cup){ P(g,x+10,y1+tH-4,2,3,'#ffffff'); P(g,x+10,y1+tH-4,2,1,'#f7e36a'); }
  if(o.umbrella){ P(g,x+9,y0-6,1,tH+10,'#2b2b2b'); for(let i=0;i<5;i++) P(g,x+2-i+2,y0-10+i,8+2*i-2,1,'#2b3046'); } }
function rndPerson(r,extra){ const kid=r()<0.25; return Object.assign({ h: kid?28+Math.floor(r()*4):40+Math.floor(r()*7),
  skin:pick(r,SKINS), hair:pick(r,HAIRS), shirt:pick(r,SHIRTS), pants:pick(r,PANTS), hat:r()<0.3, glasses:r()<0.3,
  long:r()<0.35, dress:r()<0.15, walk:r()<0.5 }, extra||{}); }
function tiny(g,x,y,r){ P(g,x,y,2,2,pick(r,SKINS)); P(g,x,y+2,2,3,pick(r,SHIRTS)); P(g,x,y+5,1,2,pick(r,SKINS)); P(g,x+1,y+5,1,2,pick(r,SKINS)); }
function parasol(g,x,y,c){ P(g,x+4,y,1,9,'#ffffff'); for(let i=0;i<4;i++) P(g,x+3-i,y+i,3+2*i,1,(i%2)?'#ffffff':c); P(g,x,y+4,9,1,c); }
function towel(g,x,y,c){ P(g,x,y,8,3,c); P(g,x,y+1,8,1,'#ffffff'); }

// ================= paysage =================
function sky(g,cols){ const gr=g.createLinearGradient(0,0,0,HZ); cols.forEach((c,i)=>gr.addColorStop(i/(cols.length-1),c)); g.fillStyle=gr; g.fillRect(0,0,W,HZ); }
function sun(g,x,y,r){ g.globalAlpha=0.35; disc(g,x,y,r+5,'#fffbe0'); g.globalAlpha=1; disc(g,x,y,r,'#fff3a0'); disc(g,x,y,r-3,'#ffffff'); }
function cumulus(g,x,y,s){ const sh='#d6e2ec';
  [[0,1,s],[s+1,1-Math.round(s*0.6),Math.round(s*1.3)],[2*s+3,1,s],[3*s+3,2,Math.round(s*0.7)]].forEach(([dx,dy,rr])=>disc(g,x+dx,y+dy,rr,sh));
  [[0,0,s],[s+1,-Math.round(s*0.6),Math.round(s*1.3)],[2*s+3,0,s],[3*s+3,1,Math.round(s*0.7)]].forEach(([dx,dy,rr])=>disc(g,x+dx,y+dy,rr,'#ffffff')); }
function cirrus(g,x,y,len,c){ for(let i=0;i<len;i++){ P(g,x+i,y+Math.round(Math.sin(i/7)*1.5),1,1,c); if(i%3) P(g,x+i+3,y+2+Math.round(Math.sin(i/5)),1,1,c); } }
function overcast(g,r,cols){ for(let k=0;k<cols.length;k++){ const base=8+k*14; for(let x=0;x<W;x++){ const hh=8+Math.round(4*Math.sin(x/9+k*2)+2*Math.sin(x/4+k)); P(g,x,base,1,hh,cols[k]); } } }
function havre(g,c){ g.save(); g.translate(W-120,0); P(g,0,HZ-2,120,2,c); P(g,0,HZ-3,70,1,c);
  [14,22,30,46].forEach(x=>{ P(g,x,HZ-10,1,8,c); P(g,x-3,HZ-10,6,1,c); P(g,x+2,HZ-9,1,2,c); });
  P(g,84,HZ-12,2,10,c); P(g,90,HZ-9,2,7,c); P(g,60,HZ-5,14,3,c); g.restore(); }
function sea(g,r,cols,hl){ const b=[HZ,HZ+3,HZ+9,HZ+15,SH];
  const gr=g.createLinearGradient(0,HZ,0,SH); cols.forEach((c,i)=>gr.addColorStop(i/(cols.length-1),c)); g.fillStyle=gr; g.fillRect(0,HZ,W,SH-HZ);
  for(let k=0;k<170;k++){ const y=HZ+2+Math.floor(r()*(SH-HZ-3)); const len=1+Math.floor(r()*(1+(y-HZ)/6)); P(g,Math.floor(r()*W*2)/2,y+(r()<0.5?0.5:0),len,0.5,hl); }
  for(let x=0;x<W;x++){ const y=SH-1+((x>>2)%3===0?1:0); P(g,x,y,1,1,'#f4f8fa'); if(r()<0.45) P(g,x,y+1,1,1,'#f4f8fa'); } }
function beach(g,r,sand,wet,speck){ P(g,0,SH+1,W,4,wet); P(g,0,SH+5,W,PROM-SH-5,sand);
  for(let k=0;k<300;k++) P(g,Math.floor(r()*W),SH+5+Math.floor(r()*(BAL-SH-5)),1,1,speck); }
function cliffs(g,c,top,streak){ for(let x=0;x<58;x++){ const t=Math.round(SH-(58-x)/58*(SH-34)+Math.sin(x/3)*1.5);
  P(g,x,t,1,SH+8-t,c); P(g,x,t,1,2,top); if(x%5===0) P(g,x,t+4,1,SH-t,streak); } }
const CAB_COLS=['#3a7bd5','#e23b2e','#2e9d5a','#f2b21a','#1fb5b5','#7a4fb0'];
function cabin(g,x,col,open){ const y=BAL-18;
  P(g,x,y,14,18,'#f4f1ea'); for(let i=x+1;i<x+14;i+=3) P(g,i,y,1,18,'#ddd8cc'); P(g,x+13,y,1,18,'#c8c2b4');
  for(let i=0;i<7;i++) P(g,x-1+i,y-1-i,16-2*i,1,i===0?'rgba(0,0,0,0.25)':col);
  for(let i=1;i<7;i++) P(g,x-1+i,y-1-i,16-2*i,1,col);
  P(g,x+4,y+5,6,13,col); if(open){ P(g,x+5,y+6,4,12,'#3a2a1a'); P(g,x+10,y+5,3,13,col); } else { P(g,x+4,y+5,6,1,'rgba(0,0,0,0.2)'); P(g,x+8,y+11,1,1,GOLD); }
  P(g,x+6,y+1,2,2,'#ffffff'); }
function cabinRow(g,openRate,r){ for(let i=0;i<14;i++) cabin(g,64+i*18,CAB_COLS[i%6],r()<openRate); }
function digue(g){ const c1='#ece8dc',c2='#c9c3b3';
  P(g,0,BAL,W,3,c1); P(g,0,BAL+3,W,1,c2);
  for(let x=1;x<W;x+=5){ P(g,x,BAL+4,3,1,c1); P(g,x+1,BAL+5,1,2,c1); P(g,x,BAL+7,3,2,c1); P(g,x+1,BAL+9,1,1,c1); P(g,x+2,BAL+7,1,2,c2); }
  P(g,0,BAL+10,W,3,c1); P(g,0,BAL+12,W,1,c2);
  P(g,0,PROM,W,H-PROM,'#d3cab6');
  const rows=[[PROM,5,10],[PROM+5,6,12],[PROM+11,7,15],[PROM+18,8,18],[PROM+26,10,22],[PROM+36,12,26],[PROM+48,14,30],[PROM+62,H-PROM-62,36]];
  rows.forEach(([y,h,s],k)=>{ P(g,0,y,W,1,'#bdb39c'); for(let x=(k%2)*s/2;x<W;x+=s) P(g,x|0,y,1,h,'#bdb39c'); }); }
function lamp(g,x,lit){ P(g,x,104,2,66,'#1f3b2e'); P(g,x-1,166,4,6,'#1f3b2e'); P(g,x-2,98,6,1,'#1f3b2e');
  P(g,x-2,99,6,6,lit?'#ffe58a':'#cfe3e8'); P(g,x-2,99,1,6,'#1f3b2e'); P(g,x+3,99,1,6,'#1f3b2e'); P(g,x-1,97,4,1,'#1f3b2e'); P(g,x,95,2,2,'#1f3b2e'); }
function lampGlow(g,x){ g.globalAlpha=0.22; disc(g,x+1,102,16,'#ffd86b'); g.globalAlpha=0.35; disc(g,x+1,102,8,'#ffe9a0'); g.globalAlpha=1; P(g,x-1,100,4,4,'#fff6c8'); }
function bench(g,x){ P(g,x,152,24,2,'#2e6b3e'); P(g,x,156,24,1,'#2e6b3e'); P(g,x,160,24,2,'#2e6b3e'); P(g,x+1,162,2,8,'#1f3b2e'); P(g,x+21,162,2,8,'#1f3b2e'); }
// bateaux
function cargo(g,x,y){ P(g,x,y-4,46,4,'#1c1c22'); P(g,x-2,y-4,2,2,'#1c1c22'); P(g,x,y-1,46,1,'#8a2b2b');
  const cc=['#c0392b','#2e86c1','#f1c40f','#27ae60','#e67e22','#8e44ad'];
  for(let i=0;i<8;i++){ P(g,x+3+i*4,y-7,4,3,cc[i%6]); if(i%3) P(g,x+3+i*4,y-10,4,3,cc[(i+3)%6]); }
  P(g,x+37,y-12,6,8,'#f4f4f4'); P(g,x+38,y-10,4,1,'#2b3046'); P(g,x+39,y-15,2,3,'#c0392b'); }
function sailboat(g,x,y,sail){ P(g,x,y-2,10,2,'#ffffff'); P(g,x+1,y,8,1,'#3a5a7a'); P(g,x+4,y-14,1,12,'#555');
  for(let i=0;i<12;i++) P(g,x+5,y-14+i,Math.floor(i*0.45)+1,1,sail||'#ffffff');
  for(let i=0;i<9;i++) P(g,x+4-Math.floor(i*0.4),y-11+i,Math.floor(i*0.4),1,'#eeeeee'); }
function ferry(g,x,y){ P(g,x,y-5,34,5,'#ffffff'); P(g,x-2,y-5,2,3,'#ffffff'); P(g,x,y-2,34,1,'#1f5ab0'); P(g,x+6,y-9,22,4,'#ffffff');
  P(g,x+10,y-12,12,3,'#ffffff'); for(let i=0;i<7;i++) P(g,x+8+i*3,y-8,1,1,'#2b3046'); P(g,x+20,y-15,3,3,'#d8312f'); }
function plane(g,x,y){ P(g,x,y,16,3,'#ffffff'); P(g,x,y+1,16,1,'#d8312f'); P(g,x-1,y+1,1,1,'#ffffff'); P(g,x-2,y-2,1,7,'#aaaaaa');
  P(g,x+5,y-1,4,1,'#d8312f'); P(g,x+5,y+3,4,1,'#d8312f'); P(g,x+14,y-3,2,3,'#d8312f'); P(g,x+3,y,2,1,'#5aa8e8'); }
function banner(g,x,y,s){ const w=textW(norm(s))+8; line(g,x-10,y+1,x,y+4,'#555'); P(g,x,y,w,9,'#ffffff'); P(g,x,y,w,1,'#d8312f'); P(g,x,y+8,w,1,'#d8312f');
  for(let k=0;k<w;k+=6) P(g,x+k,y+9,3,1,'rgba(0,0,0,0.15)'); text(g,s,x+4,y+2,'#d8312f'); }
function rain(g,r,n){ g.globalAlpha=0.7; for(let k=0;k<n;k++){ const x=Math.floor(r()*W),y=Math.floor(r()*H); P(g,x,y,1,2,'#d4dce6'); P(g,x-1,y+2,1,2,'#d4dce6'); } g.globalAlpha=1; }
function puddle(g,x,y,w){ P(g,x+2,y,w-4,1,'#9aa3ad'); P(g,x,y+1,w,2,'#9aa3ad'); P(g,x+2,y+3,w-4,1,'#9aa3ad'); P(g,x+3,y+1,w/3|0,1,'#c8d2dc'); }
function burst(g,cx,cy,rad,c1,c2){ for(let k=0;k<22;k++){ const a=k/22*Math.PI*2;
    for(let d=rad*0.3; d<=rad; d+=2){ const q=d/rad, x=Math.round(cx+Math.cos(a)*d), y=Math.round(cy+Math.sin(a)*d*0.9+q*q*5); P(g,x,y,1,1,q>0.75?c2:c1); } }
  P(g,cx-1,cy-1,3,3,'#ffffff'); }
function trail(g,x,y0,y1,c){ for(let y=y0;y>y1;y-=3) P(g,x+((y>>2)%2),y,1,1,c); }

// ================= stands (coordonnées locales, sol à gy) =================
// sacs de matières premières posés au sol (tables basiques)
function sacks(g,x,gy){ // citrons en filet, sucre, gobelets
  P(g,x,gy-8,9,8,'#e0a020'); for(let i=0;i<9;i+=2) P(g,x+i,gy-8,0.6,8,'#b07810'); for(let k=0;k<4;k++) P(g,x+1+k*2,gy-6+(k%2)*2,1.5,1.5,'#f5d614'); P(g,x+3,gy-10,3,2,'#b07810');
  P(g,x+11,gy-9,10,9,'#f4efe0'); P(g,x+11,gy-9,10,1,'#d8d0bc'); P(g,x+14,gy-11,4,2,'#d8d0bc'); text(g,'SUCRE',x+11.5,gy-6,'#5a4a30');
  P(g,x+23,gy-7,6,7,'#cfe3ee'); for(let k=0;k<3;k++) P(g,x+23.5,gy-6.5+k*2,5,1,'#ffffff'); }
function stand0(g){ P(g,4,40,40,3,'#d6d6d6'); P(g,4,42,40,1,'#9a9a9a');
  line(g,8,43,38,57,'#7a7a88'); line(g,40,43,10,57,'#7a7a88');
  P(g,50,46,10,2,'#3a7bd5'); P(g,58,34,2,12,'#3a7bd5'); P(g,50,48,1,10,'#555'); P(g,59,48,1,10,'#555');
  lemonPile(g,7,36); cupStack(g,26,40,5); P(g,32,37,6,3,'#e8f4fa'); P(g,34,35,2,2,'#e8f4fa');
  sacks(g,9,58); P(g,10,44,30,9,'#c9a26a'); P(g,10,44,30,1,'#a8824a'); text(g,'CITRON',13,46,'#3a2a1a'); }
function stand2(g){ P(g,5,14,2,22,'#777'); P(g,69,14,2,22,'#777');
  awning(g,0,8,76,6,'#f4d03f','#ffffff',6,false,false);
  P(g,4,36,68,3,WOOD); P(g,4,36,68,1,WOODL); P(g,6,39,64,13,WOOD); P(g,6,39,64,1,WOODD);
  for(let x=10;x<70;x+=10) P(g,x,41,1,9,WOODD);
  wheel(g,12,54,4,false); wheel(g,64,54,4,false);
  lemonPile(g,8,32); pitcher(g,30,36); cupStack(g,42,36,6); cupStack(g,48,36,6); }
function stand4(g){ const gy=82, MAH='#7a3b1e', MAHL='#a0582e', MAHD='#4e2412';
  flag(g,63,1,12);
  for(let x=28;x<=100;x++){ const t=(x-64)/36, top=24-Math.round(11*Math.sqrt(Math.max(0,1-t*t))); P(g,x,top,1,24-top,MAH); P(g,x,top,1,1,GOLD); }
  P(g,28,24,73,1,GOLD);
  disc(g,64,19,3,'#f5d614'); P(g,63,18,1,1,GOLDL); P(g,66,15,2,1,'#2e9d5a'); P(g,67,14,1,1,'#2e9d5a');
  [[46,18],[78,18]].forEach(([x,y])=>{ P(g,x,y,4,1,GOLD); P(g,x+3,y-2,1,2,GOLD); P(g,x+1,y-2,2,1,GOLD); P(g,x,y+1,1,2,GOLD); P(g,x,y+3,4,1,GOLD); P(g,x+5,y+1,1,1,GOLDL); });
  P(g,22,24,85,1,'#1f6b3e'); awning(g,22,25,85,6,'#d8312f','#ffffff',6,true,true);
  disc(g,23,23,2,GOLD); disc(g,105,23,2,GOLD);
  [25,101].forEach(x=>{ for(let y=33;y<52;y++){ const k=(y-33)%6, w=(k===2||k===3)?4:2; P(g,x+1-(w>2?1:0),y,w,1,k===0?GOLD:(k===2?MAHL:MAH)); } });
  for(let x=28;x<=100;x+=2){ const t=(x-64)/36, y=Math.round(37+5*(1-t*t)); P(g,x,y,1,1,'#2e6b3e'); if(x%8===0){ P(g,x-1,y+1,3,2,'#f5d614'); P(g,x,y+3,1,1,'#d1b10c'); } }
  P(g,27,40,6,1,'#2b2b2b'); P(g,32,40,1,2,'#2b2b2b'); bell(g,31,42);
  P(g,22,52,85,3,MAH); P(g,22,52,85,1,MAHL); P(g,22,54,85,1,GOLD);
  [[4,18],[107,18]].forEach(([x,w])=>{ P(g,x,52,w,2,MAH); P(g,x,52,w,1,MAHL); P(g,x,53,w,1,GOLD);
    const inner=x<22?22:107, outer=x<22?x+3:x+w-4; line(g,inner,64,outer,54,MAHD); disc(g,x<22?inner-3:inner+3,60,1,GOLD);
    cupStack(g,x+3,52,5); cupStack(g,x+8,52,5); pitcher(g,x+12,52);
    P(g,x+1,gy-7,w-2,7,'#c79a52'); for(let i=x+1;i<x+w-1;i+=2) P(g,i,gy-7,1,7,'#a07a3a'); lemon(g,x+3,gy-10); lemon(g,x+9,gy-10); });
  P(g,22,55,85,5,'#ffffff');
  for(let x=22;x<107;x+=4){ P(g,x+1,60,2,1,'#ffffff'); P(g,x+2,61,1,1,'#ffffff'); P(g,x+1,57,1,1,'#d8e6f0'); P(g,x+3,58,1,1,'#d8e6f0'); }
  P(g,24,61,81,11,MAH);
  [[26,18],[46,37],[86,17]].forEach(([x,w])=>{ P(g,x,62,w,9,MAHD); P(g,x+1,63,w-2,7,MAHL); P(g,x+2,64,w-4,5,MAH); });
  lemon(g,33,65); lemon(g,92,65); sign(g,48,62);
  P(g,22,72,85,2,MAHD); P(g,22,72,85,1,GOLD);
  wheel(g,36,gy-4,4,true); wheel(g,92,gy-4,4,true); wheel(g,28,gy-5,5,true); wheel(g,100,gy-5,5,true);
  P(g,30,50,16,2,GOLD); lemonPile(g,31,46);
  pitcher(g,52,52); pitcher(g,60,52); cupStack(g,74,52,6); cupStack(g,80,52,6); cupStack(g,86,52,6); }
function ring(g,cx,cy,r0,r1,c){ g.fillStyle=c; for(let y=-r1;y<=r1;y+=0.5) for(let x=-r1;x<=r1;x+=0.5){ const d=Math.hypot(x+0.25,y+0.25); if(d<=r1&&d>r0) g.fillRect(cx+x,cy+y,0.5,0.5); } }
function arcRing(g,cx,cy,r0,r1,c){ g.fillStyle=c; for(let y=-r1;y<=0;y+=0.5) for(let x=-r1;x<=r1;x+=0.5){ const d=Math.hypot(x+0.25,y+0.25); if(d<=r1&&d>r0) g.fillRect(cx+x,cy+y,0.5,0.5); } }
function thin(g,x0,y0,x1,y1,c){ g.fillStyle=c; const n=Math.ceil(Math.hypot(x1-x0,y1-y0)*2); for(let i=0;i<=n;i++) g.fillRect(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,0.5,0.5); }
function spokeWheel(g,cx,cy,r){ ring(g,cx,cy,r-1.5,r,'#1c1c22'); ring(g,cx,cy,r-2,r-1.5,'#eeeae0'); ring(g,cx,cy,r-3,r-2,'#b8bcc8');
  for(let k=0;k<16;k++){ const a=k/16*Math.PI*2; thin(g,cx,cy,cx+Math.cos(a)*(r-3),cy+Math.sin(a)*(r-3),'#d8dce4'); }
  disc(g,cx,cy,1.5,GOLD); }
function stand5(g){ const gy=90, GR='#1f5a46', GRL='#2f7a5f', GRD='#143d30', MAH='#7a3b1e';
  // --- arrière : garde-boue, porte-bagages, panier, roue arrière ---
  const rx=130, ry=gy-9;
  spokeWheel(g,rx,ry,9); arcRing(g,rx,ry,9.5,11,GR); thin(g,rx-11,ry,rx-11,ry+1,GR);
  P(g,118,64,24,1.5,'#2b2b2b'); thin(g,140,65,rx,ry,'#2b2b2b'); thin(g,120,65,rx,ry,'#2b2b2b');
  P(g,121,54,18,10,'#c79a52'); for(let x=121;x<139;x+=2) P(g,x,54,1,10,'#a07a3a'); for(let y=56;y<64;y+=3) P(g,121,y,18,0.5,'#8a6a2a');
  P(g,120,53,20,1.5,'#8a6a2a'); lemon(g,123,50); lemon(g,128,49); lemon(g,133,50);
  // --- cadre ---
  const bb=[112,80];
  [[88,70,bb[0],bb[1]],[88,56,112,57],[112,57,bb[0],bb[1]],[bb[0],bb[1],rx,ry],[112,57,rx,ry]].forEach(([a,b,c,d])=>{ line(g,a,b,c,d,GR); thin(g,a,b-0.5,c,d-0.5,GOLD); });
  line(g,112,57,112,50,'#2b2b2b');
  ring(g,bb[0],bb[1],1.5,3.5,GOLD); thin(g,bb[0],bb[1]+3,rx,ry+1,'#555'); thin(g,bb[0],bb[1]-3,rx,ry-1,'#555');
  P(g,108,85,6,1.5,'#2b2b2b'); thin(g,bb[0],bb[1],110,85,'#888');
  // selle cuir à ressorts
  P(g,106,47,13,3,'#6b3a1e'); P(g,106,47,13,1,'#8a5a32'); P(g,104,48,3,2,'#6b3a1e');
  for(let x=109;x<117;x+=3){ thin(g,x,50,x+1,52,'#c8c8d0'); }
  // --- batterie (presse électrique) sous la selle ---
  P(g,94,72,12,8,'#2b2b2b'); P(g,94,72,12,1,'#555'); line(g,101,73,98,76,'#f5d614'); line(g,98,76,101,76,'#f5d614'); line(g,101,76,98,79,'#f5d614');
  // --- roues avant ---
  spokeWheel(g,30,ry,9); spokeWheel(g,74,ry,9);
  // --- caisson laqué ---
  P(g,18,49,70,26,GR); P(g,18,49,70,1.5,GRL); P(g,18,73,70,2,GRD);
  P(g,20,51,66,0.5,GOLD); P(g,20,71.5,66,0.5,GOLD); P(g,20,51,0.5,21,GOLD); P(g,85.5,51,0.5,21,GOLD);
  [[23,53,14],[69,53,14]].forEach(([x,y,w])=>{ P(g,x,y,w,16,GRD); P(g,x+0.5,y+0.5,w-1,15,GR); P(g,x+1,y+1,w-2,0.5,GOLD); P(g,x+1,y+14.5,w-2,0.5,GOLD);
    disc(g,x+w/2,y+8,4,'#f4efe0'); disc(g,x+w/2,y+8,3,'#f5d614'); disc(g,x+w/2,y+8,1.5,'#fff59a'); P(g,x+w/2+1,y+3,2,1,'#2e9d5a'); });
  sign(g,39,57);
  [[18,49],[86,49],[18,73],[86,73]].forEach(([x,y])=>P(g,x,y,2,2,GOLD));
  disc(g,15,58,3.5,'#c8c8d0'); disc(g,15,58,2.5,'#fff6c8'); P(g,17,57,2,2,'#c8c8d0');
  // --- plateau, nappe et étalage ---
  P(g,16,45,74,2,MAH); P(g,16,45,74,0.5,'#a0582e'); P(g,16,46.5,74,0.5,GOLD);
  for(let x=16;x<90;x+=1) P(g,x,47,1,2,((x>>1)%2)?'#ffffff':'#7fb0e0');
  for(let x=16;x<90;x+=3){ P(g,x+0.5,49,2,0.5,'#ffffff'); P(g,x+1,49.5,1,0.5,'#ffffff'); }
  // fontaine à citronnade
  P(g,42,26,13,19,'#dff1fb'); P(g,43,29,11,15,'#f7e36a'); P(g,43,29,1.5,15,'#fff6b0');
  disc(g,47,34,2,'#f5d614'); disc(g,47,34,1,'#fff59a'); disc(g,51,39,2,'#f5d614'); disc(g,51,39,1,'#fff59a');
  P(g,41,24,15,2,GOLD); P(g,46,22,5,2,GOLD); P(g,47,44,3,1,GOLD); P(g,48,45,1,1,GOLD);
  // coupe dorée et verres de luxe
  P(g,22,43,14,2,GOLD); P(g,25,45,8,0.5,'#8a6a1a'); lemonPile(g,23,39);
  for(let i=0;i<4;i++) for(let j=0;j<=i;j++){ const x=60+i*4-j*2+ (3-i)*0, y=44-(3-i)*0- j*0; }
  [[60,44],[64,44],[68,44],[72,44],[62,39],[66,39],[70,39],[64,34],[68,34]].forEach(([x,y])=>{ P(g,x,y-5,3,5,'#dff1fb'); P(g,x+0.5,y-3.5,2,3,'#f7e36a'); P(g,x,y-5,3,0.5,'#a8cfe6'); });
  // --- montants torsadés ---
  [20,84].forEach(x=>{ for(let y=17;y<45;y++) { P(g,x,y,1.5,1,(y%2)?GOLD:'#8a6a1a'); P(g,x+((y%2)?0.5:0),y,1,0.5,GOLDL); } disc(g,x+0.75,16,1.5,GOLD); });
  // --- fronton, auvent, drapeau ---
  for(let x=34;x<=70;x+=0.5){ const t=(x-52)/18, top=11-Math.round(8*Math.sqrt(Math.max(0,1-t*t))*2)/2; P(g,x,top,0.5,11-top,GR); P(g,x,top,0.5,0.5,GOLD); }
  disc(g,52,6,2.5,'#f5d614'); disc(g,52,6,1.2,'#fff59a');
  P(g,14,11,76,0.5,GOLD);
  awning(g,14,11,76,6,'#d8312f','#ffffff',4,true,true);
  flag(g,86,-8,19);
  // --- guidon, sonnette, klaxon ---
  line(g,88,45,92,37,'#2b2b2b'); thin(g,92,37,101,36,'#2b2b2b'); thin(g,92,37.5,101,36.5,'#2b2b2b'); P(g,100,35.5,3,1.5,'#3a2a1a');
  bell(g,93,32);
  disc(g,104,32,2.5,'#d8312f'); disc(g,103.5,31.5,1,'#ff8080'); thin(g,101.5,32,96,30,GOLD); thin(g,101.5,32.5,96,30.5,GOLD);
  P(g,94,28.5,2,4,GOLD); P(g,93.5,28,1,5,'#8a6a1a');
  // --- rallonge avant rabattable ---
  P(g,-6,44,23,2,MAH); P(g,-6,44,23,0.5,'#a0582e'); thin(g,18,56,-2,46,GOLD); thin(g,18,57,0,46,GOLD);
  cupStack(g,-4,44,5); cupStack(g,1,44,5); pitcher(g,7,44); }
function triLights(g,ox,oy){ const lc=['#ff5050','#ffe050','#50ff80','#50a0ff'];
  for(let x=14,i=0;x<90;x+=3,i++){ P(g,ox+x,oy+21.5,1,1,lc[i%4]); g.globalAlpha=0.35; disc(g,ox+x+0.5,oy+22,1.5,lc[i%4]); g.globalAlpha=1; } }
function at(g,fn,x,groundY,localGround){ g.save(); g.translate(x,groundY-localGround); fn(g); g.restore(); }

