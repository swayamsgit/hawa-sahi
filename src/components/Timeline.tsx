import { fmt } from '../engine';
import type { PlanItem } from '../engine';

const FIRST_MINUTE = 5 * 60;
const LAST_MINUTE = 24 * 60;
const position = (m: number) =>
  Math.min(100, Math.max(0, ((m - FIRST_MINUTE) / (LAST_MINUTE - FIRST_MINUTE)) * 100));

function whenLabel(p: PlanItem, moved: boolean): string {
  if (moved) return `${fmt(p.before.minutes)} → ${fmt(p.afterMinutes)}`;
  const state = p.status === 'LOCKED' ? 'locked' : p.status === 'KEPT' ? 'kept' : 'same time, adjusted';
  return `${fmt(p.before.minutes)} · ${state}`;
}

/** The whole day on one line, with a dot for each activity's old and new time. */
export function Timeline({ plan }: { plan: PlanItem[] }) {
  if (!plan.length) return null;
  return (
    <div className="hs-tl" role="group" aria-label="Your day on one line">
      <p className="hs-tl-title">Your day at a glance</p>
      {plan.map((p) => {
        const moved = p.afterMinutes !== p.before.minutes && p.status !== 'KEPT' && p.status !== 'LOCKED';
        const from = position(p.before.minutes);
        const to = position(p.afterMinutes);
        return (
          <div className="hs-tl-row" key={p.id}>
            <span className="hs-tl-name">{p.before.text}</span>
            <div className="hs-tl-track">
              {moved && (
                <span
                  className="hs-tl-line"
                  style={{ left: Math.min(from, to) + '%', width: Math.abs(to - from) + '%' }}
                />
              )}
              <span className="hs-dot is-before" style={{ left: from + '%' }} />
              {moved && <span className="hs-dot is-after" style={{ left: to + '%' }} />}
            </div>
            <span className="hs-tl-when">{whenLabel(p, moved)}</span>
          </div>
        );
      })}
      <div className="hs-tl-scale">
        <span>5 am</span>
        <span>11 am</span>
        <span>5 pm</span>
        <span>11 pm</span>
      </div>
      <p className="hs-tl-key">
        <i className="k-b" /> original time <i className="k-a" /> new time
      </p>
    </div>
  );
}
