import { BANDS } from '../engine';
import type { Band } from '../engine';
import { BAND_COLOR } from '../constants';

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SEGMENT = CIRCUMFERENCE / BANDS.length;
const GAP = 5;

/** Six-segment dial that highlights the chosen band. */
export function Ring({ band, sample }: { band: Band | null; sample: boolean }) {
  return (
    <div
      className="ap-ring"
      role="img"
      aria-label={band ? `${band.name}, AQI ${band.lo} to ${band.hi}` : 'No band picked'}
    >
      <svg viewBox="0 0 140 140" aria-hidden="true">
        <g transform="rotate(-90 70 70)">
          {BANDS.map((b) => (
            <circle
              key={b.i}
              cx="70"
              cy="70"
              r={RADIUS}
              fill="none"
              stroke={BAND_COLOR[b.i]}
              strokeWidth={band?.i === b.i ? 16 : 10}
              strokeDasharray={`${SEGMENT - GAP} ${CIRCUMFERENCE - SEGMENT + GAP}`}
              strokeDashoffset={-b.i * SEGMENT}
              opacity={!band || band.i === b.i ? 1 : 0.3}
              style={{ transition: 'all .35s' }}
            />
          ))}
        </g>
      </svg>
      <div className="ap-ring-c">
        <b>{band ? band.name : 'No band'}</b>
        <span>{band ? `AQI ${band.lo} to ${band.hi}` : 'Pick one in Air'}</span>
        <em>{band ? (sample ? 'sample, not live' : 'your pick, unverified') : ''}</em>
      </div>
    </div>
  );
}
