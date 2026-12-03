export const meters = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
};
export const fmtDist = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);
export const eta = (m) => `${Math.max(1, Math.round(m / 80))} min walk`;

// Custom (verified) pins win: drop any OSM/pit-stop pin that shares an osmId or sits within 15 m of one.
export const mergePins = (custom, osm) => [
  ...custom,
  ...osm.filter((o) => !custom.some((c) => (c.osmId && c.osmId === o.osmId) || meters(c, o) < 15)),
];
