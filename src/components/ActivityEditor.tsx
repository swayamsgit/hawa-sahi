import type { Activity, Cat, Mode } from '../engine';
import { CAT_LABEL } from '../constants';
import { fromTime, toTime } from '../util';
import { Check } from './Check';

const MODE_LABEL: [Mode, string][] = [
  ['two', 'Two-wheeler'],
  ['car', 'Car'],
  ['auto', 'Auto'],
  ['transit', 'Metro or bus'],
  ['walk', 'Walk'],
  ['none', 'Other'],
];

interface ActivityEditorProps {
  acts: Activity[];
  onChange: (id: string, patch: Partial<Activity>) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

/** Lets the user correct how their day was read. The plan updates as they edit. */
export function ActivityEditor({ acts, onChange, onRemove, onAdd }: ActivityEditorProps) {
  return (
    <details className="ap-edit">
      <summary>Fix how I read your day</summary>
      <p className="ap-fine">The plan updates as you edit. Lock what can't move and it plans around it.</p>
      {acts.map((a) => (
        <div className="hs-edit" key={a.id}>
          <input
            type="time"
            className="ap-in"
            value={toTime(a.minutes)}
            onChange={(e) => onChange(a.id, { minutes: fromTime(e.target.value) })}
            aria-label={`Time for ${a.text}`}
          />
          <input
            className="ap-in"
            value={a.text}
            onChange={(e) => onChange(a.id, { text: e.target.value })}
            aria-label={`Activity name, ${a.text}`}
          />
          <select
            className="ap-in"
            value={a.cat}
            onChange={(e) => onChange(a.id, { cat: e.target.value as Cat })}
            aria-label={`Type of ${a.text}`}
          >
            {(Object.keys(CAT_LABEL) as Cat[]).map((c) => (
              <option key={c} value={c}>
                {CAT_LABEL[c]}
              </option>
            ))}
          </select>
          {a.cat === 'commute' && (
            <select
              className="ap-in"
              value={a.mode}
              onChange={(e) => onChange(a.id, { mode: e.target.value as Mode })}
              aria-label={`Travel mode for ${a.text}`}
            >
              {MODE_LABEL.map(([mode, label]) => (
                <option key={mode} value={mode}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <Check checked={a.locked} onChange={(v) => onChange(a.id, { locked: v })}>
            Can't change
          </Check>
          <button
            type="button"
            className="hs-x"
            aria-label={`Remove ${a.text}`}
            onClick={() => onRemove(a.id)}
          >
            ×
          </button>
          {a.guessed && <p className="ap-warn">I guessed am or pm here. Check the time.</p>}
        </div>
      ))}
      <button type="button" className="ap-ghost" onClick={onAdd}>
        Add an activity
      </button>
    </details>
  );
}
