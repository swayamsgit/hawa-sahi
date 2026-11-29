import { fmt } from '../engine';
import { BAND_COLOR } from '../constants';
import { usCat } from '../util';
import type { HourlyPoint } from '../types';

const hourLabel = (t: string) => fmt(parseInt(t.slice(11, 13), 10) * 60);
const round = (n: number) => Math.round(n);

/** Bar chart of the next hours of modelled US AQI, with the lowest hour outlined. */
export function HoursChart({ hours }: { hours: HourlyPoint[] }) {
  const max = Math.max(...hours.map((h) => h.v), 1);
  const lowest = hours.reduce((m, h) => (h.v < m.v ? h : m));
  const highest = hours.reduce((m, h) => (h.v > m.v ? h : m));
  return (
    <div className="hs-hours">
      <p className="hs-tl-title" style={{ color: 'var(--acc2)' }}>
        Next 24 hours, modelled US AQI
      </p>
      <div
        className="hs-bars"
        role="img"
        aria-label={`Modelled US AQI for the next 24 hours. Lowest ${round(lowest.v)} at ${hourLabel(lowest.t)}, highest ${round(highest.v)} at ${hourLabel(highest.t)}.`}
      >
        {hours.map((h) => (
          <span
            key={h.t}
            title={`${hourLabel(h.t)}: ${round(h.v)}`}
            style={{
              height: Math.max(6, (h.v / max) * 100) + '%',
              background: BAND_COLOR[usCat(h.v)[1]],
              outline: h === lowest ? '2px solid #0f1f1b' : undefined,
            }}
          />
        ))}
      </div>
      <div className="hs-tl-scale">
        <span>{hourLabel(hours[0].t)}</span>
        <span>{hourLabel(hours[Math.floor(hours.length / 2)].t)}</span>
        <span>{hourLabel(hours[hours.length - 1].t)}</span>
      </div>
      <p className="ap-fine">
        Lowest modelled hour: <b>{hourLabel(lowest.t)}</b> (US AQI {round(lowest.v)}). Highest:{' '}
        <b>{hourLabel(highest.t)}</b> ({round(highest.v)}). A model forecast, not a promise; use it as a rough
        guide for when to schedule outdoor errands.
      </p>
    </div>
  );
}
