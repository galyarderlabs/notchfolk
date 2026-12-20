/* Every control on the page drives an island. Nothing is decoration: a chip, a provider, an alert example,
   a stage tab all move the nearest island to the state they name. */
(function(){
  const MAP={
    'music':['music'],'focus':['timer'],'agents':['agents'],'assistant':['agents'],
    'caps lock':['devices'],'charging':['devices'],'earbuds':['devices'],'low battery':['devices'],'offline':['devices'],
    'devices':['devices'],'bluetooth':['devices'],
    'meeting in 5':['calendar'],'meeting in 5 min':['calendar'],'calendar':['calendar'],
    'message':['notifications'],'notifications':['notifications'],'alerts':['notifications'],
    'reminder':['tasks'],'reminders':['tasks'],
    'plan limit':['usage'],'ai usage':['usage'],
    'start a call':['call'],'call':['call'],'record screen':['camera'],'camera':['camera'],
    'start focus':['timer'],'do not disturb':['timer'],'timer':['timer'],
    'claude':['agents'],'codex':['agents'],'grok':['agents'],'antigravity':['agents'],'pi':['agents'],
    'claude code':['terminal'],'claude code asks':['terminal'],'codex asks':['terminal'],
    'shelf':['shelf'],'files tray':['shelf'],'clipboard':['shelf'],'phone':['phone'],'router':['router'],
    'lyrics':['lyrics'],'synced lyrics':['lyrics'],'water':['water'],'calories':['calories'],
    'prayer':['prayer'],'weather':['weather'],'vitals':['vitals'],'screen time':['vitals'],'apps':['apps']
  };
  function islandFor(el){
    const sec=el.closest('section')||document.body;
    const local=sec.querySelector('.nfk-i');
    if(local) return local;
    return document.querySelector('.nfk-desk-island .nfk-i')||document.getElementById('nfk-demo-slot')?.querySelector('.nfk-i');
  }
  document.addEventListener('click',function(e){
    const btn=e.target.closest('button'); if(!btn) return;
    const label=(btn.textContent||'').replace(/\s+/g,' ').trim().toLowerCase().replace(/^new\s*/,'');
    if(!label||label.length>28) return;
    let hit=MAP[label];
    if(!hit){ const k=Object.keys(MAP).find(k=>label.startsWith(k)); if(k) hit=MAP[k]; }
    if(!hit) return;
    const isl=islandFor(btn); if(!isl||!window.NotchfolkIsland) return;
    window.NotchfolkIsland.apply(isl,{open:true,page:hit[0]});
    btn.setAttribute('aria-pressed','true');
    const sibs=btn.parentElement?[...btn.parentElement.children].filter(c=>c!==btn&&c.tagName==='BUTTON'):[];
    sibs.forEach(s=>s.removeAttribute('aria-pressed'));
  },true);
})();

/* Inside the island too: play/pause flips the transport icon and the karaoke pill toggles. */
(function(){
  document.addEventListener('click',function(e){
    const b=e.target.closest('.notchfolk-button-flat,.notchfolk-pill'); if(!b) return;
    const img=b.querySelector('img.nfk-ico');
    if(img){
      const src=img.getAttribute('src')||'';
      if(/pause-symbolic/.test(src)){ img.setAttribute('src',src.replace('pause-symbolic','play-symbolic')); return; }
      if(/play-symbolic/.test(src)){ img.setAttribute('src',src.replace('play-symbolic','pause-symbolic')); return; }
    }
    if(b.classList.contains('notchfolk-karaoke-toggle')){ b.classList.toggle('on'); }
  },true);
})();

/* FAQ opens and closes, the shape and face pickers take a selection, and "try it live" opens the island. */
(function(){
  const SHAPES=['cloud','pebble','squircle','capsule','hexagon','drop','ghost'];
  const FACES=['cat','bunny','rocket','sprout','star','speech bubble','light bulb','witch hat'];
  document.addEventListener('click',function(e){
    const b=e.target.closest('button'); if(!b) return;
    const label=(b.textContent||'').replace(/\s+/g,' ').trim();
    const low=label.toLowerCase();

    // FAQ: aria-expanded + the grid-rows panel next to it
    if(b.hasAttribute('aria-expanded')){
      const open=b.getAttribute('aria-expanded')==='true';
      b.setAttribute('aria-expanded',open?'false':'true');
      const panel=b.nextElementSibling;
      if(panel&&panel.style){ panel.style.gridTemplateRows=open?'0fr':'1fr'; }
      const badge=b.querySelector('span.rotate-45,span[class*="rotate-"]');
      if(badge){ badge.classList.toggle('rotate-45',!open); }
      return;
    }

    // "try it live" opens the island it belongs to
    if(low==='try it live'){
      const isl=(b.closest('section')||document.body).querySelector('.nfk-i');
      if(isl) window.NotchfolkIsland.apply(isl,{open:true});
      return;
    }

    // shape and face pickers: one selected, and the shape reaches the island pill
    const shape=SHAPES.find(s=>low.startsWith(s));
    const face=FACES.find(f=>low.startsWith(f));
    if(shape||face){
      const wrap=b.parentElement;
      if(wrap)[...wrap.children].forEach(c=>c.removeAttribute('aria-pressed'));
      b.setAttribute('aria-pressed','true');
      if(shape){
        const R={cloud:'18px',pebble:'14px',squircle:'22px',capsule:'999px',hexagon:'10px',drop:'50% 50% 50% 20%',ghost:'16px 16px 4px 4px'};
        document.querySelectorAll('.nfk-i .nfk-compact, .nfk-i .nfk-shell').forEach(el=>{
          el.style.setProperty('--nfk-shape',R[shape]); el.style.borderRadius=R[shape];
        });
      }
    }
  },true);
})();

/* Install tabs: the platform is selectable, and Windows is honestly not shipped yet. */
(function(){
  function note(anchor,text){
    let n=anchor.parentElement.querySelector('.nfk-note');
    if(!n){ n=document.createElement('div'); n.className='nfk-note'; anchor.parentElement.appendChild(n); }
    n.textContent=text; n.style.display='block';
    clearTimeout(n._t); n._t=setTimeout(()=>{ n.style.display='none'; },6000);
  }
  document.addEventListener('click',function(e){
    const b=e.target.closest('button'); if(!b) return;
    const low=(b.textContent||'').replace(/\s+/g,' ').trim().toLowerCase();
    if(low!=='linux'&&low!=='windows') return;
    const row=b.parentElement;
    [...row.querySelectorAll('[role="tab"]')].forEach(t=>t.setAttribute('aria-selected',t===b?'true':'false'));
    if(low==='windows') note(row,'Windows is next. The extension runs on GNOME today.');
  },true);
})();

/* The glass variants repaint the accent buttons with their own !important rules, so the accent is applied
   inline after every render: the start pill keeps its red/green, karaoke keeps its amber. */
(function(){
  function paint(){
    document.querySelectorAll('.notchfolk-start-pill').forEach(function(el){
      const brk=el.classList.contains('notchfolk-phase-break');
      el.style.setProperty('background-color',brk?'#30d158':'#ff453a','important');
      el.style.setProperty('color',brk?'#07140a':'#ffffff','important');
      el.style.setProperty('border','0','important');
    });
    document.querySelectorAll('.notchfolk-karaoke-toggle').forEach(function(el){
      el.style.setProperty('background-color','rgba(255,190,60,.16)','important');
      el.style.setProperty('color','#ffc247','important');
      el.style.setProperty('border','0','important');
    });
  }
  try{
    new MutationObserver(()=>paint()).observe(document.body,{childList:true,subtree:true});
  }catch(e){}
  document.addEventListener('click',()=>setTimeout(paint,30),true);
  if(document.readyState!=='loading') setTimeout(paint,50); else document.addEventListener('DOMContentLoaded',()=>setTimeout(paint,50));
})();
