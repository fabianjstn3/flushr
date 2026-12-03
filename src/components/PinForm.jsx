import { useState } from 'react';
import { MapPin, Star, X } from 'lucide-react';

const YNU = [['yes', 'Yes'], ['no', 'No'], ['unknown', 'Not sure']];
const ACCESS = [['free', 'Free'], ['customers', 'Customers'], ['paid', 'Paid'], ['unknown', 'Not sure']];
const TYPES = [['strong', 'Strong'], ['weak', 'Weak'], ['seat', 'Seat'], ['tabo', 'Tabo']];
const EXTRAS = ['Air-conditioned', 'Full-length mirror', 'Feminine bin', 'PWD-accessible', 'Good lighting', 'Working lock'];

const Field = ({ t, children }) => (
  <div className="mt-4">
    <div className="mb-1.5 text-sm font-semibold opacity-70">{t}</div>
    {children}
  </div>
);
const Seg = ({ value, onChange, opts }) => (
  <div className="flex flex-wrap gap-2">
    {opts.map(([v, l]) => (
      <button key={v} type="button" onClick={() => onChange(v)} className={`opt ${value === v ? 'opt-on' : ''}`}>{l}</button>
    ))}
  </div>
);

export default function PinForm({ pin, isNew, onSave, onPickLocation, onClose }) {
  const [f, setF] = useState(pin);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const toggle = (x) => set('extras')(f.extras.includes(x) ? f.extras.filter((e) => e !== x) : [...f.extras, x]);

  const save = async () => {
    if (saving) return;
    const d = { ...f, name: f.name.trim() || 'Unnamed CR' };
    if (d.bidetStatus === 'no') d.bidetType = 'none';
    else if (d.bidetStatus === 'unknown') d.bidetType = 'unknown';
    else if (d.bidetType === 'none') d.bidetType = 'unknown';
    setSaving(true);
    setErr(null);
    try {
      await onSave(d);
    } catch (e) {
      setErr(e?.message || 'Could not save pin. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/50" onClick={onClose}>
      <div className="sheet glass max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{isNew ? 'Drop New CR Pin' : 'Add Bidet & CR Details'}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full bg-black/10 p-2 dark:bg-white/10"><X size={18} /></button>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-sm opacity-70">{isNew ? 'Placed at your current location.' : 'Tap to adjust where this pin sits.'}</p>
          {onPickLocation && (
            <button type="button" onClick={() => onPickLocation(f)} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/10 px-2.5 py-1 text-xs font-semibold dark:bg-white/10">
              <MapPin size={13} />Move on map
            </button>
          )}
        </div>

        <Field t="Name"><input className="inp" value={f.name} onChange={(e) => set('name')(e.target.value)} placeholder="e.g. SM North - The Block 3F" /></Field>
        <Field t="Bidet"><Seg value={f.bidetStatus} onChange={set('bidetStatus')} opts={YNU} /></Field>
        {f.bidetStatus === 'yes' && <Field t="Bidet type"><Seg value={f.bidetType} onChange={set('bidetType')} opts={TYPES} /></Field>}
        <Field t="Tissue"><Seg value={f.hasTissue} onChange={set('hasTissue')} opts={YNU} /></Field>
        <Field t="Soap"><Seg value={f.hasSoap} onChange={set('hasSoap')} opts={YNU} /></Field>
        <Field t="Access"><Seg value={f.accessType} onChange={set('accessType')} opts={ACCESS} /></Field>
        {(f.accessType === 'paid' || f.accessType === 'customers') && (
          <input className="inp mt-2" value={f.accessNote} onChange={(e) => set('accessNote')(e.target.value)} placeholder="e.g. ₱10 fee, or buy the cheapest drink for the code" />
        )}
        <Field t="Cleanliness">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} stars`} className="p-1" onClick={() => set('cleanliness')(f.cleanliness === n ? null : n)}>
                <Star size={34} className={n <= (f.cleanliness || 0) ? 'fill-amber-400 text-amber-400' : 'opacity-30'} />
              </button>
            ))}
          </div>
        </Field>
        <Field t="Where is it?"><input className="inp" value={f.floorNotes} onChange={(e) => set('floorNotes')(e.target.value)} placeholder="e.g. 3rd floor behind the escalator, near Cinema 2" /></Field>
        <Field t="Extras">
          <div className="flex flex-wrap gap-2">
            {EXTRAS.map((x) => <button key={x} type="button" onClick={() => toggle(x)} className={`opt ${f.extras.includes(x) ? 'opt-on' : ''}`}>{x}</button>)}
          </div>
        </Field>
        <Field t="Personal note"><input className="inp" value={f.personalNote} onChange={(e) => set('personalNote')(e.target.value)} placeholder="Something to leave for her" /></Field>

        {err && (
          <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
            {err}
          </p>
        )}

        <button onClick={save} disabled={saving} className="mt-5 w-full rounded-2xl bg-accent py-4 text-base font-extrabold text-slate-950 active:scale-95 disabled:opacity-60">
          {saving ? 'Saving...' : isNew ? 'Drop Pin' : 'Save Details'}
        </button>
      </div>
    </div>
  );
}
