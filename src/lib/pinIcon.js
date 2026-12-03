import L from 'leaflet';
import { CONFIG } from '../config';

const svg = (p) =>
  `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const DROP = svg('<path d="M12 3c-3.5 4.3-6 7.3-6 10.5a6 6 0 0 0 12 0C18 10.3 15.5 7.3 12 3z"/>');
const txt = (t, c = '#fff') => `<b style="color:${c};font:800 15px/1 system-ui">${t}</b>`;
const cache = {};

export function pinIcon(p, selected) {
  const kind = p.source === 'pitstop' ? 'pit' : p.bidetStatus; // yes | unknown | no | pit
  const key = kind + selected;
  if (cache[key]) return cache[key];
  const c = CONFIG.pinColors[kind], pit = kind === 'pit';
  const badge = { yes: DROP, unknown: txt('?'), no: svg('<path d="M7 12h10"/>'), pit: txt('P', c) }[kind];
  const style = [
    'width:32px;height:32px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:grid;place-items:center',
    `background:${pit ? 'rgba(148,163,184,.22)' : c}`,
    `border:2.5px ${pit ? 'dashed' : 'solid'} ${pit ? c : '#fff'}`,
    `box-shadow:0 3px 10px rgba(0,0,0,.4)${selected ? `,0 0 0 5px ${c}66` : ''}`,
  ].join(';');
  return (cache[key] = L.divIcon({
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 38],
    html: `<div style="${style}"><div style="transform:rotate(45deg);display:grid">${badge}</div></div>`,
  }));
}

export const meIcon = L.divIcon({ className: '', html: '<span class="me"></span>', iconSize: [18, 18], iconAnchor: [9, 9] });
