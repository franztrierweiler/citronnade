// Personnages dessinés plus finement (demi-pixel, formes arrondies), mêmes encombrements que les sprites
// pixel art de moteur.js : 10 px de large, o.h px de haut, pieds en (x, by). Ce fichier se charge après
// moteur.js et remplace person() et camille().
function shade(hex,k){ const n=parseInt(hex.slice(1),16); const f=v=>Math.max(0,Math.min(255,Math.round(v*k)));
  return '#'+[f(n>>16),f((n>>8)&255),f(n&255)].map(v=>v.toString(16).padStart(2,'0')).join(''); }
function ell(g,cx,cy,rx,ry,c){ g.fillStyle=c; g.beginPath(); g.ellipse(cx,cy,rx,ry,0,0,Math.PI*2); g.fill(); }
function poly(g,pts,c){ g.fillStyle=c; g.beginPath(); g.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) g.lineTo(pts[i][0],pts[i][1]); g.closePath(); g.fill(); }
function rrect(g,x,y,w,h,r,c){ g.fillStyle=c; g.beginPath(); g.roundRect(x,y,w,h,r); g.fill(); }

function face(g,cx,cy,o,smile){ const sk=o.skin;
  ell(g,cx-2.55,cy+0.2,0.55,0.75,shade(sk,0.92)); ell(g,cx+2.55,cy+0.2,0.55,0.75,shade(sk,0.92));
  ell(g,cx,cy,2.45,2.65,sk);
  if(o.back) return;
  if(!o.noBlush){ ell(g,cx-1.6,cy+1.0,0.55,0.35,'rgba(230,110,110,0.35)'); ell(g,cx+1.6,cy+1.0,0.55,0.35,'rgba(230,110,110,0.35)'); }
  if(o.glasses){ rrect(g,cx-2.0,cy-0.55,1.6,1.0,0.3,'#1a1a1a'); rrect(g,cx+0.4,cy-0.55,1.6,1.0,0.3,'#1a1a1a'); P(g,cx-0.4,cy-0.25,0.8,0.25,'#1a1a1a'); }
  else { ell(g,cx-1.0,cy-0.05,0.5,0.42,'#ffffff'); ell(g,cx+1.0,cy-0.05,0.5,0.42,'#ffffff');
    ell(g,cx-0.95,cy,0.3,0.32,'#3a2414'); ell(g,cx+1.05,cy,0.3,0.32,'#3a2414');
    const eb=o.thickBrows?0.4:0.25; P(g,cx-1.55,cy-0.9,1.1,eb,shade(o.hair,0.8)); P(g,cx+0.45,cy-0.9,1.1,eb,shade(o.hair,0.8)); }
  P(g,cx-0.15,cy+0.45,0.35,0.55,shade(sk,0.85));
  if(smile){ g.strokeStyle='#8a3a2a'; g.lineWidth=0.3; g.beginPath(); g.arc(cx,cy+0.9,0.75,0.2,Math.PI-0.2); g.stroke(); }
  else P(g,cx-0.55,cy+1.45,1.1,0.3,'#9a4a3a'); }

function person(g,x,by,o){ const h=o.h, y0=by-h, sk=o.skin, cx=x+5, hy=y0+3.1;
  const tH=Math.round(h*0.3), sH=Math.round(h*0.14), y1=y0+6.3, y2=y1+tH, y3=y2+sH, st=o.walk?0.9:0;
  // jambes et chaussures
  poly(g,[[x+2.6-st,y3],[x+4.6-st,y3],[x+4.2-st,by-1],[x+3.0-st,by-1]],sk);
  poly(g,[[x+5.4+st,y3],[x+7.4+st,y3],[x+7.0+st,by-1],[x+5.8+st,by-1]],sk);
  P(g,x+4.0-st,y3,0.5,by-1-y3,shade(sk,0.9));
  rrect(g,x+2.2-st,by-1.3,2.8,1.3,0.6,'#3a2a1a'); rrect(g,x+5.4+st,by-1.3,2.8,1.3,0.6,'#3a2a1a');
  P(g,x+2.3-st,by-0.35,2.6,0.3,'#e8e8e8'); P(g,x+5.5+st,by-0.35,2.6,0.3,'#e8e8e8');
  // short / jupe
  if(o.dress) poly(g,[[x+2.2,y2-0.5],[x+7.8,y2-0.5],[x+8.8,y3+1.5],[x+1.2,y3+1.5]],o.shirt);
  else { rrect(g,x+2.2,y2-0.3,5.6,sH+0.3,0.5,o.pants); P(g,x+4.9,y2+sH*0.4,0.3,sH*0.6,shade(o.pants,0.75)); P(g,x+2.2,y2-0.3,5.6,0.5,shade(o.pants,0.8)); }
  // bras
  const armTop=y1+1.5, armBot=y1+tH+0.8;
  poly(g,[[x+0.9,armTop],[x+2.1,armTop],[x+1.7,armBot],[x+0.5,armBot]],sk); ell(g,x+1.1,armBot+0.3,0.75,0.8,sk);
  poly(g,[[x+7.9,armTop],[x+9.1,armTop],[x+9.5,armBot],[x+8.3,armBot]],sk); ell(g,x+8.9,armBot+0.3,0.75,0.8,sk);
  // torse
  poly(g,[[x+1.6,y1+0.4],[x+8.4,y1+0.4],[x+8.0,y2+0.2],[x+2.0,y2+0.2]],o.shirt);
  rrect(g,x+0.6,y1+0.3,2.0,2.4,0.8,o.shirt); rrect(g,x+7.4,y1+0.3,2.0,2.4,0.8,o.shirt);
  poly(g,[[x+7.2,y1+0.6],[x+8.4,y1+0.4],[x+8.0,y2+0.2],[x+6.9,y2+0.2]],shade(o.shirt,0.88));
  if(!o.back) poly(g,[[x+4.1,y1+0.3],[x+5.9,y1+0.3],[x+5,y1+1.6]],sk);
  // cou et tête
  P(g,cx-0.7,y0+5.3,1.4,1.3,shade(sk,0.9));
  ell(g,cx,hy-0.5,2.85,2.6,o.hair);
  if(o.long){ rrect(g,cx-3.1,hy-1,1.6,6.2,0.8,o.hair); rrect(g,cx+1.5,hy-1,1.6,6.2,0.8,o.hair); }
  face(g,cx,hy+0.2,o,false);
  if(!o.back){ poly(g,[[cx-2.6,hy-0.6],[cx-2.2,hy-2.4],[cx+2.2,hy-2.4],[cx+2.7,hy-0.6],[cx+1.2,hy-1.5],[cx-0.8,hy-1.0]],o.hair); }
  else ell(g,cx,hy+0.3,2.6,2.7,o.hair);
  if(o.hat){ ell(g,cx,hy-1.9,4.6,0.9,'#e8d3a0'); rrect(g,cx-2.3,hy-4.2,4.6,2.4,1.0,'#e8d3a0'); P(g,cx-2.3,hy-2.6,4.6,0.6,'#c0392b'); }
  if(o.cup){ rrect(g,x+9.4,armBot-2.2,1.6,2.2,0.3,'#ffffff'); P(g,x+9.5,armBot-2.2,1.4,0.6,'#f7e36a'); }
  if(o.umbrella){ P(g,x+9.2,y0-5,0.4,tH+9,'#2b2b2b'); g.fillStyle='#2b3046'; g.beginPath(); g.arc(cx+1,y0-4,6.5,Math.PI,0); g.fill();
    g.fillStyle='#3a4466'; g.beginPath(); g.arc(cx+1,y0-4,6.5,Math.PI*1.33,Math.PI*1.66); g.lineTo(cx+1,y0-4); g.fill(); } }

// Camille, un garçon de 8 ans : cheveux châtains ondulés mi-longs (à hauteur de la mâchoire), t-shirt jaune à logo rouge,
// short en jean, baskets rouges.
function camille(g,cx,by){ const h=31, y0=by-h, sk='#f2c7a5', hair='#8a5a32', hy=y0+4.4, x=cx-5;
  const y1=y0+8.6, y2=y1+8, y3=y2+4;
  // jambes, chaussettes, baskets
  poly(g,[[x+2.6,y3],[x+4.6,y3],[x+4.3,by-2],[x+2.9,by-2]],sk); poly(g,[[x+5.4,y3],[x+7.4,y3],[x+7.1,by-2],[x+5.7,by-2]],sk);
  P(g,x+2.9,by-3,1.4,1.2,'#ffffff'); P(g,x+5.7,by-3,1.4,1.2,'#ffffff');
  rrect(g,x+2.1,by-2,3.1,2,0.8,'#e23b2e'); rrect(g,x+5.2,by-2,3.1,2,0.8,'#e23b2e'); P(g,x+2.2,by-0.5,2.9,0.45,'#ffffff'); P(g,x+5.3,by-0.5,2.9,0.45,'#ffffff');
  // short en jean
  rrect(g,x+2.1,y2-0.4,5.8,4.6,0.6,'#3a6fc0'); P(g,x+4.9,y2+1.6,0.3,2.6,'#2f5aa0'); P(g,x+2.1,y2-0.4,5.8,0.6,'#2f5aa0');
  // bras
  poly(g,[[x+0.8,y1+1.6],[x+2.1,y1+1.6],[x+1.8,y2+0.6],[x+0.5,y2+0.6]],sk); ell(g,x+1.1,y2+0.9,0.8,0.85,sk);
  poly(g,[[x+7.9,y1+1.6],[x+9.2,y1+1.6],[x+9.5,y2+0.6],[x+8.2,y2+0.6]],sk); ell(g,x+8.9,y2+0.9,0.8,0.85,sk);
  // t-shirt jaune
  poly(g,[[x+1.6,y1+0.3],[x+8.4,y1+0.3],[x+8.0,y2+0.2],[x+2.0,y2+0.2]],'#f2c230');
  rrect(g,x+0.5,y1+0.2,2.1,2.6,0.8,'#f2c230'); rrect(g,x+7.4,y1+0.2,2.1,2.6,0.8,'#f2c230');
  poly(g,[[x+7.1,y1+0.5],[x+8.4,y1+0.3],[x+8.0,y2+0.2],[x+6.8,y2+0.2]],'#d9a81a');
  P(g,x+3.9,y1+0.2,2.2,0.5,'#d9a81a'); rrect(g,x+3.4,y1+2.6,1.8,1.6,0.3,'#e23b2e'); P(g,x+3.8,y1+3.1,1.0,0.5,'#ffffff');
  // cou, cheveux de derrière, visage, mèches ondulées
  P(g,cx-0.7,y0+7.2,1.4,1.6,shade(sk,0.9));
  ell(g,cx,hy-0.3,3.4,3.2,hair); rrect(g,cx-3.5,hy-0.8,1.5,2.8,0.7,hair); rrect(g,cx+2.0,hy-0.8,1.5,2.8,0.7,hair);
  ell(g,cx-3.0,hy+1.4,0.75,0.65,shade(hair,0.85)); ell(g,cx+3.0,hy+1.6,0.75,0.65,shade(hair,0.85));
  face(g,cx,hy+0.6,{skin:sk,hair,glasses:false,noBlush:true,thickBrows:true},true);
  poly(g,[[cx-3.2,hy],[cx-2.8,hy-2.6],[cx-0.5,hy-3.4],[cx+2.6,hy-2.8],[cx+3.3,hy-0.2],[cx+1.8,hy-1.5],[cx+0.4,hy-0.8],[cx-1.2,hy-1.6]],hair);
  ell(g,cx-1.2,hy-2.6,1.2,0.7,shade(hair,1.15)); }
