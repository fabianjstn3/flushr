// All persistence lives here. Uses Supabase when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
// are set, with localStorage as an offline cache and fallback when unconfigured.
import { supabase } from '../lib/supabase';

const KEY = 'crfinder.pins.v1';
const uid = () => 'cr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const blankPin = (o = {}) => ({
  id: '', osmId: null, name: '', lat: 0, lng: 0, floorNotes: '',
  bidetStatus: 'unknown', bidetType: 'unknown', hasTissue: 'unknown', hasSoap: 'unknown',
  cleanliness: null, accessType: 'unknown', accessNote: '', openingHours: null,
  extras: [], personalNote: '', verifiedAt: null, source: 'custom', ...o,
});

const now = () => new Date().toISOString();
// Coordinates are approximate. Replace with your own spots.
const seed = () => [
  blankPin({ id: 'seed-1', name: 'SM North - The Block 3F', lat: 14.656, lng: 121.0293,
    floorNotes: '3rd Floor behind the escalator, near Cinema 2', bidetStatus: 'yes', bidetType: 'strong',
    hasTissue: 'yes', hasSoap: 'yes', cleanliness: 4, accessType: 'free',
    extras: ['Air-conditioned', 'Good lighting', 'Working lock'], personalNote: 'Cleanest one in the mall.', verifiedAt: now() }),
  blankPin({ id: 'seed-2', name: 'Shell SLEX Mamplasan', lat: 14.303, lng: 121.058,
    floorNotes: 'Right side of the convenience store', bidetStatus: 'yes', bidetType: 'weak',
    hasTissue: 'no', hasSoap: 'yes', cleanliness: 3, accessType: 'customers', accessNote: 'Ask the cashier for the key',
    extras: ['Feminine bin'], verifiedAt: now() }),
  blankPin({ id: 'seed-3', name: 'Greenbelt 5 - Level 2', lat: 14.5524, lng: 121.0215,
    floorNotes: 'Past the food hall, follow the signs', bidetStatus: 'no', bidetType: 'none',
    hasTissue: 'yes', hasSoap: 'yes', cleanliness: 5, accessType: 'free',
    extras: ['Air-conditioned', 'Full-length mirror', 'PWD-accessible', 'Good lighting'], verifiedAt: now() }),
];

const COL_MAP = {
  osmId: 'osm_id', name: 'name', lat: 'lat', lng: 'lng', floorNotes: 'floor_notes',
  bidetStatus: 'bidet_status', bidetType: 'bidet_type', hasTissue: 'has_tissue', hasSoap: 'has_soap',
  cleanliness: 'cleanliness', accessType: 'access_type', accessNote: 'access_note',
  openingHours: 'opening_hours', extras: 'extras', personalNote: 'personal_note',
  verifiedAt: 'verified_at', source: 'source',
};

const toRow = (pin) => {
  const row = {};
  for (const [jsKey, col] of Object.entries(COL_MAP)) {
    if (pin[jsKey] !== undefined) row[col] = pin[jsKey];
  }
  return row;
};

const fromRow = (row) => {
  const pin = { id: row.id };
  for (const [jsKey, col] of Object.entries(COL_MAP)) {
    if (row[col] !== undefined) pin[jsKey] = row[col];
  }
  return blankPin(pin);
};

const write = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* storage full or blocked */ } };
const read = () => {
  try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch { /* corrupt, reseed */ }
  const s = seed(); write(s); return s;
};

export const getPins = async () => {
  if (!supabase) return read();
  const { data, error } = await supabase.from('pins').select('*').order('verified_at', { ascending: false });
  if (error) { console.warn('Supabase getPins failed, using cache:', error.message); return read(); }
  const pins = data.map(fromRow);
  write(pins);
  return pins;
};

export const savePin = async (p) => {
  const pin = blankPin({ ...p, id: p.id || uid(), source: 'custom', verifiedAt: p.verifiedAt || now() });
  if (!supabase) { write([...read(), pin]); return pin; }
  const { data, error } = await supabase.from('pins').insert({ id: pin.id, ...toRow(pin) }).select().single();
  if (error) throw new Error(error.message);
  const saved = fromRow(data);
  write([...read().filter((x) => x.id !== saved.id), saved]);
  return saved;
};

export const updatePin = async (id, patch) => {
  const verifiedAt = now();
  if (!supabase) {
    let out = null;
    write(read().map((p) => (p.id === id ? (out = { ...p, ...patch, id, verifiedAt }) : p)));
    return out;
  }
  const { data, error } = await supabase.from('pins').update(toRow({ ...patch, verifiedAt })).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  const updated = fromRow(data);
  write(read().map((p) => (p.id === id ? updated : p)));
  return updated;
};

export const deletePin = async (id) => {
  if (supabase) {
    const { error } = await supabase.from('pins').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
  write(read().filter((p) => p.id !== id));
};

export const exportPins = async () => JSON.stringify(await getPins(), null, 2);

export const importPins = async (raw) => {
  const incoming = JSON.parse(raw);
  if (!Array.isArray(incoming)) throw new Error('Invalid backup format');
  const existing = await getPins();
  const seen = new Set(existing.map((p) => p.id));
  const added = [];
  for (const item of incoming) {
    if (!item || typeof item.lat !== 'number' || typeof item.lng !== 'number') continue;
    const pin = blankPin({ ...item, id: item.id || uid(), source: 'custom', verifiedAt: item.verifiedAt || now() });
    if (!seen.has(pin.id)) { seen.add(pin.id); added.push(pin); }
  }
  if (supabase && added.length > 0) {
    const rows = added.map((pin) => ({ id: pin.id, ...toRow(pin) }));
    const { error } = await supabase.from('pins').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  const next = [...existing, ...added];
  write(next);
  return { added: added.length, total: next.length };
};
