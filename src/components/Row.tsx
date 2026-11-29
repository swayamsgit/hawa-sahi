import { fmt } from '../engine';
import type { PlanItem } from '../engine';
import { CAT_ICON_PATH } from '../constants';
import { Icon } from './Icon';
import { SrcTags } from './SrcTags';

const TAG_LABEL = { exposure: 'Exposure', emissions: 'Emissions' } as const;

/** One activity: what it was, what it is now, why, and a button to lock it. */
export function Row({ p, onLock }: { p: PlanItem; onLock: (id: string) => void }) {
  const status = p.status.toLowerCase();
  const changed = p.status === 'MOVED' || p.status === 'SWAPPED' || p.status === 'TRIMMED';
  return (
    <div className="hs-row">
      <div className="hs-time">
        <Icon className="hs-ico" d={CAT_ICON_PATH[p.before.cat]} size={16} />
        {fmt(p.before.minutes)}
      </div>
      <div className="hs-before">
        <span className="hs-label">Before</span>
        {p.before.text}
      </div>
      <div className={`hs-after is-${status}`}>
        <span className="hs-label">After</span>
        <span className={`hs-chip is-${status}`}>{p.status}</span>
        <div className="hs-after-text">
          {changed && p.afterMinutes !== p.before.minutes ? `${fmt(p.afterMinutes)} · ` : ''}
          {p.afterText}
        </div>
        {p.why && (
          <p className="hs-why">
            {p.why} <SrcTags src={p.src} />
          </p>
        )}
        {p.tags.length > 0 && (
          <p className="hs-tags">
            {p.tags.map((t) => (
              <span key={t} className={`hs-tag-${t}`}>
                {TAG_LABEL[t]}
              </span>
            ))}
          </p>
        )}
        <button type="button" className="hs-lockbtn" onClick={() => onLock(p.id)}>
          {p.before.locked ? 'Unlock this' : "I can't change this"}
        </button>
      </div>
    </div>
  );
}
