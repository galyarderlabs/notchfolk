/* Notchfolk island for the web: real DOM structure and class names from gnome-extension/src, styled by
   gnome-extension/stylesheet.css (ported in real-island.css). */
(function(){
  const contexts=new WeakMap();
  const cleanups=new WeakMap();
  const generations=new WeakMap();
  const resizeObservers=new WeakMap();
  const visibilityObservers=new WeakMap();
  const suspended=new WeakSet();

  function clearCycle(root){
    if(root._nfkCycle===undefined||root._nfkCycle===null) return;
    clearInterval(root._nfkCycle);
    root._nfkCycle=null;
  }
  function invalidate(root){
    const generation=(generations.get(root)||0)+1;
    generations.set(root,generation);
    const cleanup=cleanups.get(root);
    if(cleanup) cleanup();
    cleanups.delete(root);
    return generation;
  }
  function suspend(root){
    suspended.add(root);
    invalidate(root);
    clearCycle(root);
    resizeObservers.get(root)?.disconnect();
  }
  function remove(root){
    suspend(root);
    visibilityObservers.get(root)?.disconnect();
    visibilityObservers.delete(root);
    resizeObservers.delete(root);
    contexts.delete(root);
  }
  function observeResize(root){
    if(suspended.has(root)) return;
    const slot=root.parentElement;
    if(!slot||!window.ResizeObserver) return;
    let observer=resizeObservers.get(root);
    if(!observer){
      observer=new window.ResizeObserver(()=>fit(slot));
      resizeObservers.set(root,observer);
    }
    observer.observe(slot.parentElement||slot);
  }
  function observeVisibility(root){
    if(root.isConnected===false||!window.IntersectionObserver) return;
    let observer=visibilityObservers.get(root);
    if(!observer){
      observer=new window.IntersectionObserver(entries=>{
        const entry=entries.at(-1);
        if(!entry||entry.target!==root) return;
        if(entry.isIntersecting){
          if(entry.target.isConnected===false){ remove(root); return; }
          if(!suspended.has(root)) return;
          suspended.delete(root);
          render(root);
          observeResize(root);
          observeVisibility(root);
        }else if(entry.target.isConnected===false){
          remove(root);
        }else if(!suspended.has(root)){
          suspend(root);
        }
      });
      visibilityObservers.set(root,observer);
    }
    observer.observe(root);
  }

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

  const realPage=n=>(root)=>'<div class="nfk-real" data-real="'+n+'"></div>';
  const P={
    music(){
      return `<div class="notchfolk-page notchfolk-media"><div class="notchfolk-player">
        <div class="nfk-artwrap"><img class="notchfolk-art" src="covers/bleachers.png" alt="Album cover" width="104" height="104"><span class="notchfolk-app-badge">${ico('notchfolk-music.svg')}</span></div>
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
            <span class="notchfolk-time notchfolk-time-end">−3:07</span>
          </div>
          <div class="notchfolk-transport">
            ${btn('notchfolk-backward-symbolic.svg')}
            ${btn('notchfolk-pause-symbolic.svg','notchfolk-pause')}
            ${btn('notchfolk-forward-symbolic.svg')}
          </div>
        </div>
      </div></div>`;
    },
    lyrics(){
      // Structure and sizes from gnome-extension/src/pages/lyrics.js + media.js and stylesheet.css:
      // left side 232 wide, 26 gap, cover 64, lyric lines 18px/700, the rest scaled down and dimmed.
      const line=(text,state)=>`<span class="notchfolk-lyric-line" style="opacity:${state==='now'?1:state==='past'?0.62:0.42} !important;font-size:${state==='now'?18:state==='past'?15:13}px !important;font-weight:${state==='now'?700:500} !important;">${text}</span>`;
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
      const C=2*Math.PI*34;
      return `<div class="notchfolk-page notchfolk-timer">
        <span class="notchfolk-timer-ring-wrap"><svg width="86" height="86" viewBox="0 0 86 86">
          <circle cx="43" cy="43" r="34" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="3"/>
          <circle cx="43" cy="43" r="34" fill="none" stroke="#ff453a" stroke-width="3" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*0.18}" transform="rotate(-90 43 43)"/>
        </svg><span class="notchfolk-timer-glyph">${ico('notchfolk-timer.svg')}</span></span>
        <div class="notchfolk-timer-main"><span class="notchfolk-timer-time">40:42</span><span class="notchfolk-timer-phase">Focus</span>
          <div class="notchfolk-steppers">
            <span class="notchfolk-stepper"><span class="notchfolk-stepper-name">Work</span><span class="notchfolk-stepper-value">60</span><button class="notchfolk-stepper-button">−</button><button class="notchfolk-stepper-button">+</button></span>
            <span class="notchfolk-stepper"><span class="notchfolk-stepper-name">Break</span><span class="notchfolk-stepper-value">15</span><button class="notchfolk-stepper-button">−</button><button class="notchfolk-stepper-button">+</button></span>
          </div>
        </div>
        <div class="notchfolk-timer-controls">
          <button class="notchfolk-button-round">${ico('notchfolk-play-symbolic.svg')}</button>
          <button class="notchfolk-start-pill notchfolk-phase-focus"><span class="notchfolk-start-pill-box">${ico('notchfolk-play-symbolic.svg')}<span class="notchfolk-start-pill-label">Pause</span></span></button>
        </div>
      </div>`;
    },
    tasks(){
      const row=(t,done)=>`<div class="notchfolk-reminder${done?' notchfolk-reminder-done':''}"><span class="notchfolk-reminder-check">${done?'✓':''}</span><span class="notchfolk-reminder-text">${t}</span></div>`;
      return `<div class="notchfolk-page notchfolk-reminders-layout">
        <div class="notchfolk-reminders-summary">
          <span class="notchfolk-reminders-title">Reminders</span>
          <span class="notchfolk-reminders-progress">1/1</span>
          <span class="notchfolk-reminders-progress-summary">tasks completed</span>
          <div class="notchfolk-reminders-actions">
            <button class="notchfolk-reminders-action notchfolk-reminders-add-action"><span class="notchfolk-reminders-action-contents"><span class="notchfolk-reminders-action-label">Add task</span></span></button>
            <button class="notchfolk-reminders-action"><span class="notchfolk-reminders-action-contents"><span class="notchfolk-reminders-action-label">Edit</span></span></button>
          </div>
        </div>
        <div class="notchfolk-reminders-content"><div class="notchfolk-reminder-list">
          ${row('testy',true)}
        
      </div>`;
    },
    weather(){
      const hour=(t,temp)=>`<div class="notchfolk-weather-hour"><span class="notchfolk-weather-hour-time">${t}</span><span class="notchfolk-weather-hour-icon">${ico('notchfolk-cloud-symbolic.svg')}</span><span class="notchfolk-weather-hour-temp">${temp}</span></div>`;
      const day=(d,ic,hi,lo)=>`<div class="notchfolk-weather-day"><span class="notchfolk-weather-day-name">${d}</span><span class="notchfolk-weather-day-icon">${ico(ic)}</span><span class="notchfolk-weather-day-temps">${hi} <span class="notchfolk-weather-day-low">${lo}</span></span></div>`;
      return `<div class="notchfolk-page notchfolk-weather">
        <div class="notchfolk-weather-column">
          <div class="notchfolk-weather-hero">
            <span class="notchfolk-weather-icon">${ico('notchfolk-moon.svg')}</span>
            <div class="notchfolk-weather-hero-text">
              <span class="notchfolk-weather-temp">28,0 <span class="notchfolk-weather-deg">°C</span></span>
              <span class="notchfolk-weather-place">Bogor, Indonesia</span>
              <span class="notchfolk-weather-cond">Bogor: Few clouds</span>
            </div>
          </div>
          <div class="notchfolk-weather-details">
            <div class="notchfolk-weather-stat"><span class="notchfolk-weather-stat-heading">Wind</span><span class="notchfolk-weather-stat-value">SE 3,7 km/h</span></div>
            <div class="notchfolk-weather-stat"><span class="notchfolk-weather-stat-heading">Daylight</span><span class="notchfolk-weather-stat-value">05:23-17:45</span></div>
            <div class="notchfolk-weather-stat"><span class="notchfolk-weather-stat-heading">Humidity</span><span class="notchfolk-weather-stat-value">79%</span></div>
          </div>
          <div class="notchfolk-weather-days-block"><span class="notchfolk-weather-block-title">5-day forecast</span>
            <div class="notchfolk-weather-days">
              ${day('Kam','notchfolk-cloud-symbolic.svg','27°','23°')}
              ${day('Amb','notchfolk-cloud-symbolic.svg','30°','24°')}
              ${day('Sab','notchfolk-sun-symbolic.svg','31°','24°')}
              ${day('Min','notchfolk-cloud-symbolic.svg','30°','24°')}
              ${day('Sen','notchfolk-cloud-symbolic.svg','29°','23°')}
            </div>
          </div>
        </div>
        <div class="notchfolk-weather-column notchfolk-weather-right">
          <span class="notchfolk-weather-block-title">Hourly forecast</span>
          <div class="notchfolk-weather-forecast">
            <svg viewBox="0 0 320 46" preserveAspectRatio="none" class="notchfolk-weather-curve"><path d="M0 12 L53 20 L106 8 L160 14 L213 30 L266 34 L320 32" fill="none" stroke="#5ac8fa" stroke-width="1.6"/></svg>
            <div class="notchfolk-weather-hours">
              ${hour('Now','28,0°C')}${hour('23','27,4°C')}${hour('00','28,8°C')}${hour('01','28,6°C')}${hour('02','26,5°C')}${hour('03','26,0°C')}${hour('04','26,2°C')}
            </div>
          </div>
          <div class="notchfolk-weather-quakes-block"><span class="notchfolk-weather-quake-heading">Recent earthquakes</span>
            <div class="notchfolk-weather-quakes"><span class="notchfolk-weather-quake-mag">M4.7</span><div class="notchfolk-weather-quake-texts"><span class="notchfolk-weather-quake-title">3 km SSE of Sukabumi, Indonesia</span><span class="notchfolk-weather-quake-sub">101 km · 10 Nov · 14:31 UTC</span></div></div>
          </div>
        </div>
      </div>`;
    },
    vitals(){
      const row=(lab,barPct,val)=>`<div class="nfk-vit-row"><span class="nfk-vit-lab">${lab}</span><span class="nfk-vit-mid">${barPct===null?'':`<i class="nfk-vit-bar" style="width:${barPct}%"></i>`}</span><span class="nfk-vit-val">${val}</span></div>`;
      return `<div class="notchfolk-page notchfolk-vitals nfk-vit">
        <div class="nfk-vit-top">
          <div class="nfk-vit-left"><span class="nfk-vit-pct">15<span class="nfk-vit-unit">%</span></span><span class="nfk-vit-cap">CPU load</span></div>
          <div class="nfk-vit-right"><span class="nfk-vit-temp">73<span class="nfk-vit-unit">°C</span></span><span class="nfk-vit-warm">Warm</span><span class="nfk-vit-cap">Temperature</span></div>
        </div>
        <svg class="nfk-vit-spark" viewBox="0 0 1000 34" preserveAspectRatio="none"><path d="M0 22 L40 26 L80 14 L120 24 L160 10 L200 20 L240 8 L280 18 L320 12 L360 24 L400 9 L440 16 L480 26 L520 12 L560 20 L600 7 L640 18 L680 24 L720 11 L760 20 L800 9 L840 22 L880 13 L920 19 L960 10 L1000 16" fill="none" stroke="#ffd60a" stroke-width="1.6"/></svg>
        <div class="nfk-vit-rows">
          <div class="nfk-vit-row"><span class="nfk-vit-lab">Cores</span><span class="nfk-vit-bars">${Array.from({length:16}).map((_,k)=>`<i style="height:${4+((k*7)%9)}px"></i>`).join('')}</span><span class="nfk-vit-val">1.80 GHz</span></div>
          ${row('Load',null,'2.75 · 1.07 · 0.46 · 323 proc')}
          ${row('Memory',32,'32% · 4.8 GB / 15.2 GB')}
          ${row('Swap',0,'0% · 0 MB / 15.2 GB')}
          ${row('Disk',76,'76% · 181.8 GB / 238.2 GB')}
        </div>
      </div>`;
    },
    call(){
      return `<div class="notchfolk-page notchfolk-call">
        <div class="notchfolk-call-preview"><span class="notchfolk-call-placeholder">${ico('notchfolk-phone.svg')}</span></div>
        <div class="notchfolk-call-side">
          <div class="notchfolk-call-head"><span class="notchfolk-call-name">${ico('notchfolk-phone-symbolic.svg')} telegram-desktop</span></div>
          <div class="notchfolk-call-status"><span class="notchfolk-call-kind">Voice call ·</span><span class="notchfolk-call-duration">0:08</span></div>
          <div class="notchfolk-call-controls">
            <span class="notchfolk-call-control-box"><button class="notchfolk-call-control">${ico('notchfolk-headphones.svg')}</button><span class="notchfolk-call-control-label">Mute</span></span>
            <span class="notchfolk-call-control-box"><button class="notchfolk-call-control">${ico('notchfolk-phone.svg')}</button><span class="notchfolk-call-control-label">Open</span></span>
          </div>
        </div>
      </div>`;
    },
    usage(){
      const limit=(name,pct,reset,color)=>`<div class="notchfolk-usage-limit">
          <div class="notchfolk-usage-line"><span class="notchfolk-usage-window">${name}</span><span class="notchfolk-usage-reset">${reset}</span><span class="notchfolk-usage-percent">${pct}%</span></div>
          <div class="notchfolk-usage-track"><div class="notchfolk-usage-fill" style="width:${pct}%;background:${color}"></div></div>
        </div>`;
      return `<div class="notchfolk-page notchfolk-usage">
        <div class="notchfolk-usage-content">
          <div class="notchfolk-usage-head"><span class="notchfolk-usage-mark">${ico('notchfolk-claude.svg')}</span><span class="notchfolk-usage-name">Claude</span><span class="notchfolk-usage-plan">Max</span><span class="notchfolk-usage-stamp">Updated 10:56</span></div>
          <div class="notchfolk-usage-limits">
            ${limit('5 hours',42,'resets in 2h 18m','#ff9f0a')}
            ${limit('Week',18,'resets in 4d','#ff9f0a')}
          </div>
        </div>
        <div class="notchfolk-usage-dots"><span class="notchfolk-usage-dot shown"></span><span class="notchfolk-usage-dot"></span><span class="notchfolk-usage-dot"></span></div>
      </div>`;
    },
    devices(){
      return `<div class="notchfolk-page notchfolk-devices-page">
        <div class="notchfolk-device-card">
          <span class="notchfolk-device-icon">${ico('notchfolk-devices.svg')}</span>
          <div class="notchfolk-device-texts">
            <span class="notchfolk-device-name">galyarder</span>
            <span class="notchfolk-device-status"><span class="notchfolk-device-dot"></span>Connected via GSConnect</span>
          </div>
          <span class="notchfolk-device-battery"><span class="notchfolk-device-power">Battery</span><span class="notchfolk-device-power">Not charging</span></span><span class="notchfolk-device-ring"><svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3"/><circle cx="17" cy="17" r="14" fill="none" stroke="#30d158" stroke-width="3" stroke-linecap="round" stroke-dasharray="88" stroke-dashoffset="44" transform="rotate(-90 17 17)"/></svg><span class="notchfolk-device-ring-text">50%</span></span>
          <div class="notchfolk-device-actions">
            <button class="notchfolk-pill notchfolk-pill-small">${ico('notchfolk-phone.svg')}Ring phone</button>
            <button class="notchfolk-pill notchfolk-pill-small">${ico('notchfolk-shelf.svg')}Send clipboard</button>
          </div>
        </div>
      </div>`;
    },
    shelf(root){
      const tab=(root&&root.dataset.shelfTab)||'clip';
      const dims=['1024×1024','736×736','1200×1593','736×414','736×414','736×414'];
      const when=['now','now','now','now','now','1m'];
      const cards=dims.map((d,i)=>`<div class="notchfolk-shelf-card"><img src="shelf/shot-${i+1}.png" alt=""><span class="notchfolk-shelf-badge">${ico('notchfolk-shelf.svg')}${when[i]}</span><span class="notchfolk-shelf-dims">${d}</span></div>`).join('');
      const addCard='<div class="notchfolk-shelf-card notchfolk-shelf-add"><span>+</span></div>';
      const fileList=[
        ['EASY-L.pdf','#c0392b','PDF'],['Investigasi-dan-P.it.pdf','#2d6cdf','PDF'],['Atomic-Habits_Pe.s.pdf','#e67e22','PDF'],
        ['Beginner_Unders.e.pdf','#16a085','PDF'],['bitcoin.pdf','#f1c40f','PDF'],['SejarahDunia_.pdf','#8e44ad','PDF'],
        ['atomic-habits_.webp','#d35400','WEBP'],['Freends-h-owtown.webp','#2980b9','WEBP'],['The 48 Laws Of Power.pdf','#c0392b','PDF'],
        ['newbd.docx','#3498db','DOCX'],['book.pdf','#27ae60','PDF'],['notes.txt','#7f8c8d','TXT']
      ];
      const filesHtml=fileList.map(([n,c,k])=>`<div class="nfk-file"><div class="nfk-fthumb" style="--c:${c}"><i></i><i></i><i></i><i></i><span>${k}</span></div><span class="nfk-fx">×</span><div class="nfk-fname">${n}</div></div>`).join('');
      const body = tab==='files'
        ? `<div class="notchfolk-shelf-strip nfk-shelf-files">${filesHtml}</div>`
        : (tab==='phone'
          ? `<div class="notchfolk-shelf-strip nfk-shelf-phone"><div class="nfk-phone-empty">${ico('notchfolk-phone.svg')}<span>Phone clipboard is empty</span><em>Copy something on galyarder's phone and it shows up here.</em></div></div>`
          : `<div class="notchfolk-shelf-strip">${cards}${addCard}</div>`);
      return `<div class="notchfolk-page notchfolk-shelf">
        <div class="notchfolk-shelf-bar">
          <span class="notchfolk-segmented"><span class="notchfolk-segment ${tab==='clip'?'checked':''}" data-shelf="clip">Clipboard</span><span class="notchfolk-segment ${tab==='files'?'checked':''}" data-shelf="files">Files</span><span class="notchfolk-segment ${tab==='phone'?'checked':''}" data-shelf="phone">Phone</span></span>
          <span class="notchfolk-shelf-filters">${ico('notchfolk-shelf.svg')}${ico('notchfolk-apps.svg')}${ico('notchfolk-terminal.svg')}</span>
          ${tab==='files'?`<span class="notchfolk-shelf-hintrow"><span class="notchfolk-shelf-hint">13 of 14 · click to copy, or drag into any app</span><button class="notchfolk-pill notchfolk-pill-small">${ico('notchfolk-phone.svg')}Phone</button></span>`:`<span class="notchfolk-shelf-tools">${ico('notchfolk-apps.svg')}${ico('notchfolk-shelf.svg')}</span>`}
        </div>
        ${body}
      </div>`;
    },
    agents(){
      return `<div class="notchfolk-page notchfolk-chat">
        <div class="notchfolk-chat-header">
          <span class="notchfolk-chat-title">Conversation</span>
          <button class="notchfolk-chat-control notchfolk-chat-new"><span class="notchfolk-chat-control-content"><span class="notchfolk-chat-control-label">+ New chat</span></span></button>
          <button class="notchfolk-chat-control notchfolk-chat-history"><span class="notchfolk-chat-control-content"><span class="notchfolk-chat-control-label">History</span></span></button>
          <button class="notchfolk-chat-close">×</button>
        </div>
        <div class="notchfolk-chat-list">
          <span class="notchfolk-chat-time">14:46</span>
          <div class="notchfolk-chat-user"><span class="notchfolk-chat-user-text">Hai! Kamu balik lagi setelah empat jam.</span></div>
          <div class="notchfolk-chat-reply-row"><span class="nfk-chat-avatar">${ico('notchfolk-apps.svg')}</span><span class="notchfolk-chat-reply">Yang tadi masang menginstall: film craft belum terpasang, build-nya kepotong di tengah. Sisanya tinggal sedikit karena cache cargo-nya masih ada. Mau lanjut sekarang, atau ada yang lain dulu?</span></div>
        </div>
        <div class="nfk-voice-row"><span class="nfk-face"></span><span class="notchfolk-voice-entry">Ask anything…</span><button class="notchfolk-voice-send notchfolk-voice-send-mic">${ico('notchfolk-mic-symbolic.svg')}</button></div>
      </div>`;
    },
    notifications(){
      const card=(title,body,when,glyph)=>`<div class="notchfolk-notification-row"><div class="notchfolk-notification">
          <span class="notchfolk-notification-glyph">${ico(glyph)}</span>
          <div class="notchfolk-notification-texts"><span class="notchfolk-notification-title">${title}</span><span class="notchfolk-notification-body">${body}</span></div>
          ${when?`<span class="notchfolk-notification-time">${when}</span>`:""}<button class="notchfolk-notification-dismiss">×</button>
        </div></div>`;
      return `<div class="notchfolk-page notchfolk-notifications">
        <div class="notchfolk-notifications-bar">
          <span class="notchfolk-notifications-heading">Notifications</span>
          <button class="notchfolk-button-round notchfolk-button-small notchfolk-dnd-toggle">${ico('notchfolk-bell.svg')}</button>
          <button class="notchfolk-pill notchfolk-pill-small notchfolk-notifications-clear">Clear</button>
        </div>
        <div class="notchfolk-notification-list">
          ${card('Telegram','OxGalyarder · 📡 Radar AI Harian (2026-11-06) · Berikut 3 terobosan dan riset AI paling krusial hari ini: 1. **Akselerasi Pengembangan AI Secara Rekursif (Recursive Self-Improvement)** - **Judea Bersia/Ristev**: *Anthropic’s models improving nearly twice as fast with help from AI, study finds* | **The Star / Reuters**(https://www.thestar.com.my/…','','notchfolk-bell.svg')}
        </div>
      </div>`;
    },

    // the extension's Focus tab renders timer.js and its Reminders tab renders tasks.js
    focus(){ return P.timer.apply(this,arguments); },
    reminders(){ return P.tasks.apply(this,arguments); },
    calories(){
      return `<div class="notchfolk-page notchfolk-calories">
        <div class="notchfolk-calorie-layout">
          <div class="notchfolk-calorie-left">
            <div class="notchfolk-calorie-ring">
              <svg width="78" height="78" viewBox="0 0 78 78"><circle cx="39" cy="39" r="34" fill="none" stroke="rgba(255,69,58,.25)" stroke-width="7"/><circle cx="39" cy="39" r="34" fill="none" stroke="#ff453a" stroke-width="7" stroke-linecap="round" stroke-dasharray="213" stroke-dashoffset="143" transform="rotate(-90 39 39)"/></svg>
              <div class="notchfolk-calorie-ring-text"><span class="notchfolk-calorie-flame">650</span><span class="notchfolk-calorie-unit">kcal</span></div>
            </div>
            <span class="notchfolk-calorie-goal">33% of 2,000 kcal</span>
            <span class="notchfolk-calorie-left-text">1,350 kcal left</span>
          </div>
          <div class="notchfolk-calorie-right">
            <div class="notchfolk-calorie-header"><span class="notchfolk-calorie-title">Today’s Intake</span><span class="notchfolk-calorie-count">1 meal</span></div>
            <div class="notchfolk-calorie-scroll">
              <div class="notchfolk-calorie-row"><span class="notchfolk-calorie-food">Nasi goreng + telur ceplok (estimasi: porsi standar)</span><span class="notchfolk-calorie-kcal">+650 kcal</span><button class="notchfolk-calorie-remove">×</button></div>
            </div>
            <div class="notchfolk-calorie-form"><span class="notchfolk-calorie-field notchfolk-calorie-field-food">Food item…</span><span class="notchfolk-calorie-field notchfolk-calorie-field-kcal">kcal</span><button class="notchfolk-calorie-add">+</button></div>
          </div>
        </div>
      </div>`;
    },
    water(){
      return `<div class="notchfolk-page notchfolk-water">
        <div class="notchfolk-water-layout">
          <div class="notchfolk-water-left">
            <div class="notchfolk-water-heading"><svg viewBox="0 0 24 24" width="14" height="14" fill="#0a84ff"><path d="M12 2c4 5.5 6 8.6 6 11a6 6 0 1 1-12 0c0-2.4 2-5.5 6-11z"/></svg><span>Water Reminder</span></div>
            <div class="notchfolk-water-amount"><span class="notchfolk-water-value">0.8</span><span class="notchfolk-water-goal">/ 2.0 L</span></div>
            <span class="notchfolk-water-summary">Today · 38% · 1.3 L left</span>
            <span class="notchfolk-water-progress-track"><span class="notchfolk-water-progress-fill" style="width:38%"></span></span>
            <div class="notchfolk-water-actions">
              <button class="notchfolk-water-button notchfolk-water-drink"><span class="notchfolk-water-button-contents">Drink 250 ml</span></button>
              <button class="notchfolk-water-button notchfolk-water-settings"><span class="notchfolk-water-button-contents">Settings</span></button>
            </div>
          </div>
          <div class="notchfolk-water-chart">
            <span class="notchfolk-water-axis" style="top:2px">800</span><span class="notchfolk-water-axis" style="top:44%">400</span><span class="notchfolk-water-axis" style="bottom:14px">0 ml</span>
            <span class="notchfolk-water-bar" style="left:52%;height:52%"></span>
            <div class="notchfolk-water-hours"><span>06</span><span>09</span><span>12</span><span>15</span><span>18</span><span>21</span><span>00</span></div>
          </div>
        </div>
      </div>`;
    },
    terminal(){
      const out=[
        ['notchfolk 1.5.0',''],
        ['Service: running',''],
        ['Voice assistant:',''],
        ['  Speech recognition: /home/galyarder/.local/bin/notchfolk-whisper (models: medium), on the processor (integrated graphics are not used)',''],
        ['  Claude Code: /home/galyarder/.local/bin/claude (signed in)',''],
        ['  Codex: /home/galyarder/.npm/versions/node/v24.15.0/bin/codex (signed in)',''],
        ['  Grok: not installed','cursor']
      ];
      return `<div class="notchfolk-page nfk-term">
        <div class="nfk-term-dock"><span>~</span></div>
        <div class="nfk-term-window">
          <div class="nfk-term-head">
            <span class="nfk-term-pill">Thu 19 Nov – 18:42</span>
            <span class="nfk-term-chip"></span>
            <span class="nfk-term-actions"><i></i><i>+</i><i>×</i><i>⧉</i></span>
          </div>
          <div class="nfk-term-counter">18:42 [12/57]</div>
          <div class="nfk-term-body">
            <div class="nfk-term-line"><span class="nfk-term-ps">~ 18:42</span><span class="nfk-term-cmd">notchfolk --doctor</span></div>
            ${out.map(([t,c])=>`<div class="nfk-term-out">${t.replace(/&/g,'&amp;').replace(/</g,'&lt;')}${c==='cursor'?'<span class="nfk-term-cursor"></span>':''}</div>`).join('')}
          </div>
        </div>
      </div>`;
    },
    router(){
      const rows=[['gpt-6-luna','339K → 29','1hago'],['gpt-6-luna','336K → 15','2hago'],['agnes-3.0-flash','8K → 6','2hago'],
        ['gpt-6-luna','338K → 248','2hago'],['deepseek-v4-1-flash-1017','9K → 153','2hago'],['agnes-3.0-flash','42K → 156','2hago'],
        ['gpt-6-luna','337K → 103','2hago'],['agnes-3.0-flash','41K → 56','2hago'],['agnes-3.0-flash','41K → 53','2hago']];
      return `<div class="notchfolk-page nfk-router">
        <div class="nfk-r-head">
          <span class="nfk-r-ico">${ico('notchfolk-router.svg')}</span>
          <span class="nfk-r-title">Router</span>
          <span class="nfk-r-chip"><i></i>Connected</span>
          <span class="nfk-r-seg"><b>Today</b><b class="on">24h</b><b>7d</b></span>
        </div>
        <div class="nfk-r-stats">
          <div class="nfk-r-card"><span>Req/events</span><b>7,349</b></div>
          <div class="nfk-r-card"><span>Tokens in / out</span><b>643.8M / 4.8M</b></div>
          <div class="nfk-r-card"><span>Est. cost</span><b>$54.53</b></div>
        </div>
        <div class="nfk-r-grid">
          <div class="nfk-r-left">
            <div class="nfk-r-labelrow"><span>Activity</span><span class="nfk-r-sub">10 recent</span></div>
            <svg class="nfk-r-chart" viewBox="0 0 430 160" preserveAspectRatio="none">
              <defs><linearGradient id="nfkRG" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="rgba(63,207,142,.45)"/><stop offset="100%" stop-color="rgba(63,207,142,0)"/>
              </linearGradient></defs>
              <polygon points="0,118 55,118 105,62 140,118 165,86 205,140 240,104 275,148 320,58 355,96 390,42 430,34 430,160 0,160" fill="url(#nfkRG)"/>
              <polyline points="0,118 55,118 105,62 140,118 165,86 205,140 240,104 275,148 320,58 355,96 390,42 430,34" fill="none" stroke="#3fcf8e" stroke-width="1.6"/>
            </svg>
            <div class="nfk-r-top">TOP deepseek-v4-1-flash-1017 (mistral) · 498.4M</div>
          </div>
          <div class="nfk-r-right">
            <div class="nfk-r-labelrow"><span>Recent requests</span><span class="nfk-r-sub">7,349 total</span></div>
            ${rows.map(([m,t,w])=>`<div class="nfk-r-row"><span class="nfk-r-model">${m}</span><span class="nfk-r-tok">${t}</span><span class="nfk-r-ok">OK</span><span class="nfk-r-when">${w}</span></div>`).join('')}
          </div>
        </div>
      </div>`;
    },
    prayer(){
      return `<div class="notchfolk-page notchfolk-prayer">
        <div class="notchfolk-prayer-heading">${ico('notchfolk-prayer.svg')}<span>Prayer</span><span class="notchfolk-prayer-place">Bogor · Sel 17 Nov</span></div>
        <div class="notchfolk-prayer-hero">
          <div class="notchfolk-prayer-column">
            <div class="notchfolk-prayer-next">
              <div class="notchfolk-prayer-hero-top"><span class="notchfolk-prayer-upnext">UP NEXT</span><span class="notchfolk-prayer-next-icon">${ico('notchfolk-moon.svg')}</span></div>
              <span class="notchfolk-prayer-next-name">Isya</span>
              <div class="notchfolk-prayer-next-details"><span class="notchfolk-prayer-next-time">19:04</span><span class="notchfolk-prayer-next-in">in 42m</span></div>
              <span class="notchfolk-prayer-progress-track"><span class="notchfolk-prayer-progress-fill" style="width:42%"></span></span>
            </div>
          </div>
          <div class="notchfolk-prayer-arc">
            <svg viewBox="0 0 420 120" preserveAspectRatio="none" class="notchfolk-prayer-arc-svg">
              <path d="M10 108 Q210 24 410 108" fill="none" stroke="rgba(10,132,255,.45)" stroke-width="2"/>
              <path d="M10 108 Q210 24 410 108" fill="none" stroke="#0a84ff" stroke-width="2" stroke-dasharray="330 400"/>
              <circle cx="110" cy="82" r="3" fill="#0a84ff"/><circle cx="210" cy="82" r="3" fill="#0a84ff"/><circle cx="310" cy="82" r="3" fill="#0a84ff"/><circle cx="410" cy="108" r="5" fill="#ffd60a"/>
            </svg>
            <div class="notchfolk-prayer-timeline">
              <div class="notchfolk-prayer-row"><span class="notchfolk-prayer-name">Subuh</span><span class="notchfolk-prayer-time">04:02</span></div>
              <div class="notchfolk-prayer-row"><span class="notchfolk-prayer-name">Dzuhur</span><span class="notchfolk-prayer-time">11:38</span></div>
              <div class="notchfolk-prayer-row"><span class="notchfolk-prayer-name">Ashar</span><span class="notchfolk-prayer-time">16:01</span></div>
              <div class="notchfolk-prayer-row"><span class="notchfolk-prayer-name">Maghrib</span><span class="notchfolk-prayer-time">17:50</span></div>
              <div class="notchfolk-prayer-row"><span class="notchfolk-prayer-name">Isya</span><span class="notchfolk-prayer-time notchfolk-prayer-next-t">19:04</span></div>
            </div>
            <div class="notchfolk-prayer-footer">Adzan · Ashar</div>
          </div>
        </div>
      </div>`;
    },
    apps(){
      const row=(letter,color,name,pct,time)=>`<div class="notchfolk-apps-row"><span class="notchfolk-apps-icon" style="background:${color}">${letter}</span><span class="notchfolk-apps-name">${name}</span><span class="notchfolk-apps-meter"><i style="width:${pct}%"></i><b style="left:${pct}%"></b></span><span class="notchfolk-apps-time">${time}</span></div>`;
      return `<div class="notchfolk-page notchfolk-apps">
        <div class="notchfolk-apps-head"><span class="notchfolk-apps-title">App Usage</span><span class="notchfolk-apps-total">1h 56m today</span>
          <span class="notchfolk-apps-range"><span class="notchfolk-apps-range-item on">Today</span><span class="notchfolk-apps-range-item">7 days</span><span class="notchfolk-apps-range-item">30 days</span></span></div>
        <div class="notchfolk-apps-list">
          ${row('F','#ff5f1f','Firefox',100,'1h 36m')}
          ${row('C','#10a37f','ChatGPT',4,'7m')}
          ${row('M','#2f6bff','Muse',3,'6m')}
          ${row('F','#3b82f6','Files',2,'3m')}
        </div>
      </div>`;
    },
    phone(){
      // shelf's Phone segment: pair a phone by scanning, as pages/shelf.js shows it
      let seed=7; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
      const N=25; let cells='';
      const finder=(x,y)=>`<rect x="${x}" y="${y}" width="7" height="7" fill="#000"/><rect x="${x+1}" y="${y+1}" width="5" height="5" fill="#fff"/><rect x="${x+2}" y="${y+2}" width="3" height="3" fill="#000"/>`;
      const inFinder=(x,y)=>((x<8&&y<8)||(x>N-9&&y<8)||(x<8&&y>N-9));
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){ if(inFinder(x,y))continue; if(rnd()>0.52) cells+=`<rect x="${x}" y="${y}" width="1" height="1" fill="#000"/>`; }
      const qr=`<svg viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges"><rect width="${N}" height="${N}" fill="#fff"/>${cells}${finder(0,0)}${finder(N-7,0)}${finder(0,N-7)}</svg>`;
      return `<div class="notchfolk-page notchfolk-shelf notchfolk-phone-page">
        <div class="notchfolk-shelf-bar">
          <span class="notchfolk-segmented"><span class="notchfolk-segment">Clipboard</span><span class="notchfolk-segment">Files</span><span class="notchfolk-segment checked">Phone</span></span>
          <span class="notchfolk-shelf-filters">${ico('notchfolk-shelf.svg')}${ico('notchfolk-apps.svg')}${ico('notchfolk-terminal.svg')}</span>
          <span class="notchfolk-shelf-tools">${ico('notchfolk-apps.svg')}${ico('notchfolk-shelf.svg')}</span>
        </div>
        <div class="nfk-phone-body">
          <div class="nfk-phone-texts">
            <span class="nfk-phone-title">Scan with your phone</span>
            <span class="nfk-phone-status"><span class="notchfolk-device-dot"></span>Android phone · Chrome · 192.168.100.9 · away</span>
          </div>
          <button class="notchfolk-pill notchfolk-pill-small nfk-phone-stop">Stop</button>
          <div class="nfk-phone-qr">${qr}</div>
        </div>
      </div>`;
    },
    calendar(){
      const days=[];
      for(let i=0;i<30;i++){ const d=i+1; const cls=d===6?'notchfolk-cal-day today':'notchfolk-cal-day'; days.push(`<span class="notchfolk-cal-cell"><span class="${cls}">${d}</span></span>`); }
      const wd=['M','S','S','R','K','J','S'].map((d,i)=>`<span class="notchfolk-cal-weekday${i>4?' weekend':''}">${d}</span>`).join('');
      return `<div class="notchfolk-page notchfolk-calendar-layout">
        <div class="notchfolk-cal-month">
          <div class="notchfolk-cal-month-header"><span class="notchfolk-cal-month-name">NOVEMBER</span><span class="notchfolk-cal-year">2026</span><span class="notchfolk-cal-month-arrows"><button class="notchfolk-cal-arrow">‹</button><button class="notchfolk-cal-arrow">›</button></span><button class="notchfolk-cal-gear">${ico('notchfolk-gear-symbolic.svg')}</button></div>
          <div class="notchfolk-cal-weekdays">${wd}</div>
          <div class="notchfolk-cal-grid">${days.join('')}</div>
        </div>
        <div class="notchfolk-cal-agenda">
          <div class="notchfolk-cal-day-header"><span class="notchfolk-cal-day-name">Today, 6 November</span></div>
          <div class="notchfolk-cal-add">+ Add event · e.g. Dinner 20:00</div>
          <div class="notchfolk-cal-event"><span class="notchfolk-cal-event-dot" style="background:#ff453a"></span><span class="notchfolk-cal-event-title">R&D OAA</span><span class="notchfolk-cal-event-time">15:00</span><button class="notchfolk-cal-event-remove">×</button></div>
          <div class="notchfolk-cal-event"><span class="notchfolk-cal-event-dot" style="background:#ff9f0a"></span><span class="notchfolk-cal-event-title">Design QBits</span><span class="notchfolk-cal-event-time">20:00</span><button class="notchfolk-cal-event-remove">×</button></div>
          <div class="notchfolk-cal-footer">Bogor 10:45</div>
        </div>
      </div>`;
    },
  };
  Object.assign(P,{water:realPage('water'),timer:realPage('timer'),prayer:realPage('prayer'),vitals:realPage('vitals'),apps:realPage('apps'),devices:realPage('devices'),notifications:realPage('notifications'),tasks:realPage('tasks'),calendar:realPage('calendar'),music:realPage('music'),usage:realPage('usage'),weather:realPage('weather'),terminal:realPage('terminal'),calories:realPage('calories'),camera:realPage('camera'),lyrics:realPage('lyrics'),phone:realPage('phone'),call:realPage('call'),clips:realPage('clips'),files:realPage('files'),shelf:realPage('shelf'),agents:realPage('agents'),router:realPage('router')});


  // From gnome-extension: PAGE_HEIGHT 150; weather keeps base+125, vitals base+40 (see pages/weather.js, vitals.js);
  // the lyrics mode widens the island to LYRICS_WIDTH 720 (see pages/media.js).
  // Sizes measured from docs/images/*.png, which are 1x: the real island is much wider than the old 600.
  const PAGE_H={music:226,lyrics:184,timer:184,tasks:184,weather:335,vitals:247,call:184,usage:246,devices:197,shelf:200,notifications:184,agents:240,calendar:184,phone:184,router:388,apps:192,calories:184,water:192,prayer:229,terminal:308,camera:330};
  const PAGE_W={music:1108,lyrics:983,timer:983,tasks:983,weather:1065,vitals:1050,call:983,usage:1280,devices:966,shelf:966,notifications:983,agents:983,calendar:983,phone:983,router:1107,apps:962,calories:983,water:962,prayer:1105,terminal:1114};
  function render(root){
    if(suspended.has(root)) return;
    const generation=invalidate(root);
    clearCycle(root);
    const open=root.dataset.open==='1';
    const page=root.dataset.page||'music';
    const tabs=TABS.map(([id,f,l])=>{
      const on=id===page;
      return `<button class="notchfolk-tab nfk-tab${on?' checked':''}" data-tab="${id}" aria-current="${on}" aria-label="${l}">${ico(f,'nfk-tab-ico')}${on?`<span class="notchfolk-tab-label">${l}</span>`:''}</button>`;
    }).join('');
    root.style.width=(PAGE_W[page]||983)+'px';
    root.innerHTML=`<div class="nfk-shell">
      <div class="nfk-compact" role="button" tabindex="0" aria-label="Open the island">
        <img class="nfk-avatar" src="covers/avatar.png" alt="">
        <span class="nfk-clock-c">18:39</span>
        <span class="nfk-wx"><span class="nfk-face nfk-face-sm"></span><span class="nfk-wx-temp">17/11</span></span>
        <span class="nfk-bars"><i></i><i></i><i></i><i></i></span>
      </div>
      ${open?`<div class="notchfolk-header nfk-bar">
        <div class="notchfolk-header-clock"><span class="notchfolk-header-date">Sel 17 Nov</span><span class="notchfolk-header-time">18:33</span></div>
        <div class="notchfolk-tabs nfk-tabs">${tabs}</div>
      </div>
      <div class="nfk-page" style="height:${PAGE_H[page]||184}px;width:${PAGE_W[page]||983}px">${(P[page]||P.music)(root)}</div>`:''}
    </div>`;
    { const realEl=root.querySelector('.nfk-page .nfk-real');
      if(realEl){ const nm=realEl.dataset.real;
        (window.NFK_REAL?Promise.resolve(window.NFK_REAL):import('./real.js')).then(m=>{
          if(generations.get(root)!==generation||suspended.has(root)||realEl.isConnected===false) return;
          const page=m.canonicalPage(nm);
          let context=contexts.get(root);
          if(!context){
            context=m.createDemoContext({initialState:{page,open:root.dataset.open==='1'}});
            contexts.set(root,context);
          }
          if(context.getState().page!==page) context.dispatch({type:'island/page',page});
          context.dispatch({type:root.dataset.open==='1'?'island/open':'island/close'});
          const cleanup=m.mount(realEl,nm,context);
          if(generations.get(root)!==generation||suspended.has(root)||realEl.isConnected===false){
            cleanup();
            return;
          }
          cleanups.set(root,cleanup);
        }).catch(e=>console.log('real mount',e)); } }
    root.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();root.dataset.page=b.dataset.tab;render(root);}));
    // the notch is only so wide: keep the open page's tab in view, the way the extension scrolls its header
    { const tabsEl=root.querySelector('.nfk-tabs'), activeEl=tabsEl&&tabsEl.querySelector('.nfk-tab.checked');
      if(tabsEl&&activeEl&&tabsEl.scrollWidth>tabsEl.clientWidth){ tabsEl.scrollLeft=Math.max(0, activeEl.offsetLeft-tabsEl.clientWidth/2+activeEl.offsetWidth/2); } }
    root.querySelector('.nfk-compact').addEventListener('click',()=>{root.dataset.open='1';render(root);});
    root.querySelectorAll('[data-shelf]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();root.dataset.shelfTab=b.dataset.shelf;render(root);}));
    if(page==='shelf'){ const t2=root.dataset.shelfTab||'clip', wrap=root.querySelector('.nfk-page');
      if(wrap){ wrap.style.width=(t2==='files'?1098:983)+'px'; wrap.style.height='216px'; } }
    if(root.dataset.cycle==='1'){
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
    const cssW=parseFloat(getComputedStyle(island).getPropertyValue('--nfk-w'));
    const base=compact?232:(island.offsetWidth||cssW||600);
    const host=slot.parentElement||slot;
    const avail=host.getBoundingClientRect().width||base;
    const z=Math.min(1,avail/base);
    island.style.zoom=z;
    const fixed=(slot.dataset.fitWidth||'').trim();
    if(fixed!=='100%') slot.style.width=(base*z)+'px';
    slot.style.overflow='visible';
  }
  function mountSlots(){
    const stageEl=document.getElementById('nfkStageIsland');
  if(stageEl){
    const openStage=()=>{ if(stageEl.dataset.open==='0'){ stageEl.dataset.page='lyrics'; window.NotchfolkIsland.apply(stageEl,{page:'lyrics',open:true}); } };
    setTimeout(openStage,60); setTimeout(openStage,600); setTimeout(openStage,1500);
  }
  document.querySelectorAll('.nfk-slot[data-page]').forEach(slot=>{
      if(slot.dataset.done) return; slot.dataset.done='1';
      if(!slot.dataset.fitWidth) slot.dataset.fitWidth=slot.style.width||'';
      const el=document.createElement('div');
      el.className='nfk-i'; el.dataset.open=slot.dataset.open||'1'; el.dataset.page=slot.dataset.page;
      if(slot.dataset.step) el.dataset.step=slot.dataset.step;
      if(slot.dataset.cycle) el.dataset.cycle=slot.dataset.cycle;
      slot.style.overflow='hidden';
      slot.appendChild(el); render(el);
      requestAnimationFrame(()=>fit(slot)); setTimeout(()=>fit(slot),120);
      observeResize(el);
      observeVisibility(el);
    });
  }
  function mountAll(){
    document.querySelectorAll('.nfk-i').forEach(root=>{
      render(root);
      observeResize(root);
      observeVisibility(root);
    });
    mountSlots();
  }
  window.NotchfolkIsland={
    mountAll,
    apply(root,{page,open}){ if(page)root.dataset.page=page; if(open!==undefined)root.dataset.open=open?'1':'0'; render(root); },
    setPage(root,page){root.dataset.page=page;root.dataset.open='1';render(root);
      const host=root.parentElement; if(host&&host.classList.contains('nfk-slot')) fit(host);},
  };


  // on a phone the chips sit below the mockup, so opening a page there left the island
  // off-screen and a tap looked like nothing happened: bring it back into view
  const revealIsland=(host)=>{
    const el=(host&&host.querySelector&&host.querySelector('.nfk-i'))||host;
    if(!el||!el.getBoundingClientRect) return;
    const r=el.getBoundingClientRect();
    const vh=window.innerHeight||0;
    if(r.top>=80 && r.top<=vh*0.55) return;
    const y=Math.max(0, r.top+window.scrollY-96);
    window.scrollTo({top:y,behavior:'smooth'});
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
    revealIsland(big);
    const cap=document.querySelector('.page-in');
    if(cap&&desc){
      const strong=document.createElement('span');
      strong.className='font-semibold text-white';
      strong.textContent=label+'.';
      cap.replaceChildren(strong,document.createTextNode(' '+desc));
    }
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
    revealIsland(slot);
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
    if(hit[1]!==null) revealIsland(stage);
  },true);
  if(document.readyState!=='loading') mountAll(); else document.addEventListener('DOMContentLoaded',mountAll);
})();
