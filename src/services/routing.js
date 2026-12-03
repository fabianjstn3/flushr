import { meters } from '../lib/utils';

const ROUTERS = [
  'https://routing.openstreetmap.de/routed-foot/route/v1/foot',
  'https://router.project-osrm.org/route/v1/foot',
];

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

function formatStep(step) {
  const { type = '', modifier = '', exit } = step.maneuver || {};
  const street = step.name ? step.name.trim() : '';
  const mod = modifier.replace(/-/g, ' ');

  if (type === 'arrive') return street ? `Arrive at destination (${street})` : 'Arrive at destination';
  if (type === 'depart') return `Head ${mod || 'forward'}${street ? ` on ${street}` : ''}`;
  if (type === 'roundabout' || type === 'rotary') {
    return `Enter roundabout${exit ? `, take exit ${exit}` : ''}${street ? ` onto ${street}` : ''}`;
  }
  if (type === 'turn' || type === 'end of road') {
    if (mod === 'uturn') return `Make a U-turn${street ? ` onto ${street}` : ''}`;
    return `${mod ? `Turn ${mod}` : 'Turn'}${street ? ` onto ${street}` : ''}`;
  }
  if (type === 'new name' || type === 'continue') {
    return `Continue${mod && mod !== 'straight' ? ` ${mod}` : ''}${street ? ` onto ${street}` : ''}`;
  }
  if (type === 'fork') return `Keep ${mod || 'straight'}${street ? ` onto ${street}` : ''}`;
  if (type === 'merge') return `Merge ${mod || ''}${street ? ` onto ${street}` : ''}`;
  return `${cap(type.replace(/_/g, ' '))}${mod ? ` ${mod}` : ''}${street ? ` on ${street}` : ''}`.trim() || 'Continue';
}

async function fetchRouter(baseUrl, from, to, signal) {
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const url = `${baseUrl}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route?.geometry?.coordinates?.length) throw new Error('No route');
    const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const steps = (route.legs?.[0]?.steps || []).map((s) => ({
      text: formatStep(s),
      distance: Math.round(s.distance || 0),
      duration: Math.round(s.duration || 0),
      type: s.maneuver?.type || 'continue',
      modifier: s.maneuver?.modifier || '',
      location: s.maneuver?.location ? { lat: s.maneuver.location[1], lng: s.maneuver.location[0] } : null,
    }));
    return {
      coords,
      distance: route.distance,
      duration: route.duration,
      steps,
      isFallback: false,
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function getWalkingRoute(from, to, signal) {
  for (const base of ROUTERS) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      return await fetchRouter(base, from, to, signal);
    } catch (e) {
      if (e.name === 'AbortError' && signal?.aborted) throw e;
    }
  }
  const distance = meters(from, to);
  const duration = distance / 1.33;
  return {
    coords: [[from.lat, from.lng], [to.lat, to.lng]],
    distance,
    duration,
    steps: [
      {
        text: `Walk toward ${to.name || 'destination'}`,
        distance: Math.round(distance),
        duration: Math.round(duration),
        type: 'depart',
        modifier: '',
        location: { lat: to.lat, lng: to.lng },
      },
    ],
    isFallback: true,
  };
}

// Approximate shortest distance in meters from `pos` to any segment of `coords` ([lat, lng][])
export function minDistToRoute(pos, coords) {
  if (!coords?.length) return Infinity;
  let best = Infinity;
  for (let i = 0; i < coords.length; i++) {
    const a = { lat: coords[i][0], lng: coords[i][1] };
    best = Math.min(best, meters(pos, a));
    if (i + 1 < coords.length) {
      const b = { lat: coords[i + 1][0], lng: coords[i + 1][1] };
      const mid = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
      best = Math.min(best, meters(pos, mid));
    }
  }
  return best;
}
