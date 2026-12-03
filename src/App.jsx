import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, List, Loader2, LocateFixed, LocateOff, MapPin, Moon, Navigation, Plus, Search, Star, Sun, Upload, X } from 'lucide-react';
import { CONFIG } from './config';
import MapView from './components/MapView';
import RestroomSheet from './components/RestroomSheet';
import PinForm from './components/PinForm';
import WalkNav from './components/WalkNav';
import { blankPin, deletePin, exportPins, getPins, importPins, savePin, updatePin } from './services/storageService';
import { cellKey, scanArea } from './services/overpass';
import { getWalkingRoute, minDistToRoute } from './services/routing';
import { eta, fmtDist, mergePins, meters } from './lib/utils';

const FILTERS = [
  ['all', 'All CRs', () => true],
  ['bidet', 'Bidet Only', (p) => p.bidetStatus === 'yes'],
  ['verified', 'Verified by Us', (p) => p.source === 'custom'],
  ['free', 'Free Access', (p) => p.accessType === 'free'],
  ['tissue', 'Has Tissue', (p) => p.hasTissue === 'yes'],
  ['pwd', 'PWD-Accessible', (p) => p.extras?.includes('PWD-accessible')],
  ['stars', '4★ & Up', (p) => (p.cleanliness || 0) >= 4],
];
const DEFAULT_POS = { lat: CONFIG.defaultCenter[0], lng: CONFIG.defaultCenter[1] };
const strip = ({ dist, ...p }) => p; // `dist` is derived, never persisted

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('crfinder.theme') !== 'light');
  const [pos, setPos] = useState(null);
  const [locOn, setLocOn] = useState(() => localStorage.getItem('crfinder.loc') !== 'off');
  const [dev, setDev] = useState(false);
  const [geoErr, setGeoErr] = useState(null);
  const [custom, setCustom] = useState([]);
  const [osm, setOsm] = useState({});
  const [pit, setPit] = useState(false);
  const [filter, setFilter] = useState('all');
  const [selId, setSelId] = useState(null);
  const [form, setForm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState(null);
  const [picking, setPicking] = useState(null);
  const [showList, setShowList] = useState(false);
  const [scanPos, setScanPos] = useState(null);
  const [mapCenter, setMapCenter] = useState(null);
  const [fly, setFly] = useState(null);
  const [fitBounds, setFitBounds] = useState(null);
  const [nav, setNav] = useState(null);
  const [scan, setScan] = useState({ busy: false, err: null });
  const [retry, setRetry] = useState(0);
  const [toast, setToast] = useState(null);
  const firstFix = useRef(true);
  const fileRef = useRef(null);
  const navCtl = useRef(null);
  const lastReroute = useRef(0);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(null), 3500); };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('crfinder.theme', dark ? 'dark' : 'light');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? CONFIG.theme.darkBg : CONFIG.theme.lightBg);
  }, [dark]);

  useEffect(() => {
    let alive = true;
    let minTimer;
    const hideLoader = () => {
      clearTimeout(maxTimer);
      const el = document.getElementById('app-loader');
      if (!el || el.dataset.hiding) return;
      el.dataset.hiding = '1';
      el.classList.add('is-hidden');
      setTimeout(() => el.remove(), 340);
    };
    const maxTimer = setTimeout(hideLoader, 1500);
    getPins()
      .then((pins) => { if (alive) setCustom(pins); })
      .finally(() => {
        if (!alive) return;
        const wait = Math.max(0, 450 - performance.now());
        minTimer = setTimeout(() => { if (alive) hideLoader(); }, wait);
      });
    return () => { alive = false; clearTimeout(maxTimer); clearTimeout(minTimer); };
  }, []);

  useEffect(() => {
    localStorage.setItem('crfinder.loc', locOn ? 'on' : 'off');
  }, [locOn]);

  // Live GPS (paused when location sharing is off or in Dev Mode so tapping the map can move you around)
  useEffect(() => {
    if (dev) return;
    if (!locOn) {
      setGeoErr(null);
      setPos(null);
      setScanPos((s) => s || DEFAULT_POS);
      firstFix.current = true;
      return;
    }
    if (!navigator.geolocation) { setGeoErr('GPS is not supported on this device'); setPos((p) => p || DEFAULT_POS); return; }
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const p = { lat: coords.latitude, lng: coords.longitude };
        setGeoErr(null); setPos(p);
        if (firstFix.current) { firstFix.current = false; setFly({ ...p, zoom: 16, k: Date.now() }); }
      },
      (e) => { setGeoErr(e.message || 'Location unavailable'); setPos((p) => p || DEFAULT_POS); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [dev, locOn]);

  // Update scan target when GPS enters a new grid cell
  const posCell = pos ? cellKey(pos) : null;
  useEffect(() => { if (pos) setScanPos(pos); }, [posCell]); // eslint-disable-line

  // Overpass scanner: debounced, one fetch per grid cell, failures surface a Retry banner
  const cell = scanPos ? cellKey(scanPos) : null;
  const tries = useRef(0);
  useEffect(() => {
    if (!cell) return;
    let dead = false, again;
    const here = scanPos;
    const t = setTimeout(async () => {
      setScan({ busy: true, err: null });
      try {
        for (const kind of pit ? ['cr', 'pit'] : ['cr']) {
          const pins = await scanArea(here, kind);
          setOsm((o) => { const n = { ...o }; pins.forEach((p) => (n[p.id] = p)); return n; });
        }
        tries.current = 0;
        if (!dead) setScan({ busy: false, err: null });
      } catch (e) {
        if (dead) return;
        const auto = tries.current < 3; // retry on its own after 8 s, 16 s, 24 s
        setScan({ busy: false, err: e.message, auto });
        if (auto) again = setTimeout(() => setRetry((n) => n + 1), 8000 * ++tries.current);
      }
    }, 800);
    return () => { dead = true; clearTimeout(t); clearTimeout(again); };
  }, [cell, pit, retry]); // eslint-disable-line

  const all = useMemo(() => {
    const o = Object.values(osm).filter((p) => pit || p.source !== 'pitstop');
    return mergePins(custom, o).map((p) => ({ ...p, dist: pos ? meters(pos, p) : null }));
  }, [custom, osm, pit, pos]);
  const test = FILTERS.find((f) => f[0] === filter)[2];
  const shown = useMemo(() => all.filter(test), [all, filter]); // eslint-disable-line
  const selPin = all.find((p) => p.id === selId);

  const select = (p) => { setSelId(p.id); setFly({ lat: p.lat, lng: p.lng, offset: true, k: Date.now() }); };

  const nearest = () => {
    if (!pos) return flash(locOn ? 'Waiting for your location...' : 'Turn on Location sharing to find the nearest CR.');
    const pool = shown.filter((p) => p.dist != null).sort((a, b) => a.dist - b.dist);
    const best = pool.find((p) => p.source !== 'pitstop') || pool[0]; // real CRs first, pit stops as fallback
    if (!best) return flash(scan.busy ? 'Still scanning this area...' : 'No matching CRs nearby. Try All CRs or Include Gas Stations & Malls.');
    select(best);
  };

  const dropPin = () => {
    const at = pos || mapCenter || DEFAULT_POS;
    setForm({ pin: blankPin({ lat: at.lat, lng: at.lng }), isNew: true });
  };

  const toggleLocation = () => {
    const next = !locOn;
    setLocOn(next);
    flash(next ? 'Location sharing turned on.' : 'Location sharing turned off.');
  };

  const save = async (d) => {
    const editing = !form.isNew && d.source === 'custom';
    const saved = editing ? await updatePin(d.id, d) : await savePin({ ...d, id: '' }); // OSM pins upgrade into new custom pins
    setCustom(await getPins());
    if (nav && (nav.pin.id === d.id || nav.pin.id === saved.id)) setNav((n) => (n ? { ...n, pin: saved } : n));
    setSelId(saved.id);
    setForm(null);
  };

  const remove = () => {
    setDeleteTarget(selPin);
    setDeleteErr(null);
  };

  const confirmRemove = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteErr(null);
    try {
      await deletePin(deleteTarget.id);
      setCustom(await getPins());
      if (nav?.pin.id === deleteTarget.id) stopWalk();
      setSelId(null);
      setDeleteTarget(null);
    } catch (e) {
      setDeleteErr(e?.message || 'Could not delete pin. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const stopWalk = () => {
    navCtl.current?.abort();
    setNav(null);
  };

  const startWalk = async (pin) => {
    if (!pos) return flash(locOn ? 'Waiting for your location...' : 'Turn on Location sharing to start walking directions.');
    if (nav?.pin.id === pin.id && nav.route) {
      setSelId(null);
      setFitBounds({ points: [[pos.lat, pos.lng], ...nav.route.coords], k: Date.now() });
      return;
    }
    navCtl.current?.abort();
    const ctl = new AbortController();
    navCtl.current = ctl;
    setSelId(null);
    setShowList(false);
    setNav({ pin, route: null, loading: true, stepIdx: 0, rerouting: false });
    try {
      const route = await getWalkingRoute(pos, pin, ctl.signal);
      if (ctl.signal.aborted) return;
      setNav({ pin, route, loading: false, stepIdx: 0, rerouting: false });
      setFitBounds({ points: route.coords, k: Date.now() });
    } catch (e) {
      if (e.name !== 'AbortError') { setNav(null); flash('Could not start navigation.'); }
    }
  };

  // Live step advancement and off-route rerouting as `pos` updates
  useEffect(() => {
    if (!pos || !nav?.route || nav.loading) return;
    const steps = nav.route.steps || [];
    let nextIdx = nav.stepIdx;
    for (let i = nav.stepIdx + 1; i < steps.length; i++) {
      if (steps[i].location && meters(pos, steps[i].location) < 22) nextIdx = i;
    }
    if (nextIdx !== nav.stepIdx) {
      setNav((n) => (n ? { ...n, stepIdx: nextIdx } : n));
    }
    if (!nav.route.isFallback && !nav.rerouting && minDistToRoute(pos, nav.route.coords) > 45 && Date.now() - lastReroute.current > 12000) {
      lastReroute.current = Date.now();
      navCtl.current?.abort();
      const ctl = new AbortController();
      navCtl.current = ctl;
      const targetPin = nav.pin;
      setNav((n) => (n ? { ...n, rerouting: true } : n));
      getWalkingRoute(pos, targetPin, ctl.signal)
        .then((route) => {
          if (!ctl.signal.aborted) setNav((n) => (n && n.pin.id === targetPin.id ? { ...n, route, stepIdx: 0, rerouting: false } : n));
        })
        .catch(() => {
          if (!ctl.signal.aborted) setNav((n) => (n ? { ...n, rerouting: false } : n));
        });
    }
  }, [pos]); // eslint-disable-line

  const sharePin = async () => {
    if (!selPin) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${selPin.lat},${selPin.lng}`;
    const text = `${selPin.name}${selPin.floorNotes ? ` — ${selPin.floorNotes}` : ''}`;
    try {
      if (navigator.share) await navigator.share({ title: selPin.name, text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); flash('Location link copied!'); }
    } catch { /* user cancelled share */ }
  };

  const doExport = async () => {
    const blob = new Blob([await exportPins()], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'flushr-pins.json' });
    a.click();
    URL.revokeObjectURL(a.href);
    flash('Exported saved pins.');
  };

  const doImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = await importPins(await file.text());
      setCustom(await getPins());
      flash(`Imported ${res.added} new pin${res.added === 1 ? '' : 's'} (${res.total} total).`);
    } catch {
      flash('Could not import file. Make sure it is a valid Flushr JSON backup.');
    }
  };

  const canSearchHere = !nav && mapCenter && scanPos && cellKey(mapCenter) !== cellKey(scanPos) && !scan.busy && !picking;
  const sortedShown = useMemo(() => [...shown].sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity)), [shown]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0 isolate">
        <MapView
          pins={shown} selId={nav ? nav.pin.id : selId} pos={pos} dev={dev} picking={!!picking} fly={fly} fitBounds={fitBounds} route={nav?.route}
          onSelect={(p) => { setShowList(false); select(p); }}
          onTap={setPos}
          onPick={(p) => { setForm({ pin: { ...picking.pin, lat: p.lat, lng: p.lng }, isNew: picking.isNew }); setPicking(null); }}
          onBlank={() => { setSelId(null); }}
          onMoveEnd={setMapCenter}
        />
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 space-y-2 p-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h1 className="glass pointer-events-auto rounded-full px-3.5 py-2 text-sm font-extrabold tracking-tight">{CONFIG.appName}</h1>
            {scan.busy && <Loader2 size={18} className="animate-spin text-accent" />}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {import.meta.env.DEV && (
              <button onClick={() => setDev((d) => !d)} aria-pressed={dev} className={`chip pointer-events-auto text-xs ${dev ? 'chip-on' : ''}`}>Dev Mode: Tap Map to Move</button>
            )}
            <button onClick={doExport} aria-label="Export pins (JSON)" className="chip pointer-events-auto inline-flex items-center gap-1.5 !px-3 !py-2 text-xs font-semibold">
              <Download size={14} />Export
            </button>
            <button onClick={() => fileRef.current?.click()} aria-label="Import pins (JSON)" className="chip pointer-events-auto inline-flex items-center gap-1.5 !px-3 !py-2 text-xs font-semibold">
              <Upload size={14} />Import
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" onChange={doImport} className="hidden" />
            <button
              onClick={toggleLocation}
              aria-pressed={locOn}
              aria-label={locOn ? 'Turn off location sharing' : 'Turn on location sharing'}
              className={`chip pointer-events-auto inline-flex items-center gap-1.5 !px-3 !py-2 text-xs font-semibold ${locOn ? 'chip-on' : ''}`}
            >
              {locOn ? <LocateFixed size={14} /> : <LocateOff size={14} />}
              {locOn ? 'Location On' : 'Location Off'}
            </button>
            <button onClick={() => setDark((d) => !d)} aria-label="Toggle light and dark mode" className="chip pointer-events-auto !px-2.5 !py-2">
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>

        {!nav && (
          <>
            <div className="no-scrollbar pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3">
              {FILTERS.map(([id, label]) => (
                <button key={id} onClick={() => setFilter(id)} className={`chip ${filter === id ? 'chip-on' : ''}`}>{label}</button>
              ))}
            </div>

            <div className="flex">
              <button onClick={() => setPit((v) => !v)} aria-pressed={pit} className={`chip pointer-events-auto !py-1 text-xs ${pit ? 'chip-on' : 'opacity-80'}`}>
                {pit ? 'On: ' : ''}Include Gas Stations & Malls
              </button>
            </div>
          </>
        )}

        {scan.err && (
          <div className="glass pointer-events-auto flex items-center gap-2 rounded-2xl px-3 py-2 text-sm">
            <AlertTriangle size={16} className="shrink-0 text-amber-500" />
            <span className="flex-1">{scan.err}{scan.auto ? ' Trying again shortly.' : ''}</span>
            <button onClick={() => { tries.current = 0; setRetry((n) => n + 1); }} className="font-bold text-accent">Retry</button>
          </div>
        )}
        {geoErr && !dev && (
          <div className="glass pointer-events-auto rounded-2xl px-3 py-2 text-sm">
            Location is off ({geoErr}). Showing the default area. Enable location or pan the map to search.
          </div>
        )}
        {canSearchHere && (
          <div className="flex justify-center pt-1">
            <button onClick={() => setScanPos(mapCenter)} className="glass pointer-events-auto flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold shadow-lg active:scale-95">
              <Search size={14} className="text-accent" />Search this area
            </button>
          </div>
        )}
      </header>

      {picking && (
        <div className="pointer-events-none absolute inset-x-4 bottom-8 z-30 flex justify-center">
          <div className="glass pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold shadow-2xl">
            <MapPin size={16} className="text-accent" />
            <span>Tap anywhere on the map to place the pin</span>
            <button onClick={() => { setForm(picking); setPicking(null); }} className="rounded-full bg-black/10 px-3 py-1 text-xs font-bold dark:bg-white/10">Cancel</button>
          </div>
        </div>
      )}

      {toast && <div className="glass absolute inset-x-6 bottom-28 z-50 rounded-2xl p-3 text-center text-sm">{toast}</div>}

      {deleteTarget && (
        <div
          className="absolute inset-0 z-[60] flex items-center justify-center bg-black/50 p-5"
          onClick={() => { if (!deleting) setDeleteTarget(null); }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-pin-title"
            aria-describedby="delete-pin-description"
            className="glass w-full max-w-sm rounded-3xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-pin-title" className="text-lg font-extrabold">Delete pinned CR?</h2>
            <p id="delete-pin-description" className="mt-2 text-sm opacity-75">
              Delete <span className="font-bold opacity-100">{deleteTarget.name}</span>? This can’t be undone.
            </p>
            {deleteErr && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{deleteErr}</p>}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="opt"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmRemove}
                className="opt !border-transparent !bg-red-600 !text-white disabled:opacity-60"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </section>
        </div>
      )}

      {!selPin && !form && !picking && !showList && !nav && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center gap-2.5 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            onClick={() => {
              if (!locOn) toggleLocation();
              else if (pos) setFly({ ...pos, zoom: 17, k: Date.now() });
              else flash('Waiting for your location...');
            }}
            aria-label={locOn ? 'Centre on my location' : 'Turn on location sharing'}
            className="glass pointer-events-auto grid h-14 w-14 shrink-0 place-items-center rounded-full"
          >
            {locOn ? <LocateFixed size={22} /> : <LocateOff size={22} className="opacity-60" />}
          </button>
          <button onClick={() => setShowList(true)} aria-label="Show nearby list" className="glass pointer-events-auto grid h-14 w-14 shrink-0 place-items-center rounded-full">
            <List size={22} />
          </button>
          <button onClick={nearest} className="pointer-events-auto flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-accent text-base font-extrabold text-slate-950 shadow-xl shadow-accent/30 active:scale-95">
            <Navigation size={20} />Nearest CR
          </button>
          <button onClick={dropPin} aria-label="Drop new CR pin" className="pointer-events-auto grid h-14 w-14 shrink-0 place-items-center rounded-full bg-slate-900 text-white shadow-xl active:scale-95 dark:bg-white dark:text-slate-900">
            <Plus size={26} />
          </button>
        </div>
      )}

      {showList && !selPin && !form && (
        <div className="sheet glass absolute inset-x-0 bottom-0 z-30 flex max-h-[65dvh] flex-col rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Nearby ({sortedShown.length})</h2>
            <button onClick={() => setShowList(false)} aria-label="Close list" className="rounded-full bg-black/10 p-2 dark:bg-white/10"><X size={18} /></button>
          </div>
          <div className="space-y-2 overflow-y-auto">
            {sortedShown.length === 0 && <p className="py-6 text-center text-sm opacity-70">No matching restrooms in this area.</p>}
            {sortedShown.map((p) => (
              <button key={p.id} onClick={() => { setShowList(false); select(p); }} className="flex w-full items-center gap-3 rounded-2xl border border-black/5 bg-black/5 p-3 text-left transition active:scale-[0.99] dark:border-white/10 dark:bg-white/5">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{p.name}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs opacity-75">
                    {p.dist != null && <span>{fmtDist(p.dist)} ({eta(p.dist)})</span>}
                    <span>{p.bidetStatus === 'yes' ? 'Bidet' : p.bidetStatus === 'no' ? 'No bidet' : 'Bidet unknown'}</span>
                    {p.cleanliness && <span className="inline-flex items-center gap-0.5"><Star size={11} className="fill-amber-400 text-amber-400" />{p.cleanliness}</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {nav && !selPin && !form && !picking && !showList && (
        <WalkNav
          nav={nav}
          pos={pos}
          onRecenter={() => {
            if (nav.route?.coords?.length) setFitBounds({ points: nav.route.coords, k: Date.now() });
            else if (pos) setFly({ ...pos, zoom: 17, k: Date.now() });
          }}
          onViewPin={() => setSelId(nav.pin.id)}
          onClose={stopWalk}
        />
      )}

      {selPin && !form && <RestroomSheet pin={selPin} onClose={() => setSelId(null)} onEdit={() => setForm({ pin: strip(selPin), isNew: false })} onDelete={remove} onShare={sharePin} onWalk={() => startWalk(selPin)} />}
      {form && <PinForm pin={form.pin} isNew={form.isNew} onSave={save} onPickLocation={(draft) => { setPicking({ pin: draft, isNew: form.isNew }); setForm(null); }} onClose={() => setForm(null)} />}
    </div>
  );
}
