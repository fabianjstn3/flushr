import { BadgeCheck, Clock, Droplets, Footprints, Hand, Navigation, Scroll, Share2, Star, Ticket, X } from 'lucide-react';
import { eta, fmtDist } from '../lib/utils';

const TONE = {
  yes: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300',
  no: 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300',
  unknown: 'bg-slate-500/15 text-slate-600 border-slate-500/30 dark:text-slate-300',
};
const TYPES = { strong: 'Strong', weak: 'Weak', seat: 'Seat', tabo: 'Tabo' };
const ACCESS = { free: ['Free', 'yes'], customers: ['Customers', 'unknown'], paid: ['Paid', 'no'], unknown: ['Unknown', 'unknown'] };
const word = (v, y, n) => (v === 'yes' ? y : v === 'no' ? n : 'Unknown');

export const bidetLabel = (p) =>
  p.bidetStatus === 'yes' ? `Yes${TYPES[p.bidetType] ? ' - ' + TYPES[p.bidetType] : ''}`
  : p.bidetStatus === 'no' ? 'No Bidet' : 'Unknown - Tap to update';

function Pill({ icon: Icon, label, value, tone, onClick, className = '' }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left ${TONE[tone]} ${className}`}>
      <Icon size={20} className="shrink-0" />
      <span className="leading-tight">
        <span className="block text-xs opacity-75">{label}</span>
        <span className="text-sm font-bold">{value}</span>
      </span>
    </Tag>
  );
}

export default function RestroomSheet({ pin, onClose, onEdit, onDelete, onShare, onWalk }) {
  const verified = pin.source === 'custom', pit = pin.source === 'pitstop';
  const needs = pin.bidetStatus === 'unknown' || !verified;
  const [accLabel, accTone] = ACCESS[pin.accessType];
  const d = pin.dist;

  return (
    <div className="sheet glass absolute inset-x-0 bottom-0 z-30 max-h-[64dvh] overflow-y-auto rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold leading-tight">{pin.name}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {d != null && <span className="flex items-center gap-1.5 font-medium"><Footprints size={15} />{fmtDist(d)}, {eta(d)}</span>}
            {pin.openingHours && <span className="flex items-center gap-1.5 opacity-80"><Clock size={15} />{pin.openingHours}</span>}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${verified ? 'bg-accent/20 text-accent' : 'bg-slate-500/20'}`}>
              {verified && <BadgeCheck size={14} />}
              {verified ? 'Verified by Us' : pit ? 'Likely pit stop (OpenStreetMap)' : 'OpenStreetMap'}
            </span>
            {verified && pin.verifiedAt && <span className="text-xs opacity-60">Checked {new Date(pin.verifiedAt).toLocaleDateString()}</span>}
          </div>
        </div>
        <div className="flex shrink-0 gap-1.5">
          {onShare && <button onClick={onShare} aria-label="Share" className="rounded-full bg-black/10 p-2 dark:bg-white/10"><Share2 size={18} /></button>}
          <button onClick={onClose} aria-label="Close" className="rounded-full bg-black/10 p-2 dark:bg-white/10"><X size={18} /></button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Pill icon={Droplets} label="Bidet" value={bidetLabel(pin)} tone={pin.bidetStatus} className="col-span-2 py-3.5 [&_span:last-child]:text-base"
          onClick={pin.bidetStatus === 'unknown' ? onEdit : undefined} />
        <Pill icon={Scroll} label="Tissue" value={word(pin.hasTissue, 'Available', 'None')} tone={pin.hasTissue} />
        <Pill icon={Hand} label="Soap" value={word(pin.hasSoap, 'Available', 'None')} tone={pin.hasSoap} />
        <Pill icon={Ticket} label="Access" value={pin.accessNote ? `${accLabel} (${pin.accessNote})` : accLabel} tone={accTone} />
        <Pill icon={Star} label="Cleanliness" value={pin.cleanliness ? `${pin.cleanliness} of 5` : 'Not rated yet'}
          tone={pin.cleanliness >= 4 ? 'yes' : pin.cleanliness ? 'no' : 'unknown'} />
      </div>

      {pit && <p className="mt-3 text-sm opacity-80">OpenStreetMap has no toilet details here. It is a likely pit stop, so add what you find if you go in.</p>}
      {pin.floorNotes && (
        <div className="mt-3 rounded-2xl border border-accent/30 bg-accent/10 p-3 text-sm">
          <b className="block text-accent">Where inside</b>{pin.floorNotes}
        </div>
      )}
      {pin.personalNote && (
        <div className="mt-2 rounded-2xl border border-violet-400/30 bg-violet-400/10 p-3 text-sm">
          <b className="block text-violet-500 dark:text-violet-300">Note for you</b>{pin.personalNote}
        </div>
      )}
      {pin.extras.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {pin.extras.map((x) => <span key={x} className="rounded-full bg-black/10 px-2.5 py-1 text-xs dark:bg-white/10">{x}</span>)}
        </div>
      )}

      <div className="mt-4 grid gap-2">
        {needs && <button onClick={onEdit} className="rounded-2xl bg-accent py-3.5 text-base font-extrabold text-slate-950 active:scale-95">Add Bidet & CR Details</button>}
        <button type="button" onClick={onWalk}
          className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold active:scale-95 ${needs ? 'bg-black/10 dark:bg-white/10' : 'bg-accent text-slate-950'}`}>
          <Navigation size={18} />Walk Here
        </button>
        {verified && (
          <div className="flex gap-2">
            {!needs && <button onClick={onEdit} className="opt">Edit details</button>}
            <button onClick={onDelete} className="opt text-red-500">Delete pin</button>
          </div>
        )}
      </div>
    </div>
  );
}
