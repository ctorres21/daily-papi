// Builds edition.json for The Daily Papi from public news and podcast feeds.
// Runs every morning on GitHub Actions. No dependencies: Node 20+ only.
import { readFile, writeFile } from 'node:fs/promises';

// ---------- what goes in the paper ----------
// Each section pulls from its feeds in order and keeps the newest stories.
// "gnews:" feeds are Google News searches, used as a backup.
const SECTIONS = [
  { id: 'markets', name: 'Markets & Money', feeds: [
    'https://feeds.content.dowjones.io/public/rss/mw_topstories',
    'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114',
    'https://feeds.npr.org/1017/rss.xml',
    'gnews:stock market Federal Reserve'
  ]},
  { id: 'ai', name: 'AI & Tech', feeds: [
    'https://arstechnica.com/ai/feed/',
    'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    'https://www.technologyreview.com/feed/',
    'https://www.quantamagazine.org/feed/',
    'gnews:artificial intelligence'
  ]},
  { id: 'argentina', name: 'Argentina', feeds: [
    'https://buenosairesherald.com/feed',
    'https://www.batimes.com.ar/feed',
    'https://en.mercopress.com/rss/argentina',
    'gnews:Argentina economy'
  ]},
  { id: 'games', name: 'Video Games', feeds: [
    'https://www.timeextension.com/feeds/latest',
    'https://www.nintendolife.com/feeds/latest',
    'gnews:Nintendo Zelda'
  ]},
  { id: 'tennis', name: 'Tennis', feeds: [
    'https://www.espn.com/espn/rss/tennis/news',
    'gnews:ATP tennis',
    'gnews:tenis argentino ATP'
  ]}
];
const PODCASTS = [
  { show: 'Planet Money', by: 'NPR', why: 'Economics told as stories, in about 25 minutes.', feed: 'https://feeds.npr.org/510289/podcast.xml' },
  { show: 'The Indicator', by: 'NPR', why: 'A 10-minute daily shot of economics news.', feed: 'https://feeds.npr.org/510325/podcast.xml' },
  { show: 'Hard Fork', by: 'The New York Times', why: 'A weekly rundown of the biggest AI and tech news.', feed: 'https://feeds.simplecast.com/l2i9YnTd' },
  { show: 'Freakonomics Radio', by: 'Freakonomics', why: 'The hidden side of everything, from an economist\'s angle.', feed: 'https://feeds.simplecast.com/Y8lFbOT4' },
  { show: 'Retronauts', by: 'Retronauts', why: 'Long, loving conversations about classic games.', feed: 'https://retronauts.libsyn.com/rss' }
];
const PER_SECTION = 3, MAX_AGE_DAYS = 4, START = '2026-12-17';

// ---------- helpers ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const strip = s => decode(decode(s || '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (block, name) => { const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i')); return m ? m[1] : ''; };
const clip = (s, n = 230) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)).replace(/[,;:.\s]+$/, '') + '…';
const httpsOnly = u => (u = (u || '').trim()).startsWith('https://') ? u : u.startsWith('http://') ? 'https://' + u.slice(7) : '';

export function parseFeed(xml, fallbackSource = '') {
  const feedTitle = strip(tag(xml.split(/<item|<entry/i)[0], 'title')) || fallbackSource;
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocks.map(b => {
    let link = strip(tag(b, 'link'));
    if (!link) { const m = b.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)/i) || b.match(/<link[^>]*href=["']([^"']+)/i); link = m ? decode(m[1]) : ''; }
    const date = new Date(strip(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date')));
    const source = strip(tag(b, 'source')) || feedTitle;
    let title = strip(tag(b, 'title'));
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
    const desc = strip(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content'));
    return { t: title, s: desc, u: httpsOnly(link), src: source, date: isNaN(date) ? null : date };
  }).filter(i => i.t && i.u);
}

async function get(url) {
  if (url.startsWith('gnews:')) url = 'https://news.google.com/rss/search?q=' + encodeURIComponent(url.slice(6) + ' when:3d') + '&hl=en-US&gl=US&ceid=US:en';
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0 (DailyPapi; +https://github.com)', accept: 'application/rss+xml, application/xml, text/xml, */*' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const items = parseFeed(await r.text());
    const isGoogle = url.includes('news.google.com');
    return items.map(i => ({ ...i, s: isGoogle ? '' : clip(i.s) }));
  } catch (e) { console.warn('skip', url, e.message); return []; }
  finally { clearTimeout(timer); }
}

const norm = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').slice(0, 7).join(' ');
const baDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dayIndex = d => Math.round((Date.parse(d) - Date.parse(START)) / 864e5);

export async function build(fetcher = get) {
  const today = baDate(), cutoff = Date.now() - MAX_AGE_DAYS * 864e5;
  let previous = null; try { previous = JSON.parse(await readFile('edition.json', 'utf8')); } catch {}
  const extras = JSON.parse(await readFile('data/extras.json', 'utf8'));
  const prevTitles = new Set((previous?.sections || []).flatMap(s => s.items.map(i => norm(i.t))).concat(previous?.lead ? [norm(previous.lead.t)] : []));
  const seen = new Set();

  const sections = [];
  for (const sec of SECTIONS) {
    const lists = await Promise.all(sec.feeds.map(f => fetcher(f)));
    // take newest-first from each feed in turn so one source doesn't dominate
    const pools = lists.map(l => l.filter(i => !i.date || i.date.getTime() >= cutoff).sort((a, b) => (b.date || 0) - (a.date || 0)));
    const picked = [], fresh = i => !seen.has(norm(i.t)) && !prevTitles.has(norm(i.t));
    for (let round = 0; picked.length < PER_SECTION && round < 10; round++)
      for (const p of pools) { const i = p.find(fresh); if (i && picked.length < PER_SECTION) { picked.push(i); seen.add(norm(i.t)); } }
    // if everything was already used yesterday, allow repeats rather than an empty section
    for (const p of pools) for (const i of p) if (picked.length < PER_SECTION && !seen.has(norm(i.t))) { picked.push(i); seen.add(norm(i.t)); }
    if (picked.length) sections.push({ id: sec.id, name: sec.name, items: picked.map(({ t, s, u, src }) => ({ t, s, u, src })) });
  }
  if (!sections.length) { console.error('No feeds worked today; keeping the previous edition.'); return previous; }

  // lead: the first markets story that has a summary, otherwise the first story with one
  const all = sections.flatMap(s => s.items.map(i => ({ ...i, kicker: s.name, sec: s })));
  const lead = all.find(i => i.sec.id === 'markets' && i.s) || all.find(i => i.s) || all[0];
  lead.sec.items = lead.sec.items.filter(i => i.u !== lead.u);

  const podcasts = [];
  for (const p of PODCASTS) {
    const [ep] = (await fetcher(p.feed)).sort((a, b) => (b.date || 0) - (a.date || 0));
    if (ep) podcasts.push({ show: p.show, by: p.by, ep: ep.t, why: p.why, u: ep.u });
    if (podcasts.length === 4) break;
  }

  const n = dayIndex(today);
  const pick = (arr, salt = 0) => arr[((n + salt) % arr.length + arr.length) % arr.length];
  return {
    date: today,
    issue: Math.max(1, n + 1),
    lead: { kicker: lead.kicker, t: lead.t, s: lead.s, u: lead.u, src: lead.src },
    sections: sections.filter(s => s.items.length),
    podcasts: podcasts.length ? podcasts : extras.podcast_fallback,
    trivia: pick(extras.trivia),
    fact: pick(extras.facts, 5)
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const edition = await build();
  if (edition) { await writeFile('edition.json', JSON.stringify(edition, null, 2) + '\n'); console.log(`Edition ${edition.date}: ${edition.lead.t}`); }
}
