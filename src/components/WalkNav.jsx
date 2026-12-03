import { useState } from 'react';
import { ArrowUp, ChevronDown, ChevronUp, CornerUpLeft, CornerUpRight, Flag, Footprints, Loader2, LocateFixed, RotateCcw } from 'lucide-react';
import { eta, fmtDist, meters } from '../lib/utils';

function StepIcon({ type, modifier = '', size = 20 }) {
  if (type === 'arrive') return <Flag size={size} className="shrink-0 text-emerald-500" />;
  if (modifier.includes('uturn')) return <RotateCcw size={size} className="shrink-0 text-accent" />;
  if (modifier.includes('left')) return <CornerUpLeft size={size} className="shrink-0 text-accent" />;
  if (modifier.includes('right')) return <CornerUpRight size={size} className="shrink-0 text-accent" />;
  return <ArrowUp size={size} className="shrink-0 text-accent" />;
}

export default function WalkNav({ nav, pos, onRecenter, onViewPin, onClose }) {
  const [expanded, setExpanded] = useState(false);
  const { pin, route, loading, stepIdx, rerouting } = nav;
  const steps = route?.steps || [];
  const directDist = pos ? meters(pos, pin) : route?.distance ?? null;
  const arrived = directDist != null && directDist <= 25;

  const currentStep = steps[stepIdx];
  const nextStep = steps[stepIdx + 1] ?? currentStep;
  const distToNext = pos && nextStep?.location ? meters(pos, nextStep.location) : nextStep?.distance ?? null;
  const remainingDist =
    arrived ? directDist
    : route && !route.isFallback && pos && nextStep?.location
      ? distToNext + steps.slice(stepIdx + 1).reduce((s, x) => s + x.distance, 0)
      : directDist;

  return (
    <div className="sheet glass absolute inset-x-0 bottom-0 z-30 flex max-h-[60dvh] flex-col rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex items-start gap-2.5">
        <button onClick={onViewPin} className="min-w-0 flex-1 text-left">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-lg font-extrabold leading-tight">{pin.name}</h2>
            {arrived && <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-500">Arrived</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm">
            {remainingDist != null && (
              <span className="flex items-center gap-1.5 font-semibold">
                <Footprints size={15} className="text-accent" />
                {arrived ? `${fmtDist(remainingDist)} away` : `${fmtDist(remainingDist)} · ${eta(remainingDist)}`}
              </span>
            )}
            {rerouting && <span className="text-xs opacity-70">Rerouting...</span>}
            {route?.isFallback && <span className="text-xs text-amber-500">Direct line</span>}
          </div>
        </button>

        <button onClick={onRecenter} aria-label="Recenter route" className="rounded-full bg-black/10 p-2 dark:bg-white/10">
          <LocateFixed size={18} />
        </button>
        <button onClick={onClose} aria-label="End walk" className="rounded-full bg-red-500/15 px-3 py-2 text-xs font-bold text-red-500 active:scale-95">
          End
        </button>
      </div>

      {loading ? (
        <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-black/5 bg-black/5 px-3.5 py-3 text-sm dark:border-white/10 dark:bg-white/5">
          <Loader2 size={18} className="animate-spin text-accent" />
          <span>Finding walking route...</span>
        </div>
      ) : (
        nextStep && (
          <button
            type="button"
            onClick={() => steps.length > 1 && setExpanded((e) => !e)}
            className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-accent/30 bg-accent/10 px-3.5 py-3 text-left"
          >
            <StepIcon type={arrived ? 'arrive' : nextStep.type} modifier={nextStep.modifier} size={22} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold leading-snug">
                {arrived ? `You have arrived at ${pin.name}` : nextStep.text}
              </div>
              {!arrived && distToNext != null && (
                <div className="mt-0.5 text-xs opacity-75">
                  {stepIdx === 0 && currentStep?.text && currentStep !== nextStep
                    ? `${currentStep.text} · then in ${fmtDist(distToNext)}`
                    : `In ${fmtDist(distToNext)}`}
                </div>
              )}
            </div>
            {steps.length > 1 && (
              <span className="flex items-center gap-0.5 text-xs font-semibold opacity-70">
                {steps.length} {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </span>
            )}
          </button>
        )
      )}

      {expanded && steps.length > 1 && (
        <div className="mt-2.5 space-y-1.5 overflow-y-auto pr-1">
          {steps.map((s, i) => (
            <div
              key={i}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs ${
                i === stepIdx || i === stepIdx + 1
                  ? 'bg-accent/15 font-semibold'
                  : i < stepIdx
                    ? 'opacity-45'
                    : 'bg-black/5 dark:bg-white/5'
              }`}
            >
              <StepIcon type={s.type} modifier={s.modifier} size={15} />
              <span className="flex-1">{s.text}</span>
              {s.distance > 0 && <span className="shrink-0 opacity-70">{fmtDist(s.distance)}</span>}
            </div>
          ))}
        </div>
      )}

      {pin.floorNotes && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-black/5 px-3 py-2 text-xs dark:bg-white/5">
          <span className="truncate"><b className="text-accent">Inside:</b> {pin.floorNotes}</span>
          <button onClick={onViewPin} className="shrink-0 font-bold text-accent">Details</button>
        </div>
      )}
    </div>
  );
}
