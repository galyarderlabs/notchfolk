'use client';

import {AnimatePresence} from 'motion/react';
import * as m from 'motion/react-m';
import {useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode} from 'react';
import {AppTile, appName} from '../AppTile';
import type {Clip, FileItem} from '../data';
import {Scroller, useGlide} from '../Scroller';
import {useNotchfolk, useNotchfolkApi} from '../store';
import {Icon} from '../widgets';

const CAPACITY = 6;
const FILTERS = [
  {kind: 'text', icon: 'notchfolk-text', name: 'text'}, {kind: 'link', icon: 'notchfolk-link', name: 'links'},
  {kind: 'image', icon: 'notchfolk-image', name: 'images'}, {kind: 'file', icon: 'notchfolk-file', name: 'files'},
] as const;
type Kind = Clip['kind'];

/** Something shown for a moment, then gone; a new one starts its time again. */
function useMoment<T>(ms: number) {
  const [value, setValue] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (next: T | null) => {
    clearTimeout(timer.current);
    setValue(next);
    if (next !== null)
      timer.current = setTimeout(() => setValue(null), ms);
  };
  return [value, show] as const;
}

/** Puts a picture on the clipboard, as the PNG browsers take. */
async function copyPicture(src: string) {
  const png = (async () => {
    const picture = new Image();
    picture.src = src;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    canvas.getContext('2d')!.drawImage(picture, 0, 0);
    return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('no picture'))), 'image/png'));
  })();
  return navigator.clipboard.write([new ClipboardItem({'image/png': png})]);
}

const heldFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');

export function ShelfPage() {
  const api = useNotchfolkApi();
  const half = useNotchfolk(s => s.shelf);
  const files = useNotchfolk(s => s.files);
  const narrow = useNotchfolk(s => s.narrow && !s.framed);
  const [filter, setFilter] = useState<Kind | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const [chosen, setChosen] = useState(0);
  const [confirming, confirm] = useMoment<true>(3000);
  const [note, say] = useMoment<string>(4000);
  /** Files being dragged over the page: how many, and whether right over the tray. */
  const [drag, setDrag] = useState<{count: number; over: boolean} | null>(null);
  const clips = useNotchfolk(s => s.clips);
  const [flash, setFlash] = useMoment<{id: number; icon: string; text: string}>(1020);

  const words = (search ?? '').trim().toLowerCase();
  const matching = [...clips.filter(c => c.pinned), ...clips.filter(c => !c.pinned)]
    .filter(c => (!filter || c.kind === filter) && (!words || textOf(c).toLowerCase().includes(words)));

  const room = CAPACITY - files.length;
  const refused = drag && drag.count > room;
  const add = (list: File[]) => {
    const added: FileItem[] = list.map((f, i) => ({id: Date.now() + i, name: f.name, thumb: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined}));
    if (!added.length)
      return;
    if (added.length > room) {
      say(room ? `Only ${room} more fit` : 'Full · remove a file first');
      return;
    }
    api.getState().set({files: [...added, ...api.getState().files]});
    say(narrow ? 'Added' : 'Added · click to copy, or drag it into any app');
  };

  const copy = (clip: Clip) => {
    setFlash({id: clip.id, icon: 'notchfolk-check-symbolic', text: 'Copied'});
    // A page without the clipboard's permission still shows how it looks.
    (clip.kind === 'image' ? copyPicture(clip.src) : navigator.clipboard?.writeText(textOf(clip)))?.catch(() => {});
  };
  const onSearchKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setSearch(null);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setChosen(i => Math.max(0, Math.min(matching.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1))));
    } else if (e.key === 'Enter' && matching[chosen]) {
      copy(matching[chosen]);
    }
  };

  let hint = '';
  if (drag)
    hint = refused ? (room ? `Only ${room} more fit` : 'Full · remove a file first') : drag.over ? 'Release to add it' : 'Drop to keep it on the shelf';
  else if (note)
    hint = note;
  else if (files.length === CAPACITY)
    hint = narrow ? '6 of 6 · full' : 'Full · remove a file to add another';
  else if (files.length)
    hint = `${files.length} of ${CAPACITY} · click to copy${narrow ? '' : ', or drag into any app'}`;

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 8, height: narrow ? '100%' : 144}} onClick={e => e.stopPropagation()}
      onDragOver={e => {
        if (!heldFiles(e))
          return;
        e.preventDefault();
        const over = !!(e.target as Element).closest('.notchfolk-shelf-files');
        const count = e.dataTransfer.items.length;
        if (half !== 'files')
          api.getState().set({shelf: 'files'});
        if (!drag || drag.over !== over || drag.count !== count)
          setDrag({count, over});
      }}
      onDragLeave={e => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDrag(null)}
      onDrop={e => {
        if (!heldFiles(e))
          return;
        e.preventDefault();
        setDrag(null);
        add(Array.from(e.dataTransfer.files));
      }}>
      <div style={{display: 'flex', alignItems: 'center', gap: 8, minHeight: 29, flex: 'none', flexWrap: 'wrap', rowGap: 8}}>
        <div className="notchfolk-segmented" role="group" aria-label="Shelf">
          {(['clipboard', 'files'] as const).map(name => (
            <button key={name} type="button" aria-pressed={half === name} className={`notchfolk-segment ${half === name ? 'on' : ''}`} onClick={() => api.getState().set({shelf: name})}>
              {name === 'clipboard' ? 'Clipboard' : 'Files'}
            </button>
          ))}
        </div>
        {half === 'clipboard' ? (
          <>
            <div className={`notchfolk-segmented notchfolk-segmented-icons ${filter ? 'chosen' : ''}`} role="group" aria-label="Show only">
              {FILTERS.map(f => (
                <button key={f.kind} type="button" aria-label={`Only ${f.name}`} title={`Only ${f.name}`} aria-pressed={filter === f.kind} className={`notchfolk-segment ${filter === f.kind ? 'on' : ''}`}
                  onClick={() => setFilter(filter === f.kind ? null : f.kind)}>
                  <Icon name={f.icon} size={13} />
                </button>
              ))}
            </div>
            {search === null ? (
              <>
                <span style={{flex: 1}} />
                <RoundButton icon="notchfolk-search" size={13} label="Search the clipboard history" onClick={() => { setChosen(0); setSearch(''); }} />
              </>
            ) : (
              <label className="notchfolk-shelf-field">
                <Icon name="notchfolk-search" size={12} />
                <input autoFocus value={search} onChange={e => { setSearch(e.target.value); setChosen(0); }} onKeyDown={onSearchKey}
                  onBlur={() => !search && setSearch(null)} placeholder="Search" aria-label="Search the clipboard history" />
              </label>
            )}
            {confirming ? (
              <button type="button" className="notchfolk-pill notchfolk-pill-small" style={{padding: '5px 12px', lineHeight: '15px'}}
                onClick={() => { api.getState().set({clips: clips.filter(c => c.pinned)}); confirm(null); }}>Clear all</button>
            ) : (
              <RoundButton icon="notchfolk-trash" size={14} label="Clear the clipboard history" onClick={() => confirm(true)} last />
            )}
          </>
        ) : (
          <>
            <span role="status" className={`notchfolk-shelf-hint notchfolk-ellipsis ${drag || note ? 'active' : ''}`}>{hint}</span>
            <button type="button" className="notchfolk-pill notchfolk-pill-small" style={{padding: '5px 12px 5px 10px', gap: 5, lineHeight: '15px'}} aria-label="Share the Shelf with your phone"
              onClick={() => say(narrow ? 'On your desktop: a code to scan' : 'On your desktop, this shows a code for your phone to scan')}>
              <Icon name="notchfolk-smartphone-symbolic" size={13} /> Phone
            </button>
          </>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <m.div key={half} initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} transition={{duration: 0.1}} style={{height: 107}}>
          {half === 'clipboard'
            ? <Clips clips={matching} chosen={search === null ? -1 : chosen} filtered={!!filter || !!words} flash={flash} onFlash={setFlash} onCopy={copy} />
            : <Files drag={drag} refused={!!refused} onAdd={add} />}
        </m.div>
      </AnimatePresence>
    </div>
  );
}

function RoundButton({icon, size, label, onClick, last}: {icon: string; size: number; label: string; onClick: () => void; last?: boolean}) {
  return (
    <button type="button" aria-label={label} title={label} className={`notchfolk-btn notchfolk-btn-round notchfolk-btn-small ${last ? 'notchfolk-under-gear' : ''}`} onClick={onClick}>
      <Icon name={icon} size={size} />
    </button>
  );
}

function Empty({icon, title, hint}: {icon: string; title: string; hint: ReactNode}) {
  return (
    <span className="notchfolk-empty" style={{height: '100%', justifyContent: 'center'}}>
      <Icon name={icon} size={24} className="notchfolk-icon-empty" />
      <span className="notchfolk-empty-title">{title}</span>
      <span className="notchfolk-empty-hint">{hint}</span>
    </span>
  );
}

/** What a clip holds, in words. */
function textOf(clip: Clip) {
  switch (clip.kind) {
  case 'text':
    return clip.text;
  case 'link':
    return `https://${clip.url}`;
  case 'image':
    return clip.size;
  case 'file':
    return clip.name;
  }
}

type Flash = {id: number; icon: string; text: string};

function Clips({clips, chosen, filtered, flash, onFlash, onCopy}: {
  clips: Clip[]; chosen: number; filtered: boolean; flash: Flash | null; onFlash: (f: Flash) => void; onCopy: (clip: Clip) => void;
}) {
  const api = useNotchfolkApi();
  const row = useRef<HTMLUListElement>(null);
  useGlide(row, clips.map(c => c.id).join());
  useEffect(() => {
    if (chosen >= 0)
      (row.current?.children[chosen] as HTMLElement | undefined)?.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'smooth'});
  }, [chosen]);

  const change = (id: number, to: (clip: Clip) => Clip | null) =>
    api.getState().set({clips: api.getState().clips.flatMap(c => (c.id === id ? to(c) ?? [] : c))});
  const toShelf = (clip: Clip) => {
    const {files} = api.getState();
    const file = clip.kind === 'image' ? {id: Date.now(), name: 'Clipboard image.png', thumb: clip.src} : {id: Date.now(), name: textOf(clip)};
    const there = clip.kind === 'file' && files.some(f => f.name === file.name);
    if (!there && files.length >= CAPACITY) {
      onFlash({id: clip.id, icon: 'notchfolk-shelf', text: 'Files is full'});
      return;
    }
    if (!there)
      api.getState().set({files: [file, ...files]});
    onFlash({id: clip.id, icon: 'notchfolk-shelf', text: 'Added to Files'});
  };
  const toReminders = (clip: Clip) => {
    api.getState().set({reminders: [...api.getState().reminders, {id: Date.now(), text: textOf(clip), done: false}]});
    onFlash({id: clip.id, icon: 'notchfolk-tasks', text: 'Added to Reminders'});
  };

  if (!clips.length)
    return filtered
      ? <Empty icon="notchfolk-search" title="Nothing found" hint="Try other words or another filter" />
      : <Empty icon="notchfolk-clipboard" title="Nothing copied yet" hint="Text, links, images and files you copy show up here" />;
  return (
    <Scroller axis="x" fade={18} style={{height: 107}}>
      <ul ref={row} className="notchfolk-clips" aria-label="Copied">
        <AnimatePresence initial={false} mode="popLayout">
          {clips.map((c, i) => (
            <m.li key={c.id} exit={{opacity: 0, scale: 0.9}} transition={{duration: 0.15}} className={`notchfolk-clip notchfolk-clip-${c.kind} ${i === chosen ? 'chosen' : ''}`}>
              <button type="button" className="notchfolk-clip-hit" aria-label={`Copy ${c.kind === 'image' ? 'the picture' : textOf(c)}`} onClick={() => onCopy(c)} />
              <ClipBody clip={c} />
              <span className="notchfolk-clip-head">
                {c.pinned && <Icon name="notchfolk-pin-fill" size={11} />}
                <AppTile app={c.app} size={14} />
                {c.kind !== 'image' && <span className="notchfolk-clip-app notchfolk-ellipsis">{appName(c.app)}</span>}
                <span className="notchfolk-clip-age">{c.age}</span>
              </span>
              <span className="notchfolk-clip-actions">
                <button type="button" aria-label={c.pinned ? 'Unpin' : 'Pin'} title={c.pinned ? 'Unpin' : 'Pin'} onClick={() => {
                  change(c.id, clip => ({...clip, pinned: !clip.pinned}));
                  if (!c.pinned)
                    onFlash({id: c.id, icon: 'notchfolk-pin-fill', text: 'Pinned'});
                }}><Icon name={c.pinned ? 'notchfolk-pin-fill' : 'notchfolk-pin'} size={11} /></button>
                {c.kind === 'image' || c.kind === 'file'
                  ? <button type="button" aria-label="Add to the Files tab" title="Add to the Files tab" onClick={() => toShelf(c)}><Icon name="notchfolk-shelf" size={11} /></button>
                  : <button type="button" aria-label="Add to Reminders" title="Add to Reminders" onClick={() => toReminders(c)}><Icon name="notchfolk-tasks" size={11} /></button>}
                <button type="button" aria-label="Remove" title="Remove" onClick={() => change(c.id, () => null)}><Icon name="notchfolk-close-symbolic" size={11} /></button>
              </span>
              <AnimatePresence>
                {flash?.id === c.id && (
                  <m.span role="status" className="notchfolk-clip-flash" initial={{opacity: 0}} animate={{opacity: 1, transition: {duration: 0.12}}} exit={{opacity: 0, transition: {duration: 0.2}}}>
                    <Icon name={flash.icon} size={18} />{flash.text}
                  </m.span>
                )}
              </AnimatePresence>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </Scroller>
  );
}

function ClipBody({clip}: {clip: Clip}) {
  switch (clip.kind) {
  case 'text':
    return <span className="notchfolk-clip-body"><span className={`notchfolk-clamp-4 ${clip.code ? 'notchfolk-clip-code' : ''}`}>{clip.text}</span></span>;
  case 'link':
    return <span className="notchfolk-clip-body"><span className="notchfolk-clip-host notchfolk-ellipsis">{clip.host}</span><span className="notchfolk-clamp-2 notchfolk-dim">{clip.url.split('/').flatMap((part, i) => (i ? ['/', <wbr key={i} />, part] : part))}</span></span>;
  case 'image':
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={clip.src} alt="" draggable={false} className="notchfolk-clip-picture" />
        <span className="notchfolk-clip-size">{clip.size}</span>
      </>
    );
  case 'file':
    return <span className="notchfolk-clip-body"><FileGlyph name={clip.name} size={28} /><span className="notchfolk-clip-file notchfolk-ellipsis">{clip.name}</span></span>;
  }
}

/** A page with its corner folded, tinted by what kind of file it is. */
export function FileGlyph({name, size = 28}: {name: string; size?: number}) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const [top, bottom] = ext === 'pdf' ? ['#ff8a80', '#f0443a'] : /^(md|txt)$/.test(ext) ? ['#7fe0ae', '#6aa8ff'] : ['#8ec5ff', '#3f87f5'];
  const id = `notchfolk-file-${ext}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{flex: 'none'}}>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient>
      <path d="M12 4h17l10 10v26a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="#f7f7fa" />
      <path d="M29 4l10 10h-7a3 3 0 0 1-3-3z" fill="#cfcfd8" />
      <path d="M13 14h11M13 19h17" stroke="#c6c6d0" strokeWidth="2" strokeLinecap="round" />
      <rect x="13" y="24" width="21" height="14" rx="3" fill={`url(#${id})`} />
    </svg>
  );
}

function Files({drag, refused, onAdd}: {drag: {over: boolean} | null; refused: boolean; onAdd: (list: File[]) => void}) {
  const api = useNotchfolkApi();
  const files = useNotchfolk(s => s.files);
  const [copied, setCopied] = useMoment<number>(1100);
  const input = useRef<HTMLInputElement>(null);
  const row = useRef<HTMLUListElement>(null);
  useGlide(row, files.map(f => f.id).join());

  const remove = (file: FileItem) => {
    if (file.thumb?.startsWith('blob:'))
      URL.revokeObjectURL(file.thumb);
    api.getState().set({files: api.getState().files.filter(f => f.id !== file.id)});
  };
  const copy = (file: FileItem) => {
    setCopied(file.id);
    (file.thumb ? copyPicture(file.thumb) : navigator.clipboard?.writeText(file.name))?.catch(() => {});
  };
  // Dragged out, a picture lands as a file where the browser can do that, and as its link elsewhere.
  const lift = (e: DragEvent, file: FileItem) => {
    if (!file.thumb) {
      e.dataTransfer.setData('text/plain', file.name);
      return;
    }
    const url = new URL(file.thumb, location.href).href;
    // The demo's own pictures are WebP, whatever they are called.
    const dropped = file.thumb.startsWith('blob:');
    e.dataTransfer.setData('DownloadURL', dropped ? `application/octet-stream:${file.name}:${url}` : `image/webp:${file.name.replace(/\.\w+$/, '.webp')}:${url}`);
    e.dataTransfer.setData('text/uri-list', url);
    const picture = e.currentTarget.querySelector('img')!;
    e.dataTransfer.setDragImage(picture, 26, 26);
  };

  return (
    <div className="notchfolk-shelf-files">
      <svg className={`notchfolk-zone ${drag || !files.length ? 'shown' : ''} ${drag ? (drag.over ? 'over' : 'near') : ''} ${refused ? 'refused' : ''}`} aria-hidden>
        <rect x="0.5" y="0.5" rx="15.5" style={{width: 'calc(100% - 1px)', height: 'calc(100% - 1px)'}} />
      </svg>
      <span className="notchfolk-zone-light" />
      {files.length === 0 ? (
        <button type="button" aria-label="Add files to the shelf" style={{position: 'relative', width: '100%', height: '100%', borderRadius: 16}} onClick={() => input.current?.click()}>
          <Empty icon="notchfolk-shelf" title={drag ? (drag.over ? 'Release to add it' : 'Drop to add it') : 'No files on the shelf'}
            hint={drag ? 'Then drag it into any app, or click to copy it' : 'Drop files here, then drag them into any app'} />
        </button>
      ) : (
        <Scroller axis="x" fade={18}>
          <ul ref={row} className="notchfolk-tiles" style={{width: 'max-content'}} aria-label="Files">
            <AnimatePresence initial={false} mode="popLayout">
              {files.map(f => (
                <m.li key={f.id} initial={{opacity: 0, scale: 0.8}} animate={{opacity: 1, scale: 1}} exit={{opacity: 0, scale: 0.8}} transition={{duration: 0.18}} className="notchfolk-shelf-tile">
                  <button type="button" className="notchfolk-tile-copy" aria-label={`Copy ${f.name}`} title={f.name} draggable onDragStart={e => lift(e, f)} onClick={() => copy(f)}>
                    <span className="notchfolk-tile-frame">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {f.thumb ? <img src={f.thumb} alt="" draggable={false} /> : <FileGlyph name={f.name} size={50} />}
                      <AnimatePresence>
                        {copied === f.id && (
                          <m.span className="notchfolk-tile-copied" initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} transition={{duration: 0.12}}><Icon name="notchfolk-check-symbolic" size={18} /></m.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span className="notchfolk-tile-name"><span className="notchfolk-clamp-2">{splitName(f.name)}</span></span>
                  </button>
                  <button type="button" aria-label={`Remove ${f.name} from the shelf`} className="notchfolk-tile-remove" onClick={() => remove(f)}><Icon name="notchfolk-close-symbolic" size={10} /></button>
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </Scroller>
      )}
      <input ref={input} type="file" multiple hidden onChange={e => { onAdd(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
    </div>
  );
}

/** A long name keeps its extension in sight: "Quarterly report fo….pdf". */
function splitName(name: string) {
  return name.length <= 24 ? name : `${name.slice(0, 14).trimEnd()}…${name.slice(-8)}`;
}
