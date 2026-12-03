import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { CONFIG } from '../config';
import { meIcon, pinIcon } from '../lib/pinIcon';

function Controller({ fly, fitBounds, dev, picking, onTap, onPick, onBlank, onMoveEnd }) {
  const map = useMap();
  useMapEvents({
    click: (e) => {
      const p = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (picking) onPick(p);
      else if (dev) onTap(p);
      else onBlank();
    },
    moveend: () => {
      const c = map.getCenter();
      onMoveEnd?.({ lat: c.lat, lng: c.lng });
    },
  });
  useEffect(() => {
    if (!fly) return;
    const z = fly.zoom ?? Math.max(map.getZoom(), 16);
    let c = L.latLng(fly.lat, fly.lng);
    if (fly.offset) { // park the pin in the upper part of the screen, above the bottom sheet
      const p = map.project(c, z);
      p.y += map.getSize().y * 0.2;
      c = map.unproject(p, z);
    }
    map.flyTo(c, z, { duration: 0.8 });
  }, [fly]); // eslint-disable-line
  useEffect(() => {
    if (!fitBounds?.points?.length) return;
    map.fitBounds(L.latLngBounds(fitBounds.points), {
      paddingTopLeft: [40, 120],
      paddingBottomRight: [40, 220],
      maxZoom: 18,
      animate: true,
    });
  }, [fitBounds]); // eslint-disable-line
  return null;
}

export default function MapView({ pins, selId, pos, dev, picking, fly, fitBounds, route, onSelect, onTap, onPick, onBlank, onMoveEnd }) {
  return (
    <MapContainer center={CONFIG.defaultCenter} zoom={16} zoomControl={false} className={`h-full w-full ${dev || picking ? 'devmode' : ''}`}>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      <Controller fly={fly} fitBounds={fitBounds} dev={dev} picking={picking} onTap={onTap} onPick={onPick} onBlank={onBlank} onMoveEnd={onMoveEnd} />
      {route?.coords?.length > 1 && (
        <>
          <Polyline positions={route.coords} pathOptions={{ color: '#0f172a', weight: 8, opacity: 0.3, dashArray: route.isFallback ? '8 8' : undefined }} />
          <Polyline positions={route.coords} pathOptions={{ color: CONFIG.theme.accent, weight: 5, opacity: 0.95, dashArray: route.isFallback ? '8 8' : undefined }} />
        </>
      )}
      {pins.map((p) => (
        <Marker key={p.id} position={[p.lat, p.lng]} icon={pinIcon(p, p.id === selId)} eventHandlers={{ click: () => onSelect(p) }} />
      ))}
      {pos && <Marker position={[pos.lat, pos.lng]} icon={meIcon} interactive={false} zIndexOffset={1000} />}
    </MapContainer>
  );
}
