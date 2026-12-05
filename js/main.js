/* Apex Noir — scroll-scrubbed film
 *
 * The clips are pre-extracted to WebP frames (assets/frames/NN/0001.webp …).
 * Scroll position maps to a "timeline" t, measured in clips: t = 0 is the first
 * frame of the first clip, t = 1 the end of it, and so on. Panels declare when they
 * appear with data-in="a,b" (fade in between t=a and t=b) and data-out="c,d".
 */

// WhatsApp number in international format, digits only (placeholder: replace with the real one)
const WHATSAPP_NUMBER = '000000000000';

const CLIPS = [
  { dir: '01', count: 119 },                // 0  dark showroom → lights on → hero
  { dir: '02', count: 119 },                // 1  hero → front
  { dir: '03', count: 119 },                // 2  front → headlight
  { dir: '04', count: 119 },                // 3  headlight → front wheel
  { dir: '05', count: 119 },                // 4  wheel → along the side → rear wing
  { dir: '06', count: 119 },                // 5  wing → side profile
  { dir: '07', count: 119 },                // 6  profile → exploded view
  { dir: '07', count: 118, reverse: true }, // 7  exploded view → reassembled (clip 07 played backwards)
  { dir: '08', count: 119 },                // 8  profile → hero
  { dir: '09', count: 119 },                // 9  hero → drives out → empty showroom
];
const SCROLL_PER_CLIP = 1.6; // viewport heights of scrolling per clip
const TAIL = 0.6;            // extra timeline after the last clip so the booking form can be used

const frames = [];
const clipStart = [];
CLIPS.forEach(c => {
  clipStart.push(frames.length);
  for (let k = 0; k < c.count; k++) {
    // reversed clip skips its last frame: the forward clip already showed it
    const n = c.reverse ? c.count - k : k + 1;
    frames.push(`assets/frames/${c.dir}/${String(n).padStart(4, '0')}.webp`);
  }
});
const TOTAL = frames.length;
const T_MAX = CLIPS.length + TAIL;

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const film = document.getElementById('film');
const header = document.getElementById('header');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Loading (shared images for frames that appear twice) ---------- */
const cache = new Map();   // url → Image
const images = new Array(TOTAL);
const loaded = new Uint8Array(TOTAL);

function loadFrame(i) {
  const url = frames[i];
  if (cache.has(url)) {
    const img = cache.get(url);
    const done = () => { images[i] = img; loaded[i] = 1; };
    return img.complete ? Promise.resolve(done()) : new Promise(r => img.addEventListener('load', () => r(done()), { once: true }));
  }
  return new Promise(resolve => {
    const img = new Image();
    img.decoding = 'async';
    cache.set(url, img);
    img.onload = () => { images[i] = img; loaded[i] = 1; resolve(); };
    img.onerror = resolve;
    img.src = url;
  });
}

async function loadRange(from, to, onEach, concurrency = 8) {
  let next = from;
  const worker = async () => {
    while (next < to) { const i = next++; await loadFrame(i); onEach && onEach(); }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
}

async function boot() {
  document.body.classList.add('is-loading');
  const bar = document.getElementById('loaderBar');
  const pct = document.getElementById('loaderPct');
  const first = CLIPS[0].count; // the page opens once the first clip is ready
  let done = 0;
  await loadRange(0, first, () => {
    done++;
    const p = Math.round((done / first) * 100);
    bar.style.width = p + '%';
    pct.textContent = p + '%';
  });
  document.getElementById('loader').classList.add('is-done');
  document.body.classList.remove('is-loading');
  needsDraw = true;
  loadRange(first, TOTAL, () => { needsDraw = true; }, 6); // the rest streams in the background
}

/* ---------- Drawing ---------- */
let cw = 0, ch = 0, needsDraw = true, drawn = -1;
const VIDEO_RATIO = 16 / 9;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cw = canvas.width = Math.round(innerWidth * dpr);
  ch = canvas.height = Math.round(innerHeight * dpr);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  film.style.height = (innerHeight + (CLIPS.length + TAIL) * SCROLL_PER_CLIP * innerHeight) + 'px';
  placeHotspots();
  needsDraw = true;
}

function nearestLoaded(i) {
  if (loaded[i]) return i;
  for (let d = 1; d < TOTAL; d++) {
    if (i - d >= 0 && loaded[i - d]) return i - d;
    if (i + d < TOTAL && loaded[i + d]) return i + d;
  }
  return -1;
}

function draw(index) {
  const i = nearestLoaded(index);
  if (i < 0) return;
  const img = images[i];
  const s = Math.max(cw / img.width, ch / img.height); // cover
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  drawn = i;
}

/* Timeline position → frame index (as a float, for smoothing) */
function frameAt(t) {
  const tc = Math.min(Math.max(t, 0), CLIPS.length - 1e-6);
  const ci = Math.floor(tc);
  return clipStart[ci] + (tc - ci) * (CLIPS[ci].count - 1);
}

/* ---------- Hotspots pinned to points in the video ---------- */
const hotspots = [...document.querySelectorAll('[data-u]')];
function placeHotspots() {
  // same "cover" maths as the canvas, in CSS pixels
  const W = innerWidth, H = innerHeight;
  const s = Math.max(W / VIDEO_RATIO, H);
  const vw = s * VIDEO_RATIO, vh = s;
  const ox = (W - vw) / 2, oy = (H - vh) / 2;
  for (const el of hotspots) {
    if (el.dataset.side === undefined) el.dataset.side = el.classList.contains('hs--left') ? 'left' : 'right';
    const x = ox + parseFloat(el.dataset.u) * vw;
    el.style.left = x + 'px';
    el.style.top = (oy + parseFloat(el.dataset.v) * vh) + 'px';
    // on narrow screens the video is cropped: hide points that fall outside, keep labels on screen
    el.hidden = x < 12 || x > W - 12;
    const room = 150;
    const left = el.dataset.side === 'left' ? x - room > 0 : x + room > W;
    el.classList.toggle('hs--left', left);
  }
}

/* ---------- Scroll → timeline ---------- */
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const ease = x => x * x * (3 - 2 * x);

const animated = [...document.querySelectorAll('[data-in]')].map(el => {
  const [a, b] = el.dataset.in.split(',').map(Number);
  const out = el.dataset.out ? el.dataset.out.split(',').map(Number) : [1e9, 1e9 + 1]; // never fades out
  return { el, a, b, c: out[0], d: out[1], panel: el.classList.contains('panel') || el.classList.contains('hero__title'), still: el.classList.contains('hs') };
});

function updatePanels(t) {
  for (const o of animated) {
    const vin = ease(ramp(t, o.a, o.b));
    const vout = ease(ramp(t, o.c, o.d));
    const op = vin * (1 - vout);
    o.el.style.opacity = op.toFixed(3);
    if (o.still) {
      o.el.style.setProperty('--s', (0.6 + 0.4 * op).toFixed(3));
    } else {
      const dist = o.panel ? 40 : 24;
      const y = (1 - vin) * dist - vout * dist;
      o.el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    }
    o.el.style.pointerEvents = op > 0.5 ? '' : 'none';
    o.el.style.visibility = op < 0.002 ? 'hidden' : 'visible';
  }
}

/* Counters roll up with the scroll (and back down when scrolling up) */
const counters = [...document.querySelectorAll('[data-count]')].map(el => {
  const [a, b] = el.dataset.countIn.split(',').map(Number);
  return { el, a, b, value: parseFloat(el.dataset.count), decimals: parseInt(el.dataset.decimals || '0', 10), last: '' };
});

function updateCounters(t) {
  for (const c of counters) {
    const p = 1 - Math.pow(1 - ramp(t, c.a, c.b), 3); // ease-out: fast start, settles on the value
    const text = (c.value * p).toFixed(c.decimals);
    if (text !== c.last) { c.el.textContent = text; c.last = text; }
  }
}

function filmMetrics() {
  return { top: film.offsetTop, span: film.offsetHeight - innerHeight };
}

function timelineFromScroll() {
  const { top, span } = filmMetrics();
  return Math.min(1, Math.max(0, (scrollY - top) / span)) * T_MAX;
}

let current = 0;
const progressBar = document.getElementById('progressBar');

function tick() {
  const t = timelineFromScroll();
  const target = Math.min(frameAt(t), TOTAL - 1);
  current = reduceMotion ? target : current + (target - current) * 0.18;
  if (Math.abs(target - current) < 0.01) current = target;

  const idx = Math.round(current);
  if (needsDraw || idx !== drawn) { draw(idx); needsDraw = false; }

  updatePanels(t);
  updateCounters(t);
  const max = document.documentElement.scrollHeight - innerHeight;
  progressBar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  requestAnimationFrame(tick);
}

/* ---------- Smooth scroll + navigation ---------- */
let lenis = null;
if (window.Lenis && !reduceMotion) {
  lenis = new Lenis({ duration: 1.25, smoothWheel: true, wheelMultiplier: 0.9 });
  const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}

function smoothScrollTo(y) {
  lenis ? lenis.scrollTo(y, { duration: 2.2 }) : scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
}

function scrollToTimeline(t) {
  const { top, span } = filmMetrics();
  smoothScrollTo(top + (t / T_MAX) * span);
}

const packageSelect = document.getElementById('bkPackage');

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"], [data-goto]');
  if (!a) return;
  if (a.dataset.package && packageSelect) packageSelect.value = a.dataset.package;
  if (a.dataset.goto) {
    e.preventDefault();
    header.classList.remove('is-open');
    scrollToTimeline(parseFloat(a.dataset.goto));
    return;
  }
  const id = a.getAttribute('href').slice(1);
  const target = id && document.getElementById(id);
  if (target && !target.closest('.film')) {
    e.preventDefault();
    header.classList.remove('is-open');
    smoothScrollTo(target.getBoundingClientRect().top + scrollY - 70);
  }
});

document.getElementById('burger').addEventListener('click', () => header.classList.toggle('is-open'));

/* ---------- Booking form → WhatsApp message ---------- */
const form = document.getElementById('bookingForm');
const dateInput = document.getElementById('bkDate');
dateInput.min = new Date().toISOString().slice(0, 10);

form.addEventListener('submit', e => {
  e.preventDefault();
  if (!form.reportValidity()) return;
  const f = new FormData(form);
  const lines = [
    'Hi Apex Noir, I would like to book the BMW M4 Obsidian Edition.',
    '',
    `Name: ${f.get('name')}`,
    `Phone: ${f.get('phone')}`,
    `Package: ${f.get('package')}`,
    `Date: ${f.get('date')}`,
    `Pickup: ${f.get('location')}`,
  ];
  if (f.get('message')) lines.push(`Notes: ${f.get('message')}`);
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
  document.getElementById('bkStatus').textContent = 'Opening WhatsApp with your booking details…';
});

document.getElementById('year').textContent = new Date().getFullYear();

addEventListener('resize', resize);
resize();
updatePanels(0);
requestAnimationFrame(tick);
boot();
