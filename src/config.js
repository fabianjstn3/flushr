// Edit me: branding, colors and scanner settings. Rebuild/restart Vite after changing theme values.
export const CONFIG = {
  appName: 'Flushr',
  tagline: 'Find a clean comfort room, bidet included, wherever you travel',
  theme: { accent: '#f0709b', darkBg: '#15111f', lightBg: '#fbf5f7' },
  // Pin colors (spec): emerald = bidet, slate-blue = unknown, amber = no bidet, muted = pit stop
  pinColors: { yes: '#10b981', unknown: '#5b6fb5', no: '#f59e0b', pit: '#94a3b8' },
  defaultCenter: [14.5995, 120.9842], // used until GPS answers (or if it is denied)
  radiusM: 2000, // Overpass search radius
  gridDeg: 0.01, // scan cell size (~1.1 km); each cell is fetched once per session
  // Public Overpass servers are often overloaded. Tried in this order, staggered 3 s apart (see overpass.js).
  // You can add a keyed endpoint (e.g. a free-tier Overpass.ch or NextGIS URL) at the top.
  overpassEndpoints: [
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.openstreetmap.ru/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
  ],
};
