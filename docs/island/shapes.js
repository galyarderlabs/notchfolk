/* "Make it yours" shape previews: the isle page draws these on 56px canvases from its own bundle,
   which this export doesn't ship. Same shapes, drawn here so the row isn't sixteen empty boxes. */
(function(){
  const C={circle:'#9aa7bd',pebble:'#f0a882',squircle:'#6fd6a8',capsule:'#7cc0f0',cloud:'#b39cf5',
    hexagon:'#f5c04a',drop:'#f07a6a',ghost:'#8e93a3',cat:'#f2b95e',bunny:'#f0a882',rocket:'#9aa7bd',
    sprout:'#6fd6a8',star:'#f5c04a','speech bubble':'#7cc0f0','light bulb':'#f5c04a','witch hat':'#9d7dff'};

  function poly(g,pts,fill){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();}
  function rrect(g,x,y,w,h,r,fill){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();g.fillStyle=fill;g.fill();}
  function starPts(cx,cy,R,r,n){const p=[];for(let i=0;i<n*2;i++){const a=-Math.PI/2+i*Math.PI/n,rad=i%2?r:R;p.push([cx+Math.cos(a)*rad,cy+Math.sin(a)*rad]);}return p;}

  const DRAW={
    circle:(g,c)=>{g.beginPath();g.arc(56,56,44,0,7);g.fillStyle=c;g.fill();},
    pebble:(g,c)=>{g.save();g.translate(56,56);g.rotate(-0.2);g.beginPath();g.ellipse(0,0,45,39,0,0,7);g.fillStyle=c;g.fill();g.restore();},
    squircle:(g,c)=>rrect(g,12,12,88,88,26,c),
    capsule:(g,c)=>rrect(g,10,30,92,52,26,c),
    cloud:(g,c)=>{g.fillStyle=c;g.beginPath();g.arc(42,62,20,0,7);g.arc(66,52,26,0,7);g.arc(86,64,18,0,7);g.fill();rrect(g,30,60,62,22,11,c);},
    hexagon:(g,c)=>{const p=[];for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3;p.push([56+Math.cos(a)*46,56+Math.sin(a)*46]);}poly(g,p,c);},
    drop:(g,c)=>{g.beginPath();g.moveTo(56,10);g.bezierCurveTo(78,38,92,52,92,66);g.arc(56,66,36,0,Math.PI);g.bezierCurveTo(20,52,34,38,56,10);g.closePath();g.fillStyle=c;g.fill();},
    ghost:(g,c)=>{g.beginPath();g.moveTo(14,96);g.lineTo(14,58);g.arc(56,58,42,Math.PI,0);g.lineTo(98,96);g.lineTo(86,88);g.lineTo(74,96);g.lineTo(62,88);g.lineTo(50,96);g.lineTo(38,88);g.lineTo(26,96);g.closePath();g.fillStyle=c;g.fill();},
    cat:(g,c)=>{poly(g,[[16,46],[24,12],[46,32]],c);poly(g,[[96,46],[88,12],[66,32]],c);g.beginPath();g.arc(56,60,40,0,7);g.fillStyle=c;g.fill();},
    bunny:(g,c)=>{g.save();g.translate(44,30);g.rotate(-0.18);g.beginPath();g.ellipse(0,0,11,24,0,0,7);g.fillStyle=c;g.fill();g.restore();g.save();g.translate(68,30);g.rotate(0.18);g.beginPath();g.ellipse(0,0,11,24,0,0,7);g.fillStyle=c;g.fill();g.restore();g.beginPath();g.arc(56,68,32,0,7);g.fillStyle=c;g.fill();},
    rocket:(g,c)=>{poly(g,[[56,8],[76,44],[76,80],[36,80],[36,44]],c);poly(g,[[36,62],[18,96],[36,88]],c);poly(g,[[76,62],[94,96],[76,88]],c);g.beginPath();g.arc(56,46,12,0,7);g.fillStyle='#0d1117';g.fill();},
    sprout:(g,c)=>{rrect(g,52,52,8,48,4,'#6a8f6a');g.save();g.translate(56,52);g.rotate(-0.5);g.beginPath();g.ellipse(-22,0,24,13,0,0,7);g.fillStyle=c;g.fill();g.restore();g.save();g.translate(56,46);g.rotate(0.5);g.beginPath();g.ellipse(22,0,24,13,0,0,7);g.fillStyle=c;g.fill();g.restore();},
    star:(g,c)=>poly(g,starPts(56,58,48,21,5),c),
    'speech bubble':(g,c)=>{rrect(g,10,18,92,64,20,c);poly(g,[[38,80],[34,102],[62,80]],c);},
    'light bulb':(g,c)=>{g.beginPath();g.arc(56,48,34,0,7);g.fillStyle=c;g.fill();rrect(g,44,78,24,14,5,c);rrect(g,46,94,20,8,4,'#8e93a3');},
    'witch hat':(g,c)=>{poly(g,[[56,8],[86,74],[26,74]],c);rrect(g,14,72,84,14,7,'#8361ee');},
  };

  function paint(){
    const ul=document.querySelector('ul.grid.grid-cols-4.gap-x-1');
    if(!ul) return;
    ul.querySelectorAll('canvas').forEach(cv=>{
      const btn=cv.closest('button'); if(!btn) return;
      const sp=btn.querySelector('span'); const name=(sp?sp.textContent:'').trim().toLowerCase();
      const fn=DRAW[name]; if(!fn) return;
      cv.width=112; cv.height=112;
      const g=cv.getContext('2d'); g.clearRect(0,0,112,112);
      try{ fn(g, C[name]||'#9aa7bd'); }catch(e){}
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>setTimeout(paint,60));
  else setTimeout(paint,60);
  window.addEventListener('load',()=>setTimeout(paint,200));
})();
