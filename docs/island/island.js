/* Notchfolk island for the web. Real structure and values from gnome-extension/src. */
(function(){
  const ICONS = 'icons/';
  const TABS = [
    ['call','notchfolk-phone-symbolic.svg','Call'],
    ['music','notchfolk-music.svg','Music'],
    ['lyrics','notchfolk-lyrics.svg','Lyrics'],
    ['timer','notchfolk-timer.svg','Timer'],
    ['tasks','notchfolk-tasks.svg','Reminders'],
    ['shelf','notchfolk-shelf.svg','Shelf'],
    ['agents','notchfolk-terminal-symbolic.svg','Terminal'],
    ['calendar','notchfolk-calendar.svg','Calendar'],
    ['weather','notchfolk-sun-symbolic.svg','Weather'],
    ['vitals','notchfolk-gauge.svg','Vitals'],
    ['usage','notchfolk-gauge.svg','Usage'],
  ];
  const mask = (f)=>`-webkit-mask-image:url(${ICONS}${f});mask-image:url(${ICONS}${f})`;
  const ic = (f,size=15)=>`<span style="display:inline-block;width:${size}px;height:${size}px;background:currentColor;${mask(f)}"></span>`;

  const P = {
    music(){
      return `<div class="nfk-music">
        <img class="nfk-art" src="covers/sunset.webp" alt="Album cover" width="104" height="104">
        <div class="nfk-meta">
          <div class="nfk-title">Merry Christmas, Please Don't Call</div>
          <div class="nfk-artist">Bleachers — Merry Christmas, Please Don't Call</div>
          <div class="nfk-prog"><span class="nfk-t">0:15</span><span class="nfk-track"><i style="width:8%"></i></span><span class="nfk-t">3:07</span></div>
          <div class="nfk-ctrls">
            <button aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zm3 7 10-7v14z"/></svg></button>
            <button aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg></button>
            <button aria-label="Next"><svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM5 5l10 7-10 7z"/></svg></button>
            <span class="nfk-chip">Karaoke</span>
          </div>
        </div>
      </div>`;
    },
    lyrics(){
      return `<div class="nfk-lyrics">
        <div class="l">I know you're not the one</div>
        <div class="l now">Little dark age</div>
        <div class="l">Forgiving who you are</div>
        <div class="who">MGMT — Little Dark Age</div>
      </div>`;
    },
    timer(){
      const C=2*Math.PI*37, done=0.62;
      return `<div class="nfk-timer">
        <div class="nfk-ring">
          <svg width="82" height="82" viewBox="0 0 82 82">
            <circle cx="41" cy="41" r="37" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="6"/>
            <circle cx="41" cy="41" r="37" fill="none" stroke="#7ee2a8" stroke-width="6" stroke-linecap="round"
              stroke-dasharray="${C}" stroke-dashoffset="${C*(1-done)}"/>
          </svg>
          <div class="val"><b>25:00</b><span>Focus</span></div>
        </div>
        <div class="side">
          <div class="row"><span class="pill on">Work 25</span><span class="pill">Break 5</span></div>
          <div class="row"><button class="nfk-btn">Start</button><span class="pill">Reset</span></div>
        </div>
      </div>`;
    },
    call(){
      return `<div class="nfk-call">
        <div class="who"><span class="av"></span><div><div class="nm">Telegram call</div><div class="st">0:08</div></div></div>
        <div class="acts"><span class="pill" style="font-size:11.5px;padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.1)">Mute</span><button class="nfk-btn">Open</button></div>
      </div>`;
    },
    tasks(){
      const rows=[['Ship 1.7.11 release notes',1],['Answer the first comments',0],['Record the demo video',0]];
      return `<div class="nfk-tasks">
        <div class="hd"><span>Today</span><span>1/3 done</span></div>
        ${rows.map(([t,d])=>`<div class="it${d?' done':''}"><span class="bx"></span>${t}</div>`).join('')}
      </div>`;
    },
    weather(){
      return `<div class="nfk-weather">
        <div><div class="big">27°</div><div class="loc">Bogor · light rain</div></div>
        <div class="grid">
          <div class="cell">${ic('notchfolk-sun-symbolic.svg',16)}<b>06:12</b></div>
          <div class="cell">${ic('notchfolk-moon.svg',16)}<b>18:04</b></div>
          <div class="cell">${ic('notchfolk-wifi-symbolic.svg',16)}<b>82%</b></div>
          <div class="cell">${ic('notchfolk-speaker-2-symbolic.svg',16)}<b>12 km/h</b></div>
        </div>
      </div>`;
    },
    vitals(){
      const v=[['CPU',38,'38%'],['Memory',62,'9.9G'],['Disk',71,'412G'],['Battery',86,'86%']];
      return `<div class="nfk-vitals">${v.map(([n,p,l])=>`<div class="v"><span>${n}</span><span class="track"><i style="width:${p}%"></i></span><b>${l}</b></div>`).join('')}</div>`;
    },
    usage(){
      const C=2*Math.PI*42, pct=0.34;
      return `<div class="nfk-usage">
        <div class="g">
          <svg width="96" height="96" viewBox="0 0 96 96" style="transform:rotate(-90deg)">
            <circle cx="48" cy="48" r="42" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="7"/>
            <circle cx="48" cy="48" r="42" fill="none" stroke="#2a9df4" stroke-width="7" stroke-linecap="round"
              stroke-dasharray="${C}" stroke-dashoffset="${C*(1-pct)}"/>
          </svg>
          <div class="val">34%</div>
        </div>
        <div class="list">
          <div><span>Claude Code</span><b>62% left</b></div>
          <div><span>Codex</span><b>81% left</b></div>
          <div><span>Grok</span><b>40% left</b></div>
          <div><span>Hermes</span><b>unlimited</b></div>
        </div>
      </div>`;
    },
    agents(){
      return `<div class="nfk-agents">
        <div class="line ask"><b>you</b><span>install vlc for me</span></div>
        <div class="line"><b>hermes</b><span>checking packages…</span></div>
        <div class="line"><b>hermes</b><span>sudo pacman -S --needed vlc</span></div>
        <div class="line ok"><b>done</b><span>vlc 3.0.21 installed</span></div>
      </div>`;
    },

    shelf(){
      const files=[['report-q4.pdf','2.4 MB'],['shots-final.zip','84 MB'],['invoice-118.pdf','180 KB']];
      return `<div class="nfk-tasks">
        <div class="hd"><span>Shelf</span><span>3 files</span></div>
        ${files.map(([n,sz])=>`<div class="it"><span class="bx" style="border-radius:4px"></span><span style="flex:1">${n}</span><span style="color:rgba(255,255,255,.4);font-size:11.5px">${sz}</span></div>`).join('')}
      </div>`;
    },
    notifications(){
      const rows=[['Codex','finished the migration',1],['Telegram','Rina: otw 10 menit',0],['Downloads','notchfolk-1.7.11.zip',0]];
      return `<div class="nfk-tasks">
        <div class="hd"><span>Notifications</span><span>3 new</span></div>
        ${rows.map(([t,b])=>`<div class="it" style="align-items:flex-start"><span class="bx" style="border-radius:50%;border-color:rgba(255,255,255,.2);background:${b?'#7ee2a8':'transparent'}"></span><span style="flex:1"><b style="font-weight:600">${t}</b><br><span style="color:rgba(255,255,255,.5);font-size:11.5px">${b}</span></span></div>`).join('')}
      </div>`;
    },

    devices(){
      const d=[['WH-1000XM5','78%'],['MX Keys','92%'],['MX Master 3S','64%']];
      return `<div class="nfk-tasks">
        <div class="hd"><span>Devices</span><span>3 connected</span></div>
        ${d.map(([n,b])=>`<div class="it"><span class="bx" style="border-radius:50%;border-color:rgba(255,255,255,.2)"></span><span style="flex:1">${n}</span><span style="color:rgba(255,255,255,.45);font-size:11.5px">${b}</span></div>`).join('')}
      </div>`;
    },
    calendar(){
      return `<div class="nfk-cal">
        <div class="hd"><span>Today</span><span>3 events</span></div>
        <div class="ev"><time>09:30</time><i></i><span>Standup</span></div>
        <div class="ev"><time>13:00</time><i style="background:#2a9df4"></i><span>Design review</span></div>
        <div class="ev"><time>16:15</time><i style="background:#f2c94c"></i><span>Call with Rio</span></div>
      </div>`;
    },
  };

  function render(root){
    const open = root.dataset.open === '1';
    const page = root.dataset.page || 'music';
    const tabs = TABS.map(([id,file,label])=>
      `<button class="nfk-tab" data-tab="${id}" aria-current="${id===page}" aria-label="${label}"><img src="${ICONS}${file}" alt=""></button>`).join('');
    root.innerHTML = `<div class="nfk-shell">
      <div class="nfk-compact" role="button" tabindex="0" aria-label="Open the island">
        <img class="nfk-cover" src="covers/sunset.webp" alt="">
        <span class="nfk-compact-clock">09:41</span>
        <span class="nfk-bars"><i style="height:6px"></i><i style="height:14px"></i><i style="height:9px"></i><i style="height:5px"></i></span>
      </div>
      <div class="nfk-bar">
        <span class="nfk-clock">09:41</span>
        <div class="nfk-tabs">${tabs}</div>
        <div class="nfk-act"><span>${page==='music'?'Bleachers':''}</span></div>
      </div>
      <div class="nfk-page">${(P[page]||P.music)()}</div>
    </div>`;
    root.querySelectorAll('[data-tab]').forEach(b=>{
      b.addEventListener('click',e=>{e.stopPropagation();root.dataset.page=b.dataset.tab;render(root);});
    });
    const c = root.querySelector('.nfk-compact');
    c.addEventListener('click',()=>{root.dataset.open='1';render(root);});
    if(open){
      root.querySelector('.nfk-bar').addEventListener('dblclick',()=>{root.dataset.open='0';render(root);});
    }
  }

  function fit(slot){
    const island = slot.querySelector('.nfk-i');
    if(!island) return;
    const compact = island.dataset.open === '0';
    const w = slot.clientWidth || (compact?232:600);
    island.style.zoom = Math.min(1, w/(compact?232:600));
  }
  function mountSlots(){
    document.querySelectorAll('.nfk-slot[data-page]').forEach(slot=>{
      if(slot.dataset.done) return;
      slot.dataset.done='1';
      const el=document.createElement('div');
      el.className='nfk-i'; el.dataset.open=slot.dataset.open||'1'; el.dataset.page=slot.dataset.page;
      slot.appendChild(el);
      render(el);
      fit(slot);
      if(window.ResizeObserver) new ResizeObserver(()=>fit(slot)).observe(slot);
    });
  }
  function mountAll(){
    document.querySelectorAll('.nfk-i').forEach(render);
    mountSlots();
  }
  window.NotchfolkIsland = {
    mountAll,
    apply(root,{page,open}){
      if(page) root.dataset.page=page;
      if(open!==undefined) root.dataset.open=open?'1':'0';
      render(root);
    },
    setPage(root,page){root.dataset.page=page;root.dataset.open='1';render(root);},
    open(root,v){root.dataset.open=v?'1':'0';render(root);},
  };
  if(document.readyState!=='loading') mountAll(); else document.addEventListener('DOMContentLoaded',mountAll);
})();
