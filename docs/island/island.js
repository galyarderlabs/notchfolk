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
      const bar=(pct,color)=>`<span class="notchfolk-vitals-bar-track"><span class="notchfolk-vitals-bar-fill" style="width:${pct}%;background:${color}"></span></span>`;
      return `<div class="notchfolk-page notchfolk-vitals">
        <div class="notchfolk-vitals-column">
          <div class="notchfolk-vitals-figure"><span class="notchfolk-vitals-pct">15<span class="notchfolk-vitals-pct-sign">%</span></span><span class="notchfolk-vitals-label">CPU load</span></div>
          <svg viewBox="0 0 200 34" preserveAspectRatio="none" class="notchfolk-vitals-spark"><path d="M0 26 L12 24 L24 27 L36 22 L48 25 L60 18 L72 23 L84 21 L96 26 L108 20 L120 24 L132 22 L144 25 L156 21 L168 24 L180 23 L200 24" fill="none" stroke="#ffd60a" stroke-width="1.4"/></svg>
        </div>
        <div class="notchfolk-vitals-column notchfolk-vitals-right">
          <div class="notchfolk-vitals-figure notchfolk-vitals-temp-figure"><span class="notchfolk-vitals-temp">73<span class="notchfolk-vitals-pct-sign">°C</span></span><span class="notchfolk-vitals-temp-state">Warm</span><span class="notchfolk-vitals-label">Temperature</span></div>
          <div class="notchfolk-vitals-cores"><span class="notchfolk-vitals-label">Cores</span><span class="notchfolk-vitals-cores-bars">${Array.from({length:16}).map((_,k)=>`<i style="height:${4+((k*7)%9)}px"></i>`).join('')}</span><span class="notchfolk-vitals-core-freq">1.80 GHz</span></div>
          <div class="notchfolk-vitals-info-row"><span class="notchfolk-vitals-label">Load</span><span class="notchfolk-vitals-info-values">2.75 &nbsp;1.07 &nbsp;0.46</span><span class="notchfolk-vitals-info-sub">323 proc</span></div>
          <div class="notchfolk-vitals-info-row"><span class="notchfolk-vitals-label">Memory</span>${bar(32,'#0a84ff')}<span class="notchfolk-vitals-info-values">32%</span><span class="notchfolk-vitals-info-sub">4.8 GB / 15.2 GB</span></div>
          <div class="notchfolk-vitals-info-row"><span class="notchfolk-vitals-label">Swap</span>${bar(0,'#ff9f0a')}<span class="notchfolk-vitals-info-values">0%</span><span class="notchfolk-vitals-info-sub">0 MB / 15.2 GB</span></div>
          <div class="notchfolk-vitals-info-row"><span class="notchfolk-vitals-label">Disk</span>${bar(70,'#ff9f0a')}<span class="notchfolk-vitals-info-values">70%</span><span class="notchfolk-vitals-info-sub">181.5 GB / 238.2 GB</span></div>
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
          <span class="notchfolk-device-battery"><span class="notchfolk-device-power">Battery</span><span class="notchfolk-device-power">Not charging</span></span><span class="notchfolk-device-ring"><svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3"/><circle cx="17" cy="17" r="14" fill="none" stroke="#30d158" stroke-width="3" stroke-linecap="round" stroke-dasharray="88" stroke-dashoffset="22" transform="rotate(-90 17 17)"/></svg><span class="notchfolk-device-ring-text">73%</span></span>
          <div class="notchfolk-device-actions">
            <button class="notchfolk-pill notchfolk-pill-small">${ico('notchfolk-phone.svg')}Ring phone</button>
            <button class="notchfolk-pill notchfolk-pill-small">${ico('notchfolk-shelf.svg')}Send clipboard</button>
          </div>
        </div>
      </div>`;
    },
    shelf(){
      const dims=['1024×1024','736×736','1200×1593','736×414','736×414','736×414'];
      const when=['now','now','now','now','now','1m'];
      const cards=dims.map((d,i)=>`<div class="notchfolk-shelf-card"><img src="shelf/shot-${i+1}.png" alt=""><span class="notchfolk-shelf-badge">${ico('notchfolk-shelf.svg')}${when[i]}</span><span class="notchfolk-shelf-dims">${d}</span></div>`).join('');
      return `<div class="notchfolk-page notchfolk-shelf">
        <div class="notchfolk-shelf-bar">
          <span class="notchfolk-segmented"><span class="notchfolk-segment checked">Clipboard</span><span class="notchfolk-segment">Files</span><span class="notchfolk-segment">Phone</span></span>
          <span class="notchfolk-shelf-filters">${ico('notchfolk-shelf.svg')}${ico('notchfolk-apps.svg')}${ico('notchfolk-terminal.svg')}</span>
          <span class="notchfolk-shelf-tools">${ico('notchfolk-apps.svg')}${ico('notchfolk-shelf.svg')}</span>
        </div>
        <div class="notchfolk-shelf-strip">${cards}</div>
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
        <div class="nfk-voice-row"><span class="notchfolk-voice-entry">Ask anything…</span><button class="notchfolk-voice-send notchfolk-voice-send-mic">${ico('notchfolk-mic-symbolic.svg')}</button></div>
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
            <div class="notchfolk-water-heading">${ico('notchfolk-water.svg')}<span>Water Reminder</span></div>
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
            <div class="notchfolk-water-hours"><span>06</span><span>09</span><span>12</span><span>15</span></div>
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
            <svg viewBox="0 0 420 120" class="notchfolk-prayer-arc-svg">
              <path d="M10 112 Q210 -18 410 112" fill="none" stroke="rgba(10,132,255,.45)" stroke-width="2"/>
              <path d="M10 112 Q210 -18 410 112" fill="none" stroke="#0a84ff" stroke-width="2" stroke-dasharray="330 400"/>
              <circle cx="110" cy="63" r="3" fill="#0a84ff"/><circle cx="210" cy="47" r="3" fill="#0a84ff"/><circle cx="310" cy="63" r="3" fill="#0a84ff"/><circle cx="410" cy="112" r="5" fill="#ffd60a"/>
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
      const row=(name,time,pts)=>`<div class="notchfolk-apps-row"><span class="notchfolk-apps-name">${name}</span><span class="notchfolk-apps-spark"><svg viewBox="0 0 90 14" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/></svg></span><span class="notchfolk-apps-time">${time}</span></div>`;
      return `<div class="notchfolk-page notchfolk-apps">
        <div class="notchfolk-apps-head"><span class="notchfolk-apps-title">App Usage</span><span class="notchfolk-apps-total">7h 56m today</span>
          <span class="notchfolk-apps-range"><span class="notchfolk-apps-range-item">Today</span><span class="notchfolk-apps-range-item on">7 days</span><span class="notchfolk-apps-range-item">30 days</span></span></div>
        <div class="notchfolk-apps-list">
          ${row('Firefox','1h 36m','0,12 15,9 30,11 45,6 60,8 75,4 90,3')}
          ${row('ChatGPT','7m','0,12 20,11 40,12 60,10 80,11 90,9')}
          ${row('Muse','6m','0,12 20,10 40,11 60,9 80,12 90,10')}
          ${row('Files','3m','0,12 25,12 50,11 75,12 90,11')}
        </div>
      </div>`;
    },
    router(){
      const rq=(name,tok,badge)=>`<div class="notchfolk-router-req"><span class="notchfolk-router-req-name">${name}</span><span class="notchfolk-router-req-tok">${tok}</span><span class="notchfolk-router-req-badge">${badge}</span></div>`;
      return `<div class="notchfolk-page notchfolk-router">
        <div class="notchfolk-router-head"><span class="notchfolk-router-title">Router</span><span class="notchfolk-router-state">Connected</span>
          <span class="notchfolk-router-range"><span class="notchfolk-router-range-item">Today</span><span class="notchfolk-router-range-item on">24h</span><span class="notchfolk-router-range-item">7d</span></span></div>
        <div class="notchfolk-router-body">
          <div class="notchfolk-router-main">
            <div class="notchfolk-router-cards">
              <div class="notchfolk-router-card"><span class="notchfolk-router-card-label">Downlink</span><span class="notchfolk-router-card-value">7,349</span></div>
              <div class="notchfolk-router-card"><span class="notchfolk-router-card-label">Tohoku-1-0.1</span><span class="notchfolk-router-card-value">643.8M <span class="notchfolk-router-card-sub">/ 4.8M</span></span></div>
              <div class="notchfolk-router-card"><span class="notchfolk-router-card-label">Est. cost</span><span class="notchfolk-router-card-value">$54.53</span></div>
            </div>
            <div class="notchfolk-router-chart"><span class="notchfolk-router-chart-label">Activity</span>
              <svg viewBox="0 0 300 70" preserveAspectRatio="none" class="notchfolk-router-chart-svg"><path d="M0 58 L24 40 L48 46 L72 22 L96 34 L120 30 L144 14 L168 44 L192 20 L216 26 L240 10 L264 30 L300 18 L300 70 L0 70 Z" fill="rgba(48,209,88,.18)" stroke="#30d158" stroke-width="1.6"/></svg>
              <span class="notchfolk-router-axis" style="top:0">1,200</span><span class="notchfolk-router-axis" style="bottom:2px">0</span>
            </div>
            <div class="notchfolk-router-foot">TOP deepseek-v4-1-flash:1017 · 498.4M</div>
          </div>
          <div class="notchfolk-router-side">
            <span class="notchfolk-router-side-title">Recent requests</span>
            ${rq('gpt-4-luna','33K × 29','Ok')}
            ${rq('gpt-4-luna','326K × 15','Ok')}
            ${rq('agnes-3.0-flash','6K × 8','Ok')}
            ${rq('deepseek-v4-1-flash:1017','336K × 248','Ok')}
            ${rq('agnes-3.0-flash','42K × 156','Ok')}
            ${rq('gpt-4-luna','337K × 103','Ok')}
            ${rq('agnes-3.0-flash','41K × 56','Ok')}
          </div>
        </div>
      </div>`;
    },
    phone(){
      return `<div class="notchfolk-page notchfolk-phone">
        <div class="notchfolk-phone-head"><span class="notchfolk-phone-seg"><span class="notchfolk-phone-seg-item">Clipboard</span><span class="notchfolk-phone-seg-item">Files</span><span class="notchfolk-phone-seg-item on">Phone</span></span><button class="notchfolk-phone-stop">Stop</button></div>
        <div class="notchfolk-phone-body">
          <div class="notchfolk-phone-texts">
            <span class="notchfolk-phone-title">Scan with your phone</span>
            <span class="notchfolk-phone-sub">Android phone · Chrome · 192.168.100.9 · away<button class="notchfolk-phone-dismiss">×</button></span>
          </div>
          <img class="notchfolk-phone-qr" src="phone-qr.png" alt="Scan with your phone">
        </div>
      </div>`;
    },
    camera(){
      // pages/camera.js: a live preview fills the page edge to edge, with a camera bar floating over its foot -
      // last capture at the left, shutter and record in the middle, what is happening at the right - and, when a
      // preview cannot show, a pill over it that says why instead of a blank page.
      return `<div class="notchfolk-page notchfolk-camera-page">
        <div class="notchfolk-camera-preview">
          <span class="notchfolk-camera-why">Camera is off — turn it on in Settings</span>
          <div class="notchfolk-camera-bar">
            <img class="notchfolk-camera-thumb" src="shelf/shot-3.png" alt="Last capture">
            <button class="notchfolk-camera-shutter"><span class="notchfolk-camera-shutter-disc"></span></button>
            <button class="notchfolk-camera-record"><span class="notchfolk-camera-record-disc"></span></button>
            <span class="notchfolk-camera-status">No preview</span>
          </div>
        </div>
      </div>`;
    },
    terminal(){
      return `<div class="notchfolk-page notchfolk-terminal-page">
        <div class="nfk-term-bar"><span class="nfk-term-tab">Terminal</span><span class="nfk-term-count">18:42 [12/57]</span></div>
        <div class="nfk-term-body">
          <div class="nfk-term-line"><span class="nfk-term-prompt">Kamis 19 Nov - 18:42</span> <span class="nfk-term-user">~/notchfolk</span> <span class="nfk-term-cmd">$ ./bin/nf-doctor</span></div>
          <div class="nfk-term-out">notchfolk 1.5.0</div>
          <div class="nfk-term-out">Service: running</div>
          <div class="nfk-term-out">Voice assistant:</div>
          <div class="nfk-term-out nfk-ind">Speech recognition: /home/galyarder/.local/bin/notchfolk-whisper (models: medium), on the processor (integrated graphics are not used)</div>
          <div class="nfk-term-out nfk-ind">Claude Code: /home/galyarder/.local/bin/claude (signed in)</div>
          <div class="nfk-term-out nfk-ind">Codex: /home/galyarder/.nvm/versions/node/v24.15.0/bin/codex (signed in)</div>
          <div class="nfk-term-out nfk-ind">Grok: not installed</div>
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

  // From gnome-extension: PAGE_HEIGHT 150; weather keeps base+125, vitals base+40 (see pages/weather.js, vitals.js);
  // the lyrics mode widens the island to LYRICS_WIDTH 720 (see pages/media.js).
  const PAGE_H={weather:330,vitals:230,terminal:268,agents:300,calories:150,water:150,prayer:210,apps:150,router:250,phone:150,camera:330};
  const PAGE_W={lyrics:720,terminal:880,agents:720,router:880,weather:880,shelf:880};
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
        <img class="nfk-avatar" src="covers/avatar.png" alt="">
        <span class="nfk-clock-c">18:39</span>
        <span class="nfk-wx">${ico('notchfolk-weather.svg','nfk-wx-ico')}<span class="nfk-wx-temp">17/11</span></span>
        <span class="nfk-bars"><i style="height:5px"></i><i style="height:9px"></i><i style="height:13px"></i><i style="height:16px"></i></span>
      </div>
      <div class="notchfolk-header nfk-bar">
        <div class="notchfolk-header-clock"><span class="notchfolk-header-date">Sel 17 Nov</span><span class="notchfolk-header-time">18:33</span></div>
        <div class="notchfolk-tabs nfk-tabs">${tabs}</div>
      </div>
      <div class="nfk-page" style="height:${PAGE_H[page]||150}px;width:${PAGE_W[page]||600}px">${(P[page]||P.music)(root)}</div>
    </div>`;
    root.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();root.dataset.page=b.dataset.tab;render(root);}));
    // the notch is only so wide: keep the open page's tab in view, the way the extension scrolls its header
    { const tabsEl=root.querySelector('.nfk-tabs'), activeEl=tabsEl&&tabsEl.querySelector('.nfk-tab.checked');
      if(tabsEl&&activeEl&&tabsEl.scrollWidth>tabsEl.clientWidth){ tabsEl.scrollLeft=Math.max(0, activeEl.offsetLeft-tabsEl.clientWidth/2+activeEl.offsetWidth/2); } }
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
    const cssW=parseFloat(getComputedStyle(island).getPropertyValue('--nfk-w'));
    const base=compact?232:(cssW||600);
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
      if(window.ResizeObserver) new ResizeObserver(()=>fit(slot)).observe(slot.parentElement||slot);
    });
  }
  function mountAll(){ document.querySelectorAll('.nfk-i').forEach(render); mountSlots(); }
  window.NotchfolkIsland={
    mountAll,
    apply(root,{page,open}){ if(page)root.dataset.page=page; if(open!==undefined)root.dataset.open=open?'1':'0'; render(root); },
    setPage(root,page){root.dataset.page=page;root.dataset.open='1';render(root);
      const host=root.parentElement; if(host&&host.classList.contains('nfk-slot')) fit(host);},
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
