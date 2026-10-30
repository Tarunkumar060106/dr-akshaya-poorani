import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'expo.out';
const header = document.querySelector('[data-header]');
const headerOffset = () => -(header?.offsetHeight ?? 0) - 16;

// The mobile menu and scroll padding hang off the real header height, which changes as the brand line wraps.
new ResizeObserver(([entry]) => {
  document.documentElement.style.setProperty('--header-h', `${Math.round(entry.borderBoxSize[0].blockSize)}px`);
}).observe(header);

/* ---------- Smooth scroll ---------- */
let lenis = null;
if (!reduceMotion) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollToEl(el) {
  if (lenis) lenis.scrollTo(el, { offset: headerOffset(), duration: 1.2 });
  else el.scrollIntoView({ block: 'start' });
}

/* ---------- Header: border once scrolled, hides on the way down ---------- */
let lastY = window.scrollY;
function onScroll() {
  const y = window.scrollY;
  header.classList.toggle('is-scrolled', y > 8);
  const menuOpen = document.querySelector('[data-nav]')?.classList.contains('is-open');
  header.classList.toggle('is-hidden', !menuOpen && y > 400 && y > lastY);
  lastY = y;
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- Current-section underline in the nav ---------- */
const navLinks = [...document.querySelectorAll('[data-nav] a')];
const visible = new Set();
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) visible.add(entry.target.id);
    else visible.delete(entry.target.id);
  });
  // Sections without a nav link clear the underline rather than leaving a stale one.
  navLinks.forEach((a) => {
    if (visible.has(a.hash.slice(1))) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}, { rootMargin: '-45% 0px -50% 0px' });
navLinks.forEach((a) => {
  const target = document.querySelector(a.hash);
  if (target) sectionObserver.observe(target);
});

/* ---------- Mobile menu ---------- */
const menuBtn = document.querySelector('[data-menu-toggle]');
const nav = document.querySelector('[data-nav]');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuBtn?.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

/* ---------- Tamil toggle (translation pending) ---------- */
const langBtn = document.querySelector('[data-lang-toggle]');
const langNote = document.querySelector('[data-lang-note]');
langBtn?.addEventListener('click', () => { langNote.hidden = !langNote.hidden; });

/* ---------- Accordions: animated <details>, iris opens on treatments ---------- */
function animateOpen(details) {
  const content = details.querySelector(':scope > :not(summary)');
  details.open = true;
  if (reduceMotion) return;
  gsap.fromTo(content, { height: 0, opacity: 0 }, {
    height: 'auto', opacity: 1, duration: 0.7, ease: EASE, clearProps: 'height,opacity',
    onComplete: () => ScrollTrigger.refresh(),
  });
  const iris = content.querySelector('.iris');
  if (iris) {
    gsap.fromTo(iris, { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(50% at 50% 50%)', duration: 1.1, ease: EASE, delay: 0.1 });
  }
}

function animateClose(details) {
  const content = details.querySelector(':scope > :not(summary)');
  if (reduceMotion) { details.open = false; return; }
  gsap.to(content, {
    height: 0, opacity: 0, duration: 0.45, ease: 'power3.inOut',
    onComplete: () => { details.open = false; gsap.set(content, { clearProps: 'height,opacity' }); ScrollTrigger.refresh(); },
  });
}

document.querySelectorAll('[data-accordion] > details').forEach((details) => {
  const summary = details.querySelector('summary');
  summary.addEventListener('click', (e) => {
    e.preventDefault();
    if (details.open) { animateClose(details); return; }
    // Treatments open one at a time; questions can stay open side by side.
    if (details.classList.contains('treat')) {
      document.querySelectorAll('details.treat[open]').forEach((d) => { if (d !== details) animateClose(d); });
    }
    animateOpen(details);
  });
});

/* ---------- In-page links: open the target treatment, then glide to it ---------- */
function openTarget(target) {
  if (target.matches('details') && !target.open) {
    document.querySelectorAll('details.treat[open]').forEach((d) => { if (d !== target) d.open = false; });
    animateOpen(target);
  }
}
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || link.getAttribute('href') === '#') return;
  const target = document.querySelector(link.hash);
  if (!target) return;
  e.preventDefault();
  setMenu(false);
  openTarget(target);
  scrollToEl(target);
  history.replaceState(null, '', link.hash);
});
if (location.hash) {
  const target = document.querySelector(location.hash);
  if (target) openTarget(target);
}

/* ---------- Motion ---------- */
if (!reduceMotion) {
  // Hero: the headline rises line by line while the scope irises open.
  const title = document.querySelector('[data-split]');
  if (title) {
    const words = [];
    const wrapWords = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const mask = document.createElement('span');
            mask.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.08em;margin-bottom:-.08em';
            const inner = document.createElement('span');
            inner.style.display = 'inline-block';
            inner.textContent = part;
            mask.append(inner);
            words.push(inner);
            frag.append(mask);
          });
          child.replaceWith(frag);
        } else {
          wrapWords(child);
        }
      });
    };
    title.setAttribute('aria-label', title.textContent.trim());
    wrapWords(title);
    [...title.children].forEach((c) => c.setAttribute('aria-hidden', 'true'));

    const intro = gsap.timeline({ defaults: { ease: EASE } });
    intro
      .from(words, { yPercent: 110, duration: 1.2, stagger: 0.05 })
      .from('[data-scope]', { clipPath: 'circle(0% at 50% 50%)', duration: 1.6, ease: 'expo.inOut' }, 0.1)
      .from('[data-scope] .scope__lens', { scale: 1.25, duration: 2, ease: EASE }, 0.3)
      .from('[data-rise]', { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.5);
  }

  // Section reveals: once, short travel, quick stagger.
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => gsap.from(batch, { y: 28, opacity: 0, duration: 1, ease: EASE, stagger: 0.07, overwrite: true }),
  });

  // The thread: stitches sew themselves from Consult to Recovery as you scroll.
  const thread = document.querySelector('[data-thread]');
  const line = thread?.querySelector('.thread__line');
  if (line && getComputedStyle(line).display !== 'none') {
    const knots = thread.querySelectorAll('.knot span');
    const tl = gsap.timeline({
      scrollTrigger: { trigger: thread.querySelector('.thread__track'), start: 'top 75%', end: 'bottom 55%', scrub: 0.6 },
    });
    tl.fromTo(line, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ease: 'none', duration: 1 });
    knots.forEach((k, i) => {
      tl.fromTo(k, { scale: 0 }, { scale: 1, ease: 'back.out(2)', duration: 0.12 }, i * 0.45);
    });
  } else if (thread) {
    // Phones: the vertical thread draws down instead.
    thread.querySelectorAll('.thread__step').forEach((step) => {
      gsap.from(step.querySelector('.knot span'), {
        scale: 0, ease: 'back.out(2)', duration: 0.6,
        scrollTrigger: { trigger: step, start: 'top 75%', once: true },
      });
    });
  }

  // Counters in the record.
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const comma = el.dataset.format === 'comma';
    const state = { v: 0 };
    gsap.to(state, {
      v: end, duration: 1.8, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      onUpdate: () => { const n = Math.round(state.v); el.textContent = comma ? n.toLocaleString('en-IN') : n; },
    });
  });
}

// Fonts change line lengths; re-measure triggers once they land.
document.fonts?.ready.then(() => ScrollTrigger.refresh());
