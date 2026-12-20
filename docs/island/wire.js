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
