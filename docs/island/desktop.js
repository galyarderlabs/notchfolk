/* The demo slot is a desktop, not a gallery: a wallpaper, a GNOME top bar with the island sitting in the
   middle of it, and a window open on the desktop. The island stays the real, interactive one. */
(function(){
  const PAGE_FOR_CHIP={'ask the assistant':'agents','claude code asks':'agents','sing along':'lyrics',
    'meeting in 5':'calendar','plug in':'devices','more':'tasks'};

  function build(){
    const slot=document.getElementById('nfk-demo-slot');
    if(!slot) return;
    const island=slot.querySelector('.nfk-i');
    if(!island) return;
    if(slot.dataset.desk==='1') return;
    slot.dataset.desk='1';
    slot.style.width='100%';
    slot.style.display='block';
    slot.style.padding='0';

    const desk=document.createElement('div');
    desk.className='nfk-desk';
    desk.innerHTML=`
      <div class="nfk-desk-wall"></div>
      <div class="nfk-desk-screen">
        <div class="nfk-desk-strip"><span class="nfk-desk-lights"><i></i><i></i><i></i></span></div>
        <div class="nfk-desk-bar">
          <span class="nfk-desk-island"></span>
          <span class="nfk-desk-tray">
            <span class="nfk-desk-tray-item">${trayIcon('volume')}</span>
            <span class="nfk-desk-tray-item">${trayIcon('wifi')}</span>
            <span class="nfk-desk-tray-item nfk-desk-batt"><i></i></span>
          </span>
        </div>
        <div class="nfk-desk-win">
          <div class="nfk-desk-win-bar"><span class="nfk-desk-win-title">launch-plan.md</span><span class="nfk-desk-win-path">~/Documents</span>
            <span class="nfk-desk-win-dots"><i></i><i></i><i></i></span></div>
          <div class="nfk-desk-win-body">
            <div class="nfk-desk-win-menu">Open</div>
            <pre class="nfk-desk-win-text"><span class="h"># launch plan</span>

- record the demo
- post it on x, threads, tiktok
- answer the first comments
- write the release notes</pre>
          </div>
        </div>
      </div>`;
    slot.appendChild(desk);
    desk.querySelector('.nfk-desk-island').appendChild(island);
    window.NotchfolkIsland.apply(island,{open:false,page:'music'});

    /* the island is a fixed-width desktop layout scaled with a transform: recompute that
       scale against the desk so the open state is never clipped on a phone */
    function fit(){
      const screen=desk.querySelector('.nfk-desk-screen');
      if(!screen) return;
      const avail=screen.clientWidth-16;
      const base=island.offsetWidth||0;
      if(avail<=0||!base) return;
      const s=Math.min(1, avail/base);
      const val='scale('+s.toFixed(4)+')';
      /* island.js also sets a zoom on the island every time it re-renders; a zoom plus this
         transform stack and shrink the island twice, so the desk owns the size alone */
      island.style.setProperty('zoom','1','important');
      if(island.dataset.nfkScale!==val){
        island.dataset.nfkScale=val;
        island.style.setProperty('transform-origin','top center','important');
        island.style.setProperty('transform',val,'important');
      }
    }
    fit();
    window.addEventListener('resize',fit);
    new MutationObserver(fit).observe(island,{attributes:true,attributeFilter:['class','style','data-open','data-page']});
    setTimeout(fit,300); setTimeout(fit,1200);

    // hover opens the island over the desktop; leaving closes it again
    let hovering=false;
    const open=()=>{ if(hovering) return; hovering=true; window.NotchfolkIsland.apply(island,{open:true,page:island.dataset.page||'music'}); };
    const close=()=>{ if(!hovering) return; hovering=false; window.NotchfolkIsland.apply(island,{open:false}); };
    island.addEventListener('mouseenter',open);
    island.addEventListener('mouseleave',close);
    // a click on the closed pill opens it too, and a click on the desktop closes it
    island.addEventListener('click',e=>{ if(island.dataset.open!=='1'){ e.stopPropagation(); open(); } });
    desk.addEventListener('click',e=>{ if(!island.contains(e.target)) close(); });

    // the demo chips drive the desktop island, not a detached slot
    document.addEventListener('click',e=>{
      const btn=e.target.closest('button'); if(!btn) return;
      const label=btn.textContent.replace(/\s+/g,' ').trim().toLowerCase();
      const page=PAGE_FOR_CHIP[label];
      if(!page) return;
      window.NotchfolkIsland.apply(island,{open:true,page});
    },true);
  }

  function trayIcon(kind){
    if(kind==='volume') return '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M8 3 4.6 5.8H2v4.4h2.6L8 13z" fill="currentColor" stroke="none"/><path d="M10.6 6a3 3 0 0 1 0 4"/></svg>';
    return '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 6.5a9 9 0 0 1 12 0"/><path d="M4.4 9a6 6 0 0 1 7.2 0"/><circle cx="8" cy="12" r="1" fill="currentColor" stroke="none"/></svg>';
  }

  function mount(){ build(); }
  if(document.readyState!=='loading') setTimeout(mount,0); else document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,0));
  // island.js mounts asynchronously; retry briefly until the island exists
  let tries=0; const t=setInterval(()=>{ build(); if(document.getElementById('nfk-demo-slot')?.dataset.desk==='1'||++tries>40) clearInterval(t); },150);
})();
