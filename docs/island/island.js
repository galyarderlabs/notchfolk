/* Notchfolk island for the web: real DOM structure and class names from gnome-extension/src, styled by
   gnome-extension/stylesheet.css (ported in real-island.css). */
(function(){
  const ICONS='icons/';
  // Exactly the tabs of gnome-extension/src/expanded.js TABS, in its order.
  const TABS=[['call','notchfolk-phone.svg','Call'],['music','notchfolk-music.svg','Music'],
    ['notifications','notchfolk-bell.svg','Notifications'],['focus','notchfolk-timer.svg','Timer'],
    ['reminders','notchfolk-tasks.svg','Reminders'],['shelf','notchfolk-shelf.svg','Shelf'],
    ['terminal','notchfolk-terminal.svg','Terminal'],['calendar','notchfolk-calendar.svg','Calendar'],
    ['calories','notchfolk-flame.svg','Calories'],['water','notchfolk-water-tab.svg','Water'],
    ['prayer','notchfolk-prayer.svg','Prayer'],['weather','notchfolk-weather.svg','Weather'],
    ['vitals','notchfolk-heartbeat.svg','Vitals'],['apps','notchfolk-apps.svg','Apps'],
    ['usage','notchfolk-gauge.svg','Usage'],['phone','notchfolk-devices.svg','Phone'],
    ['devices','notchfolk-headphones.svg','Devices'],['router','notchfolk-router.svg','Router'],
    ['camera','notchfolk-camera.svg','Camera']];
  const ico=(f,cls='')=>`<img class="nfk-ico ${cls}" src="${ICONS}${f}" alt="">`;
  const btn=(f,cls='')=>`<button class="notchfolk-button-flat ${cls}">${ico(f)}</button>`;

  const P={
    music(){
      return `<div class="notchfolk-page notchfolk-media"><div class="notchfolk-player">
        <div class="nfk-artwrap"><img class="notchfolk-art" src="covers/sunset.webp" alt="Album cover" width="104" height="104"><span class="notchfolk-app-badge">${ico('notchfolk-music.svg')}</span></div>
        <div class="notchfolk-player-column">
          <div class="notchfolk-player-head">
            <div class="notchfolk-player-texts">
              <span class="notchfolk-track-title">Merry Christmas, Please Don't Call</span>
              <span class="notchfolk-track-subtitle">Bleachers — Merry Christmas, Please Don't Call</span>
            </div>
            <div class="notchfolk-player-modes">
              <button class="notchfolk-pill notchfolk-karaoke-toggle on">Karaoke</button>
              ${btn('notchfolk-lyrics.svg')}
              ${btn('notchfolk-speaker-2-symbolic.svg')}
            </div>
          </div>
          <div class="notchfolk-player-progress">
            <span class="notchfolk-time">0:15</span>
            <span class="notchfolk-slider"><span class="notchfolk-slider-track"><span class="notchfolk-slider-fill" style="width:8%"></span></span><span class="notchfolk-slider-knob" style="left:8%"></span></span>
            <span class="notchfolk-time notchfolk-time-end">−2:52</span>
          </div>
          <div class="notchfolk-transport">
            ${btn('notchfolk-backward-symbolic.svg')}
            ${btn('notchfolk-play-symbolic.svg','notchfolk-play')}
            ${btn('notchfolk-forward-symbolic.svg')}
          </div>
        </div>
      </div></div>`;
    },
    lyrics(){
      // Structure and sizes from gnome-extension/src/pages/lyrics.js + media.js and stylesheet.css:
      // left side 232 wide, 26 gap, cover 64, lyric lines 18px/700, the rest scaled down and dimmed.
      const line=(text,state)=>`<span class="notchfolk-lyric-line" style="opacity:${state==='now'?1:state==='past'?0.62:0.42};">${text}</span>`;
      return `<div class="notchfolk-page notchfolk-lyrics-layout nfk-tinted">
        <div class="notchfolk-lyrics-side">
          <div class="notchfolk-player-top">
            <span class="nfk-artwrap"><img class="notchfolk-art" src="covers/dark-age.webp" alt="Album cover" width="64" height="64"><span class="notchfolk-app-badge">${ico('notchfolk-music.svg')}</span></span>
            <div class="notchfolk-player-texts">
              <span class="notchfolk-side-title">Little Dark Age</span>
              <span class="notchfolk-side-artist">MGMT</span>
            </div>
          </div>
          <div class="notchfolk-player-progress">
            <span class="notchfolk-time">1:03</span>
            <span class="notchfolk-slider"><span class="notchfolk-slider-track"><span class="notchfolk-slider-fill" style="width:23%"></span></span><span class="notchfolk-slider-knob" style="left:23%"></span></span>
            <span class="notchfolk-time notchfolk-time-end">−3:57</span>
          </div>
          <div class="notchfolk-lyrics-controls">
            <button class="notchfolk-button-flat notchfolk-mode-toggle">${ico('notchfolk-lyrics.svg')}</button>
            <div class="notchfolk-transport">
              ${btn('notchfolk-backward-symbolic.svg')}
              ${btn('notchfolk-play-symbolic.svg','notchfolk-play')}
              ${btn('notchfolk-forward-symbolic.svg')}
            </div>
            <button class="notchfolk-button-flat">${ico('notchfolk-headphones.svg')}</button>
          </div>
        </div>
        <div class="notchfolk-lyrics-pane">
          ${line('The feelings start to rot, one wink at a time','past')}
          ${line('Oh-oh, forgiving who you are, for what you stand to gain','now')}
          ${line('Just know that if you hide, it doesn’t go away','next')}
          ${line('When you get out of bed, don’t end up stranded','next')}
          ${line('Little dark age','next')}
        </div>
      </div>`;
    },
    timer(){
      const C=2*Math.PI*37, done=0;
      return `<div class="notchfolk-page notchfolk-timer">
        <div class="notchfolk-timer-ring">
          <svg width="82" height="82" viewBox="0 0 82 82"><circle cx="41" cy="41" r="37" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="6"/>
          <circle cx="41" cy="41" r="37" fill="none" stroke="#30d158" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-done)}" transform="rotate(-90 41 41)"/></svg>
          <div class="notchfolk-timer-ring-text"><span class="notchfolk-timer-time">25:00</span><span class="notchfolk-timer-phase">Focus</span></div>
        </div>
        <div class="notchfolk-timer-controls">
          <div class="notchfolk-stepper"><span class="notchfolk-stepper-label">Work</span><span class="notchfolk-stepper-value">25</span></div>
          <div class="notchfolk-stepper"><span class="notchfolk-stepper-label">Break</span><span class="notchfolk-stepper-value">5</span></div>
        </div>
        <div class="notchfolk-timer-actions"><button class="notchfolk-pill notchfolk-pill-accent">Start</button><button class="notchfolk-pill notchfolk-pill-small">Reset</button></div>
      </div>`;
    },
    tasks(){
      const rows=[['Ship 1.7.11 release notes',1],['Answer the first comments',0],['Record the demo video',0]];
      return `<div class="notchfolk-page notchfolk-tasks"><div class="notchfolk-task-scroll">
        ${rows.map(([t,d])=>`<div class="notchfolk-task${d?' done':''}"><span class="notchfolk-task-check">${d?ico('notchfolk-check-symbolic.svg'):''}</span><span class="notchfolk-task-label">${t}</span></div>`).join('')}
      </div></div>`;
    },
    weather(){
      return `<div class="notchfolk-page notchfolk-weather">
        <div class="notchfolk-weather-column">
          <span class="notchfolk-weather-temperature">27°</span>
          <span class="notchfolk-weather-hero-text">Bogor · light rain</span>
        </div>
        <div class="notchfolk-weather-forecast">
          ${[['Now','27°','23°'],['Tue','29°','23°'],['Wed','28°','22°'],['Thu','30°','23°']].map(([d,h,l])=>
            `<div class="notchfolk-weather-day"><span class="notchfolk-weather-day-name">${d}</span><span class="notchfolk-weather-day-high">${h}</span><span class="notchfolk-weather-day-low">${l}</span></div>`).join('')}
        </div>
      </div>`;
    },
    vitals(){
      const v=[['CPU','38%',38],['Memory','9.9G',62],['Disk','412G',71]];
      return `<div class="notchfolk-page notchfolk-vitals"><div class="notchfolk-vitals-column">
        ${v.map(([n,val,p])=>`<div class="notchfolk-vitals-figure"><span class="notchfolk-vitals-figure-name">${n}</span><span class="notchfolk-vitals-bar-track"><span class="notchfolk-vitals-bar-fill" style="width:${p}%"></span></span><span class="notchfolk-vitals-figure-value">${val}</span></div>`).join('')}
      </div></div>`;
    },
    call(){
      return `<div class="notchfolk-page notchfolk-call">
        <div class="notchfolk-call-head"><span class="notchfolk-call-icon">${ico('notchfolk-phone-symbolic.svg')}</span>
          <div><span class="notchfolk-call-name">Rina</span><span class="notchfolk-call-duration">0:08</span></div>
        </div>
        <div class="notchfolk-call-controls">
          <button class="notchfolk-call-control"><span class="notchfolk-call-control-label">Mute</span></button>
          <button class="notchfolk-call-control"><span class="notchfolk-call-control-label">Open</span></button>
        </div>
      </div>`;
    },
    usage(){
      return `<div class="notchfolk-page notchfolk-usage"><div class="notchfolk-usage-content">
        <div class="notchfolk-usage-head"><span class="notchfolk-usage-name">Claude Code</span><span class="notchfolk-usage-percent">62% left</span></div>
        <div class="notchfolk-usage-line"><span class="notchfolk-usage-fill" style="width:38%"></span></div>
        <div class="notchfolk-usage-limits"><span>Codex 81%</span><span>Grok 40%</span><span>Hermes unlimited</span></div>
      </div></div>`;
    },
    devices(){
      return `<div class="notchfolk-page notchfolk-devices">
        ${[['WH-1000XM5','78%'],['MX Keys','92%'],['MX Master 3S','64%']].map(([n,b])=>
        `<div class="notchfolk-device-card"><span class="notchfolk-device-icon">${ico('notchfolk-headphones-symbolic.svg')}</span><span class="notchfolk-device-name">${n}</span><span class="notchfolk-device-battery"><span class="notchfolk-device-battery-body"><span class="notchfolk-device-battery-fill" style="width:${b}"></span></span><span class="notchfolk-device-battery-nub"></span></span><span class="notchfolk-device-level">${b}</span></div>`).join('')}
      </div>`;
    },
    shelf(){
      return `<div class="notchfolk-page notchfolk-shelf"><div class="notchfolk-shelf-files">
        ${[['report-q4.pdf','2.4 MB'],['shots-final.zip','84 MB'],['invoice-118.pdf','180 KB']].map(([n,sz])=>
        `<div class="notchfolk-shelf-field"><span class="notchfolk-shelf-field-icon">${ico('notchfolk-clipboard.svg')}</span><span class="notchfolk-shelf-name">${n}</span><span class="notchfolk-shelf-hint">${sz}</span></div>`).join('')}
      </div></div>`;
    },
    notifications(){
      return `<div class="notchfolk-page notchfolk-notifications">
        ${[['Codex','finished the migration'],['Telegram','Rina: otw 10 menit'],['Downloads','notchfolk-1.7.11.zip']].map(([t,b])=>
        `<div class="notchfolk-notification"><span class="notchfolk-notification-app">${t}</span><span class="notchfolk-notification-text">${b}</span></div>`).join('')}
      </div>`;
    },
    agents(root){
      const step=(root&&root.dataset.step)||'1';
      const L={
        '1':[['you','install vlc for me'],['hermes','checking packages…'],['hermes','sudo pacman -S --needed vlc'],['done','vlc 3.0.21 installed']],
        '2':[['you','kenapa laptop gua lemot'],['hermes','cpu 92% — firefox, 14 tabs'],['hermes','ram 7.1G / 8G dipakai'],['done','tutup 6 tab, cpu turun ke 31%']],
        '3':[['hermes','run sudo pacman -S --needed vlc?'],['you','yes'],['hermes','installing…'],['done','vlc 3.0.21 installed']],
        '4':[['you','sisa kuota claude code berapa'],['hermes','62% left this week'],['hermes','codex 81% · grok 40%'],['done','reset senin 00:00']],
        '5':[['hermes','kemarin: install vlc, selesai'],['hermes','tadi: 6 tab ditutup'],['you','lanjut yang kemarin'],['done','siap, dari install vlc']],
      }[step]||[];
      return `<div class="notchfolk-page notchfolk-terminal">
        ${L.map(([who,text])=>`<div class="notchfolk-terminal-line${who==='done'?' ok':''}"><b>${who}</b> ${text}</div>`).join('')}
      </div>`;
    },
    calendar(){
      return `<div class="notchfolk-page notchfolk-calendar">
        ${[['09:30','Standup'],['13:00','Design review'],['16:15','Call with Rio']].map(([t,n])=>
        `<div class="notchfolk-cal-event"><span class="notchfolk-cal-event-time">${t}</span><span class="notchfolk-cal-event-dot"></span><span class="notchfolk-cal-event-name">${n}</span></div>`).join('')}
      </div>`;
    },
  };

  // From gnome-extension: PAGE_HEIGHT 150; weather keeps base+125, vitals base+40 (see pages/weather.js, vitals.js);
  // the lyrics mode widens the island to LYRICS_WIDTH 720 (see pages/media.js).
  const PAGE_H={weather:275,vitals:190};
  const PAGE_W={lyrics:720};
  function render(root){
    const open=root.dataset.open==='1';
    const page=root.dataset.page||'music';
    const tabs=TABS.map(([id,f,l])=>{
      const on=id===page;
      return `<button class="notchfolk-tab nfk-tab${on?' checked':''}" data-tab="${id}" aria-current="${on}" aria-label="${l}">${ico(f,'nfk-tab-ico')}${on?`<span class="notchfolk-tab-label">${l}</span>`:''}</button>`;
    }).join('');
    root.style.width=(PAGE_W[page]||600)+'px';
    root.innerHTML=`<div class="nfk-shell">
      <div class="nfk-compact" role="button" tabindex="0" aria-label="Open the island">
        <img class="nfk-cover" src="covers/sunset.webp" alt="">
        <span class="nfk-clock-c">09:41</span>
        <span class="nfk-bars"><i style="height:6px"></i><i style="height:14px"></i><i style="height:9px"></i><i style="height:5px"></i></span>
      </div>
      <div class="notchfolk-header nfk-bar">
        <div class="notchfolk-header-clock"><span class="notchfolk-header-date">Sel 17 Nov</span><span class="notchfolk-header-time">18:33</span></div>
        <div class="notchfolk-tabs nfk-tabs">${tabs}</div>
      </div>
      <div class="nfk-page" style="height:${PAGE_H[page]||150}px;width:${PAGE_W[page]||600}px">${(P[page]||P.music)(root)}</div>
    </div>`;
    root.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();root.dataset.page=b.dataset.tab;render(root);}));
    root.querySelector('.nfk-compact').addEventListener('click',()=>{root.dataset.open='1';render(root);});
    if(root.dataset.cycle==='1'){
      clearInterval(root._nfkCycle);
      root._nfkCycle=setInterval(()=>{
        const n=(parseInt(root.dataset.step||'1',10)%5)+1;
        root.dataset.step=String(n); render(root);
      },5000);
    }
    const bar=root.querySelector('.nfk-bar');
    if(bar) bar.addEventListener('dblclick',()=>{root.dataset.open='0';render(root);});
    const host=root.parentElement;
    if(host&&host.classList.contains('nfk-slot')) fit(host);
  }
  function fit(slot){
    const island=slot.querySelector('.nfk-i'); if(!island) return;
    const compact=island.dataset.open==='0';
    const base=compact?232:(island.dataset.page==='lyrics'?720:600);
    const host=slot.parentElement||slot;
    const avail=host.getBoundingClientRect().width||base;
    const z=Math.min(1,avail/base);
    island.style.zoom=z;
    slot.style.width=(base*z)+'px';
  }
  function mountSlots(){
    const stageEl=document.getElementById('nfkStageIsland');
  if(stageEl){
    const openStage=()=>{ if(stageEl.dataset.open==='0'){ stageEl.dataset.page='lyrics'; window.NotchfolkIsland.apply(stageEl,{page:'lyrics',open:true}); } };
    setTimeout(openStage,60); setTimeout(openStage,600); setTimeout(openStage,1500);
  }
  document.querySelectorAll('.nfk-slot[data-page]').forEach(slot=>{
      if(slot.dataset.done) return; slot.dataset.done='1';
      const el=document.createElement('div');
      el.className='nfk-i'; el.dataset.open=slot.dataset.open||'1'; el.dataset.page=slot.dataset.page;
      if(slot.dataset.step) el.dataset.step=slot.dataset.step;
      if(slot.dataset.cycle) el.dataset.cycle=slot.dataset.cycle;
      slot.style.overflow='hidden';
      slot.appendChild(el); render(el);
      requestAnimationFrame(()=>fit(slot)); setTimeout(()=>fit(slot),120);
      if(window.ResizeObserver) new ResizeObserver(()=>fit(slot)).observe(slot.parentElement||slot);
    });
  }
  function mountAll(){ document.querySelectorAll('.nfk-i').forEach(render); mountSlots(); }
  window.NotchfolkIsland={
    mountAll,
    apply(root,{page,open}){ if(page)root.dataset.page=page; if(open!==undefined)root.dataset.open=open?'1':'0'; render(root); },
    setPage(root,page){root.dataset.page=page;root.dataset.open='1';render(root);},
  };

  // pages section: site tablist drives the live island
  const PAGES=[['music','music'],['synced lyrics','lyrics'],['assistant','agents'],['notifications','notifications'],['focus','timer'],['reminders','tasks'],['calendar','calendar'],['clipboard','shelf'],['files tray','shelf'],['devices','devices'],['ai usage','usage'],['screen time','vitals']];
  document.addEventListener('click',(e)=>{
    const t=e.target.closest('[role="tab"]');
    if(!t) return;
    const big=document.getElementById('nfk-pages-slot');
    if(!big) return;
    const norm=t.textContent.replace(/\s+/g,' ').trim().replace(/^new\s*/i,'');
    const low=norm.toLowerCase();
    const hit=PAGES.find(([k])=>low.startsWith(k));
    if(!hit) return;
    const label=norm.slice(0,hit[0].length);
    const desc=norm.slice(hit[0].length).trim();
    big.dataset.page=hit[1];
    const inner=big.querySelector('.nfk-i');
    if(inner) window.NotchfolkIsland.setPage(inner,hit[1]);
    const cap=document.querySelector('.page-in');
    if(cap&&desc) cap.innerHTML='<span class="font-semibold text-white">'+label+'.</span> '+desc;
  },true);

  // demo section: the chip row drives the demo island
  const CHIPS=[['ask the assistant','agents'],['claude code asks','agents'],['sing along','lyrics'],['meeting in 5','calendar'],['plug in','devices'],['more','tasks']];
  document.addEventListener('click',(e)=>{
    const btn=e.target.closest('button');
    if(!btn) return;
    const label=btn.textContent.replace(/\s+/g,' ').trim().toLowerCase();
    const hit=CHIPS.find(([k])=>label===k||label.startsWith(k));
    if(!hit) return;
    const slot=document.getElementById('nfk-demo-slot')||document.querySelector('.nfk-slot[data-page]');
    if(!slot) return;
    slot.dataset.page=hit[1];
    const inner=slot.querySelector('.nfk-i');
    if(inner) window.NotchfolkIsland.setPage(inner,hit[1]);
  },true);

  // screenshots stage: its tab row drives the stage island
  const STAGE=[['at rest',null],['lyrics','lyrics'],['assistant','agents'],['devices','devices'],['alerts','notifications']];
  document.addEventListener('click',(e)=>{
    const t=e.target.closest('[role="tab"],button');
    if(!t) return;
    const low=t.textContent.replace(/\s+/g,' ').trim().toLowerCase();
    if(low.length>14) return;
    const hit=STAGE.find(([k])=>low===k);
    const stage=document.getElementById('nfkStageIsland');
    if(!hit||!stage) return;
    if(hit[1]===null){ stage.dataset.open='0'; }
    else { stage.dataset.open='1'; stage.dataset.page=hit[1]; }
    window.NotchfolkIsland.apply(stage,{page:hit[1]||stage.dataset.page,open:hit[1]!==null});
  },true);
  if(document.readyState!=='loading') mountAll(); else document.addEventListener('DOMContentLoaded',mountAll);
})();
