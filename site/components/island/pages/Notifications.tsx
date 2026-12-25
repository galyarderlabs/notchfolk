'use client';

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {AppTile} from '../AppTile';
import {Scroller} from '../Scroller';
import {useNotchfolk, useNotchfolkApi} from '../store';
import {Icon} from '../widgets';

const FOLD = {opacity: 0, height: 0};

export function NotificationsPage() {
  const api = useNotchfolkApi();
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const list = useNotchfolk(s => s.notifications);
  const dnd = useNotchfolk(s => s.dnd);
  const remove = (id: number) => api.getState().set({notifications: api.getState().notifications.filter(n => n.id !== id)});
  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%'}} onClick={e => e.stopPropagation()}>
      <div style={{display: 'flex', alignItems: 'center', gap: 8, height: 25, flex: 'none'}}>
        <span className="notchfolk-heading" style={{flex: 1}}>Notifications</span>
        <button type="button" aria-label="Do Not Disturb" title="Do Not Disturb" aria-pressed={dnd}
          className={`notchfolk-btn notchfolk-btn-round notchfolk-btn-small notchfolk-dnd ${dnd ? 'on' : ''} ${list.length ? '' : 'notchfolk-under-gear'}`} onClick={() => api.getState().set({dnd: !dnd})}>
          <Icon name={dnd ? 'notchfolk-bell-off' : 'notchfolk-bell'} size={13} />
        </button>
        {list.length > 0 && (
          <button type="button" className="notchfolk-pill notchfolk-pill-small" style={{padding: '5px 12px', lineHeight: '15px'}} onClick={() => api.getState().set({notifications: []})}>Clear</button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {dnd && (
          <m.div initial={FOLD} animate={{opacity: 1, height: 26}} exit={FOLD} transition={{duration: 0.2}} style={{flex: 'none', overflow: 'hidden'}}>
            <span className="notchfolk-dim" style={{display: 'flex', alignItems: 'center', gap: 6, paddingTop: 6, fontSize: 12, lineHeight: '16px'}}>
              <Icon name="notchfolk-bell-off" size={10} /><span className="notchfolk-ellipsis">Do Not Disturb: new ones wait here; urgent ones still show</span>
            </span>
          </m.div>
        )}
      </AnimatePresence>
      <div style={{position: 'relative', flex: 1, minHeight: 0, paddingTop: 6}}>
        <Scroller fade={12} label="Notifications" style={{height: '100%'}}>
          <ul style={{padding: '6px 0'}}>
            <AnimatePresence initial={false}>
              {list.map((n, i) => (
                // Cleared together, they ripple down from the top.
                <m.li key={n.id} initial={FOLD} animate={{opacity: 1, height: 'auto'}} exit={{...FOLD, transition: {duration: 0.24, delay: Math.min(i * 0.024, 0.144)}}}
                  transition={{duration: 0.24}} style={{overflow: 'hidden'}}>
                  <div className="notchfolk-notification-row" style={{marginBottom: 6}}>
                    <AppTile app={n.app} />
                    <div style={{flex: 1, minWidth: 0}}>
                      <div className="notchfolk-notification-line" style={narrow ? {flexDirection: 'column', gap: 1} : undefined}>
                        <span style={{fontWeight: 600, flex: 'none', maxWidth: narrow ? '100%' : '17em'}}>{n.title}</span>
                        <span className="notchfolk-dim" style={{lineHeight: 1.4}}>{n.body}</span>
                      </div>
                      {n.actions.length > 0 && (
                        <div className="notchfolk-notification-actions">
                          {n.actions.map(a => <button key={a} type="button" className="notchfolk-pill notchfolk-pill-small" onClick={() => remove(n.id)}>{a}</button>)}
                        </div>
                      )}
                    </div>
                    <span className="notchfolk-notification-corner">
                      <button type="button" aria-label={`Dismiss ${n.title}`} title="Dismiss" className="notchfolk-dismiss" onClick={() => remove(n.id)}><Icon name="notchfolk-close-symbolic" size={10} /></button>
                      <span>{n.time}</span>
                    </span>
                  </div>
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </Scroller>
        <AnimatePresence initial={false}>
          {list.length === 0 && (
            <m.div className="notchfolk-empty" initial={{opacity: 0}} animate={{opacity: 1, transition: {duration: 0.18, delay: 0.3}}} exit={{opacity: 0}}
              style={{position: 'absolute', inset: '0 0 14px', justifyContent: 'center', pointerEvents: 'none'}}>
              <Icon name="notchfolk-bell" size={24} className="notchfolk-icon-empty" />
              <span className="notchfolk-empty-title">No notifications</span>
              <span className="notchfolk-empty-hint">You&rsquo;re all caught up</span>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
