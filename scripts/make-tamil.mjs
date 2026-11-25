// Builds ta/index.html from index.html using i18n/ta.json.
// Run after any English copy change: `npm run tamil`. Untranslated visible text is listed at the end.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SITE = 'https://dr-akshaya-poorani.vercel.app';
const { text: dict, whatsapp = {} } = JSON.parse(readFileSync('i18n/ta.json', 'utf8'));
let html = readFileSync('index.html', 'utf8');

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const encode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const collapse = (s) => s.replace(/\s+/g, ' ').trim();

function swap(from, to) {
  if (!html.includes(from)) throw new Error(`Expected to find: ${from.slice(0, 80)}`);
  html = html.replace(from, to);
}

// ---- Page-level changes
swap('<html lang="en" class="no-js">', '<html lang="ta" class="no-js">');
swap(`<link rel="canonical" href="${SITE}/">`, `<link rel="canonical" href="${SITE}/ta/">`);
swap(`<meta property="og:url" content="${SITE}/">`, `<meta property="og:url" content="${SITE}/ta/">\n  <meta property="og:locale" content="ta_IN">`);
swap(
  '<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk',
  '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;500;600&family=Noto+Serif+Tamil:wght@400;500&display=swap" rel="stylesheet">\n  <link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk',
);
swap(
  '<a class="pill pill--ghost lang-toggle" href="/ta/" hreflang="ta" lang="ta" data-lang-switch>தமிழ்</a>',
  '<a class="pill pill--ghost lang-toggle" href="/" hreflang="en" lang="en" data-lang-switch>English</a>',
);

// Paper details stay in English: mark them so screen readers switch pronunciation.
for (const cls of ['pub__title', 'pub__authors', 'pub__journal']) {
  html = html.replaceAll(`class="${cls}"`, `class="${cls}" lang="en"`);
}

// ---- Text nodes and translatable attributes
const ATTRS = ['alt', 'aria-label', 'title', 'content', 'data-label-open', 'data-label-close'];
const missing = new Set();
let inScript = false;
let hiddenDepth = 0; // text inside the hidden journal section is not reported

html = html.split(/(<[^>]+>)/).map((tok) => {
  if (tok.startsWith('<')) {
    if (/^<(script|style)\b/i.test(tok)) inScript = true;
    if (/^<\/(script|style)>/i.test(tok)) inScript = false;
    if (/^<section\b[^>]*\bhidden\b/.test(tok)) hiddenDepth = 1;
    else if (hiddenDepth && /^<section\b/.test(tok)) hiddenDepth++;
    else if (hiddenDepth && /^<\/section>/.test(tok)) hiddenDepth--;

    let tag = tok.replace(new RegExp(`\\s(${ATTRS.join('|')})="([^"]*)"`, 'g'), (m, name, value) => {
      const key = collapse(decode(value));
      return dict[key] ? ` ${name}="${encode(dict[key])}"` : m;
    });
    // Pre-filled WhatsApp messages
    tag = tag.replace(/(https:\/\/wa\.me\/\d+\?text=)([^"]+)/, (m, base, q) => {
      const msg = decodeURIComponent(q);
      let out = whatsapp[msg];
      const at = msg.match(/^Hello, I would like to book a consultation with Dr\. Akshaya at (.+)\.$/);
      if (!out && at) out = whatsapp['Hello, I would like to book a consultation with Dr. Akshaya at {hospital}.'].replace('{hospital}', at[1]);
      return out ? base + encodeURIComponent(out) : m;
    });
    return tag;
  }
  if (inScript) return tok;
  const key = collapse(decode(tok));
  if (!key) return tok;
  if (dict[key]) {
    const lead = tok.match(/^\s*/)[0];
    const trail = tok.match(/\s*$/)[0];
    return lead + encode(dict[key]) + trail;
  }
  if (!hiddenDepth && /[A-Za-z]{3}/.test(key)) missing.add(key);
  return tok;
}).join('');

mkdirSync('ta', { recursive: true });
writeFileSync('ta/index.html', html);
console.log('Wrote ta/index.html');
if (missing.size) {
  console.log(`Left in English (${missing.size}): research titles, authors, journals, hospital names are expected here.`);
  [...missing].forEach((m) => console.log('  -', m.slice(0, 110)));
}
