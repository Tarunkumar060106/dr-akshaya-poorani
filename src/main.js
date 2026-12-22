import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
root.classList.replace('no-js', 'js');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const EASE = 'expo.out';
const header = document.querySelector('[data-header]');
const headerOffset = () => -(header?.offsetHeight ?? 0) - 16;

/* ---------- Smooth scroll ---------- */
let lenis = null;
if (!reduceMotion) {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollToEl(el) {
  if (lenis) lenis.scrollTo(el, { offset: headerOffset(), duration: 1.4 });
  else el.scrollIntoView({ block: 'start' });
}

// Scroll padding and the mobile menu hang off the real header height.
new ResizeObserver(([entry]) => {
  root.style.setProperty('--header-h', `${Math.round(entry.borderBoxSize[0].blockSize)}px`);
}).observe(header);

/* ---------- Header: border once scrolled, hides on the way down ---------- */
let lastY = window.scrollY;
function onScroll() {
  const y = window.scrollY;
  header.classList.toggle('is-scrolled', y > 8);
  const menuOpen = nav?.classList.contains('is-open');
  header.classList.toggle('is-hidden', !menuOpen && y > 500 && y > lastY);
  lastY = y;
}
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------- Current-section underline ---------- */
const nav = document.querySelector('[data-nav]');
const navLinks = [...nav.querySelectorAll('a')];
const visible = new Set();
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((e) => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)));
  navLinks.forEach((a) => {
    if (visible.has(a.hash.slice(1))) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}, { rootMargin: '-45% 0px -50% 0px' });
navLinks.forEach((a) => { const t = document.querySelector(a.hash); if (t) sectionObserver.observe(t); });
onScroll();

/* ---------- Mobile menu ---------- */
const menuBtn = document.querySelector('[data-menu-toggle]');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? menuBtn.dataset.labelClose : menuBtn.dataset.labelOpen);
}
menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

/* ---------- Treatments: grouped cards open a detail card below ---------- */
const tabs = [...document.querySelectorAll('[data-tab]')];
const panelsWrap = document.querySelector('.treat__panels');
const panels = new Map([...document.querySelectorAll('[data-panel]')].map((p) => [p.dataset.panel, p]));
let currentTab = 'proctology';
panels.forEach((p, id) => { p.hidden = id !== currentTab; });

function selectTab(id, { reveal = false } = {}) {
  if (!panels.has(id)) return;
  // Bring the detail card into view when it sits below the fold (always true on phones).
  if (reveal && panelsWrap.getBoundingClientRect().top > window.innerHeight * 0.6) scrollToEl(panelsWrap);
  if (id === currentTab) return;
  const prev = panels.get(currentTab);
  const next = panels.get(id);
  tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.tab === id)));
  currentTab = id;
  if (reduceMotion) { prev.hidden = true; next.hidden = false; return; }

  gsap.killTweensOf([prev, next]);
  gsap.to(prev, { autoAlpha: 0, duration: 0.35, ease: 'power2.out', onComplete: () => { prev.hidden = true; gsap.set(prev, { clearProps: 'all' }); } });
  next.hidden = false;
  const media = next.querySelector('.treat-card__media');
  const tl = gsap.timeline({ defaults: { ease: EASE } });
  tl.fromTo(next, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 })
    .fromTo(media, { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: 1.1, ease: 'expo.inOut' }, 0)
    .fromTo(next.querySelectorAll('.treat-card__body > *'), { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.05 }, 0.1);
}

tabs.forEach((t) => t.addEventListener('click', () => selectTab(t.dataset.tab, { reveal: true })));
document.querySelectorAll('[data-treat-link]').forEach((a) => {
  a.addEventListener('click', () => selectTab(a.dataset.treatLink));
});

/* ---------- Mobile card navigation ---------- */
document.querySelectorAll('.inclusive__grid, .pubs').forEach((row) => {
  const cards = [...row.children];
  const controls = document.createElement('div');
  controls.className = 'swipe-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-labelledby', row.closest('section').getAttribute('aria-labelledby'));
  const buttons = cards.map((card, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', root.lang === 'ta'
      ? `${cards.length} அட்டைகளில் ${index + 1} ஆம் அட்டையைக் காட்டு`
      : `Show card ${index + 1} of ${cards.length}`);
    button.setAttribute('aria-pressed', String(index === 0));
    button.addEventListener('click', () => {
      const padding = parseFloat(getComputedStyle(row).paddingLeft) || 0;
      row.scrollTo({
        left: row.scrollLeft + card.getBoundingClientRect().left - row.getBoundingClientRect().left - padding,
        behavior: reduceMotion ? 'instant' : 'smooth',
      });
    });
    controls.append(button);
    return button;
  });
  const sync = () => {
    const left = row.getBoundingClientRect().left + (parseFloat(getComputedStyle(row).paddingLeft) || 0);
    const distances = cards.map((card) => Math.abs(card.getBoundingClientRect().left - left));
    const active = distances.indexOf(Math.min(...distances));
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === active)));
  };
  row.classList.add('has-swipe-controls');
  row.after(controls);
  row.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(row);
});

/* ---------- Patient voices ----------
   Default: an endless strip drifting left to right (paused on hover/focus).
   Reduced motion: a still, swipeable row with arrow buttons. */
const voicesRow = document.querySelector('[data-voices-row]');
if (!reduceMotion) {
  // Two identical sets side by side; sliding from -50% to 0 loops seamlessly.
  [...voicesRow.children].forEach((card) => {
    const clone = card.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    voicesRow.append(clone);
  });
  voicesRow.closest('.voices').classList.add('is-marquee');
  const setMarqueeSpeed = () => {
    const pxPerSecond = 40;
    voicesRow.style.setProperty('--marquee-duration', `${(voicesRow.scrollWidth / 2) / pxPerSecond}s`);
  };
  setMarqueeSpeed();
  window.addEventListener('resize', setMarqueeSpeed);
}
const prevBtn = document.querySelector('[data-voices-prev]');
const nextBtn = document.querySelector('[data-voices-next]');
function stepVoices(dir) {
  const card = voicesRow.querySelector('.voice-card');
  const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(voicesRow).columnGap || 0);
  voicesRow.scrollBy({ left: dir * step, behavior: reduceMotion ? 'auto' : 'smooth' });
}
function syncVoiceButtons() {
  const max = voicesRow.scrollWidth - voicesRow.clientWidth - 2;
  prevBtn.disabled = voicesRow.scrollLeft <= 2;
  nextBtn.disabled = voicesRow.scrollLeft >= max;
}
prevBtn.addEventListener('click', () => stepVoices(-1));
nextBtn.addEventListener('click', () => stepVoices(1));
voicesRow.addEventListener('scroll', syncVoiceButtons, { passive: true });
window.addEventListener('resize', syncVoiceButtons);
syncVoiceButtons();

/* ---------- FAQ: animated <details> ---------- */
document.querySelectorAll('[data-accordion] > details').forEach((details) => {
  const summary = details.querySelector('summary');
  const content = details.querySelector('.qa__a');
  summary.addEventListener('click', (e) => {
    if (reduceMotion) return;
    e.preventDefault();
    if (details.open) {
      gsap.to(content, { height: 0, duration: 0.45, ease: 'power3.inOut', onComplete: () => { details.open = false; gsap.set(content, { clearProps: 'height' }); ScrollTrigger.refresh(); } });
    } else {
      details.open = true;
      gsap.fromTo(content, { height: 0 }, { height: 'auto', duration: 0.7, ease: EASE, onComplete: () => ScrollTrigger.refresh() });
    }
  });
});

/* ---------- In-page links glide with Lenis ---------- */
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || link.getAttribute('href') === '#') return;
  const target = document.querySelector(link.hash);
  if (!target) return;
  e.preventDefault();
  setMenu(false);
  scrollToEl(target);
  history.replaceState(null, '', link.hash);
});

/* ---------- Counters ---------- */
function runCounters() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const comma = el.dataset.format === 'comma';
    const state = { v: 0 };
    gsap.to(state, {
      v: end, duration: 2, ease: 'power3.out',
      onUpdate: () => { const n = Math.round(state.v); el.textContent = comma ? n.toLocaleString('en-IN') : n; },
    });
  });
}

/* ---------- Word splitting for headline reveals ---------- */
function splitWords(el) {
  const words = [];
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const mask = document.createElement('span');
          mask.className = 'w';
          const inner = document.createElement('span');
          inner.textContent = part;
          mask.append(inner);
          words.push(inner);
          frag.append(mask);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
        walk(child);
      }
    });
  };
  walk(el);
  return words;
}

/* ---------- Curtain: once per visit ---------- */
const curtain = document.querySelector('[data-curtain]');
let firstVisit = true;
try {
  firstVisit = !sessionStorage.getItem('intro-seen');
  sessionStorage.setItem('intro-seen', '1');
} catch { /* storage blocked: show the intro */ }

/* ---------- Motion ---------- */
if (reduceMotion) {
  curtain?.remove();
} else {
  const heroTitle = document.querySelector('[data-hero-title]');
  heroTitle.setAttribute('data-split-words', '');
  const heroWords = splitWords(heroTitle);
  const stats = document.querySelectorAll('.stat');

  gsap.set(heroWords, { yPercent: 100, autoAlpha: 0 });
  gsap.set('.hero__accent', { '--underline-hidden': '100%' });
  gsap.set('[data-hero-rise]', { y: 14, autoAlpha: 0 });
  gsap.set('[data-hero-backdrop]', { autoAlpha: 0, y: 16 });
  gsap.set('[data-hero-card]', { y: 14, autoAlpha: 0 });
  gsap.set(stats, { y: 18, autoAlpha: 0 });

  // Scrolling waits for the curtain only on the first visit; repeat visits stay scrollable.
  const holdScroll = firstVisit && curtain;
  const intro = gsap.timeline({
    defaults: { ease: 'power3.out' }, paused: true,
    onStart: () => holdScroll && lenis?.stop(),
    onComplete: () => holdScroll && lenis?.start(),
  });
  if (firstVisit && curtain) {
    curtain.style.animation = 'none';
    intro
      .fromTo('.curtain__name', { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.7 })
      .fromTo('.curtain__line', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'power3.inOut' }, 0.1)
      .to(curtain, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'expo.inOut', onComplete: () => curtain.remove() }, '+=0.1');
  } else {
    curtain?.remove();
  }
  intro
    .to('[data-hero-backdrop]', { autoAlpha: 1, y: 0, duration: 0.95 }, firstVisit ? '-=0.5' : 0)
    .to(heroWords, { yPercent: 0, autoAlpha: 1, duration: 0.85, stagger: 0.035 }, '<0.05')
    .addLabel('hero-text', '<')
    .to('[data-hero-rise]', { y: 0, autoAlpha: 1, duration: 0.75, stagger: 0.06 }, '<0.22')
    .to('[data-hero-card]', { y: 0, autoAlpha: 1, duration: 0.75 }, '<0.12')
    .to(stats, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.05, onStart: runCounters }, '<0.1')
    .to('.hero__accent', { '--underline-hidden': '0%', duration: 0.9, ease: 'power2.inOut' }, 'hero-text+=0.65');
  intro.play();

  // Section headlines rise word by word.
  document.querySelectorAll('[data-split-words]:not([data-hero-title])').forEach((h) => {
    const words = splitWords(h);
    gsap.from(words, { yPercent: 115, duration: 1.2, ease: EASE, stagger: 0.04, scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
  });

  // Body reveals.
  gsap.set('[data-reveal]', { y: 28, autoAlpha: 0 });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%', once: true,
    onEnter: (batch) => gsap.to(batch, { y: 0, autoAlpha: 1, duration: 1.1, ease: EASE, stagger: 0.08, overwrite: true }),
  });

  // Images open like a lens, then drift with the scroll.
  document.querySelectorAll('[data-img-reveal]').forEach((fig) => {
    const img = fig.querySelector('img');
    gsap.fromTo(fig, { clipPath: 'inset(14% 14% 14% 14% round 28px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 28px)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: fig, start: 'top 82%', once: true },
    });
    gsap.fromTo(img, { scale: 1.25, yPercent: -6 }, { scale: 1.08, yPercent: 6, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // Care journey: the band settles into place and the line draws through each step.
  const journey = document.querySelector('[data-journey]');
  const steps = [...journey.querySelectorAll('.journey__step')];
  const progress = journey.querySelector('[data-journey-progress]');
  gsap.fromTo(journey, { scale: 0.93, borderRadius: 56 }, {
    scale: 1, borderRadius: 28, ease: 'none', scrollTrigger: { trigger: journey, start: 'top bottom', end: 'top 35%', scrub: true },
  });
  const vertical = () => window.matchMedia('(max-width: 900px)').matches;
  gsap.fromTo(progress, { scaleX: vertical() ? 1 : 0, scaleY: vertical() ? 0 : 1 }, {
    scaleX: 1, scaleY: 1, ease: 'none',
    scrollTrigger: {
      trigger: journey, start: 'top 65%', end: 'bottom 70%', scrub: 0.6,
      onUpdate: (self) => steps.forEach((s, i) => s.classList.toggle('is-on', self.progress >= i / (steps.length - 1) - 0.02)),
    },
  });
  steps.forEach((s, i) => gsap.from(s.querySelectorAll('h3, p'), { y: 18, autoAlpha: 0, duration: 1, ease: EASE, delay: i * 0.08, scrollTrigger: { trigger: journey, start: 'top 70%', once: true } }));

  // Treatment card enters with a wipe the first time it comes into view.
  const firstCard = panels.get(currentTab);
  gsap.from(firstCard.querySelector('.treat-card__media'), { clipPath: 'inset(0 0 0 100%)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: firstCard, start: 'top 80%', once: true } });

  // Side leaves fade in as their section arrives, then sway and drift with the scroll.
  // Each property has exactly one owner (opacity: entrance, transform: scroll) so tweens never fight.
  document.querySelectorAll('[data-leaf]').forEach((leaf, i) => {
    const dir = leaf.className.includes('right') ? 1 : -1;
    const section = leaf.closest('section');
    gsap.fromTo(leaf, { autoAlpha: 0 }, {
      autoAlpha: 1, duration: 1.6, ease: 'power2.out',
      scrollTrigger: { trigger: section, start: 'top 85%', once: true },
    });
    gsap.fromTo(leaf, { yPercent: i % 2 ? 12 : -12, xPercent: 6 * dir, rotation: -4 * dir }, {
      yPercent: i % 2 ? -12 : 12, xPercent: 0, rotation: 4 * dir, ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: 0.8 },
    });
  });

  // Magnetic primary buttons on precise pointers.
  if (finePointer) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.25);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }
}

// Fonts and images change layout; re-measure triggers once they land.
document.fonts?.ready.then(() => ScrollTrigger.refresh());
window.addEventListener('load', () => ScrollTrigger.refresh());
