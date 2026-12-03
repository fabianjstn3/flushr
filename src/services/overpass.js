import { CONFIG } from '../config';

const QUERIES = {
  cr: ['"amenity"="toilets"', '"toilets"="yes"'],
  pit: ['"amenity"="fuel"', '"shop"="mall"'],
};

// Scan results are cached per grid cell, in memory and in localStorage (7 days),
// so a cell that loaded once keeps working when the public servers are overloaded.
const LS = 'crfinder.scan.v1', TTL = 7 * 864e5;
const cache = new Map(); // `${kind}:${cell}` -> { t, pins }
try {
  for (const [k, v] of JSON.parse(localStorage.getItem(LS) || '[]')) if (Date.now() - v.t < TTL) cache.set(k, v);
} catch { /* ignore a corrupt cache */ }
const persist = () => {
  try { localStorage.setItem(LS, JSON.stringify([...cache].slice(-40))); } catch { /* storage full */ }
};

const cell = (lat, lng) => [Math.floor(lat / CONFIG.gridDeg), Math.floor(lng / CONFIG.gridDeg)];
export const cellKey = (p) => cell(p.lat, p.lng).join(':');

// A bounding box is the cheapest filter Overpass offers, so it answers fastest on busy servers.
function buildQuery(lat, lng, kind) {
  const dLat = CONFIG.radiusM / 111320, dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const bbox = [lat - dLat, lng - dLng, lat + dLat, lng + dLng].map((n) => n.toFixed(5)).join(',');
  const body = QUERIES[kind].flatMap((f) => ['node', 'way'].map((t) => `${t}[${f}];`)).join('');
  return `[out:json][timeout:30][bbox:${bbox}];(${body});out center;`;
}

const host = (u) => new URL(u).hostname.replace(/^overpass\./, '');
const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
  });

async function post(url, query, signal) {
  const r = await fetch(url, {
    method: 'POST',
    body: 'data=' + encodeURIComponent(query),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal,
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  if (!Array.isArray(j.elements)) throw new Error('unexpected reply');
  return j.elements;
}

// Hedged request: ask the first server; if it is slow or fails, bring in the next one 3 s later.
// The first good answer wins and cancels the rest. Busy servers can take 15-25 s, so allow 45 s.
async function run(query) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 45000);
  try {
    return await Promise.any(
      CONFIG.overpassEndpoints.map(async (url, i) => {
        await sleep(i * 3000, ctl.signal);
        return post(url, query, ctl.signal);
      })
    );
  } catch (e) {
    const why = (e.errors || [e])
      .map((x, i) => `${host(CONFIG.overpassEndpoints[i])}: ${x.name === 'AbortError' ? 'no answer' : x.message}`)
      .join(', ');
    console.warn('Overpass failed:', why);
    throw new Error(`Map data servers are busy (${why}).`);
  } finally {
    clearTimeout(timer);
    ctl.abort();
  }
}

const yn = (v) => (v === 'yes' ? 'yes' : v === 'no' ? 'no' : 'unknown');

export function parseElement(el) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
  if (lat == null || lng == null) return null;
  const isCR = t.amenity === 'toilets' || t.toilets === 'yes';
  const wash = t['toilets:wash'] || '';

  let bidetStatus = 'unknown', bidetType = 'unknown';
  if (wash === 'bidet_spray' || wash === 'washlet' || wash === 'bidet') { bidetStatus = 'yes'; if (wash === 'washlet') bidetType = 'seat'; }
  else if (wash === 'water_dipper') { bidetStatus = 'yes'; bidetType = 'tabo'; }
  else if (wash === 'no') { bidetStatus = 'no'; bidetType = 'none'; }

  let accessType = 'unknown';
  if (t.fee === 'yes') accessType = 'paid';
  else if (t.access === 'customers') accessType = 'customers';
  else if (t.fee === 'no' || t.access === 'yes' || t.access === 'public') accessType = 'free';

  return {
    id: `osm-${el.type}-${el.id}`,
    osmId: `${el.type}/${el.id}`,
    name: t.name || t.brand || t.operator || (isCR ? 'Public toilet' : t.amenity === 'fuel' ? 'Gas station' : 'Mall'),
    lat, lng,
    floorNotes: [t.level && `Level ${t.level}`, t.description].filter(Boolean).join(', '),
    bidetStatus, bidetType,
    hasTissue: yn(t['toilets:paper_supplied']),
    hasSoap: 'unknown',
    cleanliness: null,
    accessType,
    accessNote: t.charge || '',
    openingHours: t.opening_hours || null,
    extras: t.wheelchair === 'yes' ? ['PWD-accessible'] : [],
    personalNote: '',
    verifiedAt: null,
    source: isCR ? 'osm' : 'pitstop',
  };
}

// Queries around the centre of the user's grid cell so every point in the cell is covered.
export async function scanArea(pos, kind = 'cr') {
  const key = `${kind}:${cellKey(pos)}`;
  if (cache.has(key)) return cache.get(key).pins;
  const [i, j] = cell(pos.lat, pos.lng), g = CONFIG.gridDeg;
  const pins = (await run(buildQuery((i + 0.5) * g, (j + 0.5) * g, kind))).map(parseElement).filter(Boolean);
  cache.set(key, { t: Date.now(), pins }); // failures throw before this line, so they are retried, never cached
  persist();
  return pins;
}
