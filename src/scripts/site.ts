// Ties the pages to the desk. Runs once; the canvas survives page changes.
//
// Home has three states:
//   gate     the room in the dark: rain on the window, the screen asleep, one switch
//   intro    about ten seconds: the lamp comes on, the screen wakes, the terminal types who this is
//   desk     sitting at it. The monitor holds the work; the board, notebook, record player and phone
//            each have something too. Clicking a thing looks at it; Esc or "Back to the desk" sits back.
// Case-study pages are for reading: the room rests behind them, dim and out of focus.
import { SONGS } from '../data/songs';
import { NOTEBOOK } from '../data/notebook';
import Lenis from 'lenis';
import type { Desk, View } from './desk';
import type { DeskData } from './desk/surfaces';
import type { Sound, Mix } from './sound';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const html = document.documentElement;
let desk: Desk | null = null;
let sound: Sound | null = null;
let lenis: Lenis | null = null;
let data: DeskData | null = null;
let state: 'gate' | 'intro' | 'desk' = 'gate';
let file = 'about';
let page = 0;
let run = 0;
let timers: number[] = [];
let painted = false;

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s);
const $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
const onStage = () => document.body.classList.contains('stage');
const narrow = () => innerWidth < 760 || innerWidth / innerHeight < 0.9;
const sat = () => sessionStorage.getItem('sat') === '1';

function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

// ---- The room ------------------------------------------------------------------------------------
async function boot() {
  const host = $('.world');
  const canvas = host?.querySelector('canvas');
  if (!host || !canvas || desk) return;
  if (!webglOK() || (import.meta.env.DEV && location.search.includes('flat'))) { flat(); return; }
  try {
    const { Desk } = await import('./desk');
    desk = new Desk(canvas, { reducedMotion: reduced.matches });
    if (import.meta.env.DEV) {
      // Development only: inspect the scene and save exact frames to a local receiver (not part of the site).
      const w = window as unknown as Record<string, unknown>;
      w.desk = desk;
      w.snap = async (name: string, steps = 0) => {
        for (let i = 0; i < steps; i++) desk!.update(0.1);
        desk!.update(0.016);
        const o = document.createElement('canvas');
        o.width = canvas.width; o.height = canvas.height;
        o.getContext('2d')!.drawImage(canvas, 0, 0);
        const body = JSON.stringify({ name, data: o.toDataURL('image/jpeg', 0.88) });
        return (await fetch('http://127.0.0.1:4999/', { method: 'POST', body })).status;
      };
    }
    desk.onLost = () => { host.classList.remove('live'); flat(); };
    await desk.init();
    await paint();
    const lit = !onStage() || state !== 'gate';
    desk.setLamp(lit ? 1 : 0, 0.01);
    desk.setScreenGlow(lit ? 1 : 0.18, 0.01);
    const v = html.dataset.view as View | undefined;
    desk.jump(!onStage() ? 'reading' : state === 'gate' ? 'establish' : !v || (v === 'screen' && narrow()) ? 'desk' : v);
    mount();
    desk.start();
    host.classList.add('live');
    html.classList.add('ready', 'has-desk');
  } catch (err) {
    console.warn('The 3D room could not start; showing the page without it.', err);
    desk = null;
    flat();
  }
}

/** Draw the board, the notebook and the phone, once the handwriting has loaded. */
async function paint() {
  if (!desk || painted) return;
  const el = $('#desk-data');
  if (el) data = JSON.parse(el.textContent || '{}') as DeskData;
  if (!data) return;
  await Promise.all([
    document.fonts.load('700 80px "Caveat Variable"'), document.fonts.load('500 60px "Caveat Variable"'),
    document.fonts.load('300 100px "Fraunces Variable"'), document.fonts.load('400 30px "Geist Mono Variable"'),
  ]).catch(() => {});
  const { drawBoard, drawNotebook, drawPhone } = await import('./desk/surfaces');
  drawBoard(desk, data);
  drawNotebook(desk, data, page);
  drawPhone(desk, data);
  painted = true;
  tabletKey = '';
  paintTablet();
}

/** Put the editor on the monitor, or, on a phone, keep it as a full-screen page that opens over the room. */
function mount() {
  if (!desk) return;
  const screen = $('[data-screen]');
  const layer = $('[data-desk-layer]');
  if (!onStage() || !screen || !layer) { desk.mountScreen(null, null); return; }
  deco?.remove();
  mirror?.disconnect();
  if (narrow()) {
    // The real editor opens as a page; the monitor shows a copy of it that follows the terminal.
    screen.classList.add('flat-screen');
    screen.style.transform = '';
    if (screen.parentElement !== document.body) document.body.insertBefore(screen, $('.look'));
    deco = screen.cloneNode(true) as HTMLElement;
    deco.classList.remove('flat-screen');
    deco.removeAttribute('id');
    deco.setAttribute('aria-hidden', 'true');
    deco.inert = true;
    const src = screen.querySelector('[data-term]');
    const dst = deco.querySelector('[data-term]');
    if (src && dst) {
      mirror = new MutationObserver(() => { dst.innerHTML = src.innerHTML; dst.scrollTop = dst.scrollHeight; });
      mirror.observe(src, { childList: true, subtree: true, characterData: true });
    }
    // The copy must not answer to the page's selectors or ids.
    for (const el of [deco, ...deco.querySelectorAll<HTMLElement>('*')]) {
      el.removeAttribute('id');
      for (const k of Object.keys(el.dataset)) delete el.dataset[k];
    }
    desk.mountScreen(layer, deco);
  } else {
    screen.classList.remove('flat-screen');
    desk.mountScreen(layer, screen);
  }
}
let deco: HTMLElement | null = null;
let mirror: MutationObserver | null = null;

/** No 3D: the editor and panels become an ordinary page. */
function flat() {
  html.classList.add('flat', 'awake', 'ready');
  $('[data-gate]')?.setAttribute('hidden', '');
  state = 'desk';
  prefill();
}

// ---- The terminal ---------------------------------------------------------------------------------
function term() { return $('[data-term]'); }

function line(text: string | Node, cls = '') {
  const t = term();
  if (!t) return null;
  const p = document.createElement('p');
  if (cls) p.className = cls;
  if (typeof text === 'string') p.textContent = text; else p.append(text);
  t.append(p);
  t.scrollTop = t.scrollHeight;
  requestAnimationFrame(() => (t.scrollTop = t.scrollHeight));
  return p;
}

/** Type a command at the prompt, a key at a time, pressing the keys on the 3D keyboard. */
async function type(cmd: string, alive: () => boolean) {
  const p = line('', 'cmd');
  if (!p) return;
  p.innerHTML = '<span class="ps">~/work $</span> ';
  const out = document.createElement('span');
  p.append(out);
  for (const ch of cmd) {
    if (!alive()) { out.textContent = cmd; return; }
    out.textContent += ch;
    desk?.pressKey(ch);
    sound?.key();
    await wait(reduced.matches ? 0 : 55 + Math.random() * 70);
  }
  desk?.pressKey('enter');
  sound?.key();
  await wait(180);
}

function projectList() {
  const frag = document.createElement('span');
  frag.className = 'ls';
  for (const n of data?.notes ?? []) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.file = n.id; b.textContent = n.id;
    b.addEventListener('click', () => openFile(n.id));
    frag.append(b);
  }
  return frag;
}

const ABOUT = 'I build machine learning systems end to end, and measure them honestly.';

/** The terminal as it is once the intro has run (for skipping it, or coming back). */
function prefill() {
  const t = term();
  if (!t || t.childElementCount) return;
  const cmd = (c: string) => { const p = line('', 'cmd'); if (p) p.innerHTML = `<span class="ps">~/work $</span> ${c}`; };
  cmd('whoami'); line(data?.name ?? 'Kushagra Tewari', 'out name');
  cmd('cat about.txt'); line(ABOUT, 'out');
  cmd('ls projects/'); line(projectList(), 'out');
}

async function runEval(id: string) {
  const r = data?.runs[id];
  if (!r) return;
  const me = ++run;
  const alive = () => me === run;
  await type(`python evaluate.py ${id}`, alive);
  line('reading the results reported in the README', 'out dim');
  await wait(380);
  line(r.title, 'out');
  const w = Math.max(...r.rows.map((x) => x.label.length));
  const best = r.better === 'higher' ? Math.max(...r.rows.map((x) => x.v)) : Math.min(...r.rows.map((x) => x.v));
  for (const row of r.rows) {
    if (!alive()) return;
    await wait(reduced.matches ? 0 : 260);
    const ci = row.lo !== undefined && row.hi !== undefined ? `  [${row.lo.toFixed(r.digits)}, ${row.hi.toFixed(r.digits)}]` : '';
    line(`  ${row.label.padEnd(w + 2, ' ')}${row.v.toFixed(r.digits)}${ci}`, `out row${row.mark ? ' mark' : ''}${row.v === best ? ' best' : ''}`);
  }
  await wait(300);
  line(`✓ ${r.rows.length} methods, ${r.better} is better. These match the README.`, 'out ok');
  sound?.chime();
}

// ---- The editor ------------------------------------------------------------------------------------
function openFile(id: string, how: { focus?: boolean } = {}) {
  const pane = $(`[data-pane="${id}"]`);
  if (!pane) return;
  if (state !== 'desk') settle(true);
  file = id;
  $$('[data-pane]').forEach((p) => (p.hidden = p !== pane));
  $$('.scr-tree [data-file]').forEach((b) => (b.dataset.file === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  const tab = $('[data-tab]');
  if (tab) tab.textContent = id === 'about' || id === 'contact' ? `${id}.md` : `${id}/README.md`;
  const doc = $('[data-doc]');
  if (doc) doc.scrollTop = 0;
  look('screen');
  if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
  if (how.focus !== false) pane.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
}

// ---- Looking around --------------------------------------------------------------------------------
const HASH_OF: Partial<Record<View, string>> = { board: 'career', record: 'music', phone: 'contact', notebook: 'notebook' };

function look(v: View) {
  if (state !== 'desk') settle(true);
  $('[data-hover-label]')?.classList.remove('on');
  const t = term();
  if (t) requestAnimationFrame(() => (t.scrollTop = t.scrollHeight));
  html.dataset.view = v;
  html.classList.toggle('screen-open', narrow() && v === 'screen');
  if (desk) {
    const target: View = narrow() && v === 'screen' ? 'desk' : v;
    if (desk.view !== target) desk.go(target, v === 'desk' ? 1.3 : 1.5);
  }
  if (v === 'desk' && location.hash) history.replaceState(null, '', location.pathname);
  if (HASH_OF[v]) history.replaceState(null, '', `#${HASH_OF[v]}`);
  const panel = $(`[data-panel="${v}"]`);
  if (panel) setTimeout(() => panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 900);
  if (v === 'notebook') speakPage();
}

function back() { look('desk'); $('[data-look] button')?.focus({ preventScroll: true }); }

function turn(d: number) {
  if (!data || !desk) return;
  page = (page + d + data.notes.length) % data.notes.length;
  import('./desk/surfaces').then(({ drawNotebook }) => { if (desk && data) drawNotebook(desk, data, page); });
  const n = $('[data-page-num]');
  if (n) n.textContent = `${page + 1} of ${data.notes.length}`;
  speakPage();
}
function speakPage() {
  const n = data?.notes[page];
  const t = $('[data-note-text]');
  const sp = n ? NOTEBOOK[n.id] : undefined;
  if (n && t) t.textContent = sp
    ? `${n.title}. How it fits together: ${sp.flow} The numbers: ${sp.numbers.join('; ')}. What went the other way: ${sp.other.join(' ')} The caveat: ${sp.caveat}`
    : `${n.title}. What went the other way: ${n.other} The caveat: ${n.caveat}`;
}

const NAMES: Record<string, string> = {
  screen: 'Projects', keyboard: 'Projects', board: 'Career', notebook: 'What went the other way',
  record: 'Music', tablet: 'Music', books: 'Research notes', phone: 'Contact', lamp: 'The lamp', cat: 'Asleep', mug: 'Tea',
};

function act(name: string) {
  if (name.startsWith('card:')) { openFile(name.slice(5)); return; }
  switch (name) {
    case 'screen': case 'keyboard': openFile(file, { focus: false }); break;
    case 'board': look('board'); break;
    case 'notebook': if (desk?.view === 'notebook') turn(1); else look('notebook'); break;
    case 'record': if (desk?.view === 'record') toggleSongs(); else look('record'); break;
    case 'tablet': if (desk?.view === 'record') toggleSongs(); else look('record'); break;
    case 'phone': look('phone'); break;
    case 'books': location.assign('/research/'); break;
    case 'lamp': desk?.setLamp(desk.lampOn ? 0 : 1, 0.35); sound?.click(); break;
    case 'cat': desk?.purr(); sound?.purr(); break;
    case 'mug': desk?.sip(); break;
  }
}

// ---- The gate and the intro ------------------------------------------------------------------------
async function enter(how: 'sound' | 'quiet' | 'skip') {
  const gate = $('[data-gate]');
  gate?.classList.add('leaving');
  setTimeout(() => gate?.setAttribute('hidden', ''), 1400);
  html.classList.add('awake');
  if (how === 'sound') await setSound(true);
  if (how === 'skip' || sat() || reduced.matches || !desk) {
    settle(true);
    if (how === 'skip') openFile('about', { focus: true });
    if (how === 'sound') togglePlay(true);
    return;
  }
  state = 'intro';
  html.classList.add('intro');
  const me = ++run;
  const alive = () => me === run && state === 'intro';
  const d = desk;
  await wait(500);
  sound?.click();
  d.setLamp(1, 0.5);
  await wait(900);
  if (!alive()) return;
  d.setScreenGlow(1, 1.4);
  const fly = d.go('desk', 6.5);
  await wait(1400);
  if (!alive()) return;
  await type('whoami', alive);
  line(data?.name ?? 'Kushagra Tewari', 'out name');
  await wait(700);
  if (!alive()) return;
  await type('cat about.txt', alive);
  line(ABOUT, 'out');
  await wait(900);
  if (!alive()) return;
  await type('ls projects/', alive);
  line(projectList(), 'out');
  await fly;
  if (!alive()) return;
  if (sound?.playing) togglePlay(true);
  settle(false);
}

/** Done with the intro (or skipping it): sitting at the desk, everything lit. */
function settle(fast: boolean) {
  if (state === 'desk') return;
  run++;
  timers.forEach(clearTimeout);
  timers = [];
  state = 'desk';
  sessionStorage.setItem('sat', '1');
  html.classList.remove('intro');
  html.classList.add('at-desk', 'awake');
  if (!html.dataset.view) html.dataset.view = 'desk';
  $('[data-gate]')?.setAttribute('hidden', '');
  prefill();
  if (desk) {
    desk.setLamp(1, fast ? 0.4 : 0.01);
    desk.setScreenGlow(1, fast ? 0.6 : 0.01);
    if (desk.view === 'establish') desk.go('desk', 1.8);
  }
}

// ---- Sound and the record --------------------------------------------------------------------------
async function ensureSound() {
  if (!sound) { const { Sound } = await import('./sound'); sound = new Sound(); wireRecord(); }
  return sound;
}

async function setSound(on: boolean) {
  if (on) await (await ensureSound()).start();
  else {
    sound?.stop();
    if (sound?.record.playing) { sound.record.pause(); desk?.setMusic(false); showPlaying(); }
  }
  showSound(on);
}

function showSound(on: boolean) {
  $$<HTMLButtonElement>('[data-sound-toggle]').forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? 'Sound on' : 'Sound off';
  });
}

function wireRecord() {
  if (!sound) return;
  sound.record.onTrack = () => showPlaying();
  for (const el of $$<HTMLInputElement>('[data-mix]')) sound.setMix(el.dataset.mix as Mix, Number(el.value));
}

async function togglePlay(force?: boolean) {
  const s = await ensureSound();
  const play = force ?? !s.record.playing;
  if (play) {
    if (spotifyPlaying) spotify?.pause();
    if (!s.playing) { await s.start(); showSound(true); }
    s.record.play();
  } else s.record.pause();
  desk?.setMusic(play || spotifyPlaying);
  showPlaying();
}

// ---- Slow songs, through Spotify's own player -------------------------------------------------------
// Nothing from Spotify loads until the visitor asks. The iFrame API says when it plays, so the record
// on the desk spins with it, the generated tracks step aside, and the queue moves on when a song ends.
// A plain embed is the fallback (it plays, but cannot report back).
interface SpotifyState { isPaused: boolean; position: number; duration: number }
interface SpotifyController {
  play(): void; pause(): void; togglePlay(): void; loadUri(uri: string): void;
  addListener(ev: string, fn: (e: { data: SpotifyState }) => void): void;
}
type SpotifyApi = { createController: (el: Element, o: object, cb: (c: SpotifyController) => void) => void };
let spotify: SpotifyController | null = null;
let spotifyPlaying = false;
let song = 0;
let pendingPlay = false;

const songUri = (i: number) => `spotify:track:${SONGS[i].id}`;

function showSong() {
  $$<HTMLButtonElement>('[data-song]').forEach((b) => {
    if (Number(b.dataset.song) === song) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  if (spotifyPlaying) showPlaying();
}

function loadSpotify(start = 0) {
  const slot = $('[data-spotify-slot]');
  if (!slot) return;
  song = start;
  showSong();
  if (slot.childElementCount) { pickSong(start); return; }
  $('[data-spotify-ask]')?.setAttribute('hidden', '');
  $('[data-queue]')?.classList.add('live');
  const host = document.createElement('div');
  slot.append(host);
  pendingPlay = true; // the visitor asked for music: start it as soon as the player is ready
  const fallback = window.setTimeout(() => { if (!spotify) plainSpotify(slot); }, 6000);
  (window as unknown as { onSpotifyIframeApiReady?: (api: SpotifyApi) => void }).onSpotifyIframeApiReady = (api) => {
    api.createController(host, { uri: songUri(song), width: '100%', height: 152 }, (c) => {
      clearTimeout(fallback);
      spotify = c;
      slot.querySelector('iframe')?.setAttribute('title', 'Slow songs on Spotify');
      let endedUri = '';
      c.addListener('ready', () => { if (pendingPlay) { pendingPlay = false; c.play(); } });
      c.addListener('playback_update', (e) => {
        const { isPaused, position, duration, playingURI } = e.data as SpotifyState & { playingURI: string };
        // At the end of a song (or of its 30-second preview) Spotify sends position == duration and then goes
        // quiet without ever saying it paused. Treat that as the end: next song, or stop after the last one.
        if (duration > 0 && position >= duration - 300) {
          if (endedUri === playingURI) return;
          endedUri = playingURI;
          if (song < SONGS.length - 1) pickSong(song + 1);
          else onSpotify(false);
          return;
        }
        if (position < duration - 300) endedUri = '';
        onSpotify(!isPaused);
      });
    });
  };
  const s = document.createElement('script');
  s.src = 'https://open.spotify.com/embed/iframe-api/v1';
  s.async = true;
  s.onerror = () => { clearTimeout(fallback); plainSpotify(slot); };
  document.head.append(s);
}

/** Clicking the record player or the tablet while looking at them: play or pause the songs. */
function toggleSongs() {
  if (spotify) spotify.togglePlay();
  else loadSpotify(song);
}

/** The tablet by the monitor shows whatever is playing. Redrawn only when that changes. */
let tabletKey = '';
async function paintTablet() {
  if (!desk || !painted) return;
  const now = spotifyPlaying
    ? { title: SONGS[song].title, artist: SONGS[song].artist, playing: true, index: song }
    : sound?.record.playing
      ? { title: sound.record.track.title, artist: 'Made in your browser', playing: true, index: 4 }
      : null;
  const key = JSON.stringify(now);
  if (key === tabletKey) return;
  tabletKey = key;
  const { drawTablet } = await import('./desk/surfaces');
  if (desk) drawTablet(desk, now, SONGS);
}

function pickSong(i: number) {
  song = i;
  showSong();
  if (spotify) {
    const c = spotify;
    pendingPlay = true;
    c.loadUri(songUri(i));
    window.setTimeout(() => { if (pendingPlay) { pendingPlay = false; c.play(); } }, 900);
    return;
  }
  const f = $<HTMLIFrameElement>('[data-spotify-slot] iframe');
  if (f) f.src = `https://open.spotify.com/embed/track/${SONGS[i].id}`;
}

function plainSpotify(slot: HTMLElement) {
  slot.replaceChildren();
  const f = document.createElement('iframe');
  f.src = `https://open.spotify.com/embed/track/${SONGS[song].id}`;
  f.height = '152';
  f.title = 'Slow songs on Spotify';
  f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  f.loading = 'lazy';
  slot.append(f);
}

function onSpotify(playing: boolean) {
  if (playing === spotifyPlaying) return;
  spotifyPlaying = playing;
  if (playing && sound?.record.playing) sound.record.pause();
  desk?.setMusic(playing || !!sound?.record.playing);
  showPlaying();
}

function showPlaying() {
  paintTablet();
  if (spotifyPlaying) {
    $$('[data-play]').forEach((b) => { b.textContent = 'Play'; b.setAttribute('aria-pressed', 'false'); });
    const t0 = $('[data-track-title]');
    if (t0) t0.textContent = `Now playing: ${SONGS[song].title}, ${SONGS[song].artist} (Spotify)`;
    const np0 = $('[data-now-playing]');
    if (np0) np0.textContent = `♪ ${SONGS[song].title}`;
    return;
  }
  const on = !!sound?.record.playing;
  const title = sound?.record.track.title ?? '';
  $$('[data-play]').forEach((b) => { b.textContent = on ? 'Pause' : 'Play'; b.setAttribute('aria-pressed', String(on)); });
  const t = $('[data-track-title]');
  if (t) t.textContent = sound ? (on ? `Now playing: ${title}` : `Paused: ${title}`) : 'Four slow tracks, played by your browser as you listen.';
  const np = $('[data-now-playing]');
  if (np) np.textContent = on ? `♪ ${title}` : '';
}

// ---- Wiring ----------------------------------------------------------------------------------------
function tickClock() {
  const c = $('[data-clock]');
  if (!c) return;
  const d = new Date();
  c.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function wire() {
  const on = (sel: string, fn: (el: HTMLElement, e: Event) => void, ev = 'click') =>
    $$(sel).forEach((el) => {
      const key = `wired${ev}`;
      if (el.dataset[key]) return;
      el.dataset[key] = '1';
      el.addEventListener(ev, (e) => fn(el, e));
    });
  on('[data-sound-toggle]', () => setSound(!(sound?.playing ?? false)));
  on('[data-enter]', (el, e) => { e.preventDefault(); enter(el.dataset.enter as 'sound' | 'quiet' | 'skip'); });
  on('[data-file]', (el) => openFile(el.dataset.file!));
  on('[data-open]', (el) => openFile(el.dataset.open!));
  on('[data-run]', (el) => runEval(el.dataset.run!));
  on('[data-view]', (el) => look(el.dataset.view as View));
  on('[data-back]', () => back());
  on('[data-page]', (el) => turn(Number(el.dataset.page)));
  on('[data-play]', () => togglePlay());
  on('[data-song]', (el) => loadSpotify(Number(el.dataset.song)));
  on('[data-next]', async () => { const s = await ensureSound(); s.record.skip(); if (!s.record.playing) togglePlay(true); });
  on('[data-mix]', (el) => sound?.setMix(el.dataset.mix as Mix, Number((el as HTMLInputElement).value)), 'input');
  on('[data-nav]', (el, e) => {
    if (!onStage()) return;
    e.preventDefault();
    if (el.dataset.nav === 'contact') openFile('contact');
    else openFile(file === 'contact' ? 'about' : file);
  });
  showSound(sound?.playing ?? false);
  showPlaying();
  tickClock();
}

const HASH: Record<string, View> = { career: 'board', music: 'record', notebook: 'notebook', contact: 'phone' };

// A link or an edited address that changes only the hash moves the camera too.
window.addEventListener('hashchange', () => {
  if (!onStage() || state === 'gate') return;
  const id = location.hash.slice(1);
  if (id && $(`[data-pane="${id}"]`) && id !== 'contact') openFile(id);
  else if (HASH[id]) look(HASH[id]);
  else if (id === 'screen') openFile('about');
  else if (!id) look('desk');
});

function setupPage() {
  if (onStage()) {
    lenis?.stop();
    html.classList.add('on-stage');
    html.dataset.view = 'desk';
    mount();
    const id = location.hash.slice(1);
    if (state !== 'gate' || sat() || id) {
      // Coming back, or arriving on a link to one part: no gate.
      state = state === 'gate' ? 'intro' : state;
      settle(true);
      if (id && $(`[data-pane="${id}"]`) && id !== 'contact') openFile(id);
      else if (HASH[id]) look(HASH[id]);
      else if (id === 'screen') openFile('about');
      else look('desk');
    } else html.classList.remove('awake');
  } else {
    html.classList.remove('on-stage', 'at-desk', 'intro', 'screen-open');
    delete html.dataset.view;
    html.classList.add('awake');
    desk?.mountScreen(null, null);
    if (!lenis && !reduced.matches) {
      lenis = new Lenis({ lerp: 0.07, wheelMultiplier: 0.85 });
      const raf = (time: number) => { lenis!.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
    lenis?.start();
    lenis?.resize();
    if (desk) { desk.setLamp(1, 1); desk.setScreenGlow(1, 1); desk.go('reading', 2); }
  }
}

// Hover names and clicks on things in the room.
let hoverRaf = 0;
let lastMove: PointerEvent | null = null;
const overUI = (el: EventTarget | null) =>
  el instanceof Element && !!el.closest('a, button, input, label, [data-screen], .panel, .look, .top, .gate, .back');
addEventListener('pointermove', (e) => {
  desk?.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  lastMove = e;
  if (hoverRaf) return;
  hoverRaf = requestAnimationFrame(() => {
    hoverRaf = 0;
    const label = $('[data-hover-label]');
    const ev = lastMove;
    if (!label || !ev || !desk || !onStage() || state !== 'desk' || overUI(ev.target)) {
      label?.classList.remove('on');
      document.body.style.cursor = '';
      return;
    }
    const name = desk.pick(ev.clientX, ev.clientY);
    document.body.style.cursor = name ? 'pointer' : '';
    if (!name) { label.classList.remove('on'); return; }
    let text = NAMES[name] ?? (name.startsWith('card:') ? `Open ${data?.notes.find((n) => n.id === name.slice(5))?.title ?? 'it'} on the screen` : '');
    if (name === 'record') text = sound?.record.playing ? 'Pause the record' : 'Music';
    if (name === 'lamp') text = desk.lampOn ? 'Switch off the lamp' : 'Switch on the lamp';
    if (name === 'notebook' && desk.view === 'notebook') text = 'Turn the page';
    label.textContent = text;
    label.style.transform = `translate3d(${ev.clientX + 16}px, ${ev.clientY + 14}px, 0)`;
    label.classList.add('on');
  });
}, { passive: true });

// From across the room, a click anywhere on the monitor sits you down in front of it first.
// Opening a file already does that, so file buttons keep their own behaviour.
addEventListener('click', (e) => {
  const t = e.target instanceof Element ? e.target : null;
  if (!t?.closest('[data-desk-layer] [data-screen]') || !desk || !onStage() || narrow()) return;
  if (html.dataset.view === 'screen' || t.closest('[data-file]')) return;
  e.preventDefault();
  e.stopPropagation();
  look('screen');
}, true);

let downAt: [number, number] | null = null;
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
addEventListener('click', (e) => {
  if (!desk || !onStage() || state !== 'desk' || overUI(e.target) || !downAt) return;
  if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  const name = desk.pick(e.clientX, e.clientY);
  if (name) act(name);
  else if (html.dataset.view !== 'desk') back();
});

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !onStage()) return;
  if (state === 'intro') settle(true);
  else if (state === 'desk' && html.dataset.view !== 'desk') back();
});
let lastNarrow = narrow();
addEventListener('resize', () => { if (narrow() !== lastNarrow) { lastNarrow = narrow(); mount(); } });
reduced.addEventListener('change', () => desk?.setReducedMotion(reduced.matches));
setInterval(tickClock, 30000);

document.addEventListener('astro:before-swap', (e) => {
  const next = (e as unknown as { newDocument: Document }).newDocument.documentElement;
  for (const c of ['ready', 'flat', 'awake', 'has-desk']) if (html.classList.contains(c)) next.classList.add(c);
});

document.addEventListener('astro:page-load', () => {
  wire();
  if (!data) { const el = $('#desk-data'); if (el) data = JSON.parse(el.textContent || '{}'); }
  if (desk && !painted) paint();
  setupPage();
  if (!desk) boot();
});
