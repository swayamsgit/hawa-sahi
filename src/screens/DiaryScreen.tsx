import { Mascot } from '../components/Mascot';
import { BAND_COLOR } from '../constants';
import { downloadFile } from '../browser';
import { bandColorVar } from '../cssVars';
import { BANDS } from '../engine';
import type { useDiary } from '../hooks/useDiary';
import type { DiaryEntry } from '../types';

const diaryCsv = (entries: DiaryEntry[]) =>
  'date,band,changed,kept,locked\n' +
  entries.map((e) => `${e.d},${BANDS[e.band].name},${e.changed},${e.kept},${e.locked}`).join('\n');

export function DiaryScreen({ diary }: { diary: ReturnType<typeof useDiary> }) {
  const { entries } = diary;
  return (
    <section className="ap-sec">
      <p className="ap-hi">
        <Mascot i={entries[0] ? entries[0].band : null} />
        <span>
          <b>Roz ka hisaab.</b> Saved plans stay on this device only.
        </span>
      </p>
      <p className="ap-lead">
        Build a plan, then tap Save to diary on the Plan page. This is the band you entered each day, not a
        measured reading.
      </p>
      {entries.length === 0 ? (
        <p className="ap-stamp">No days saved yet.</p>
      ) : (
        <>
          <div className="hs-strip" aria-label="Last 7 saved days">
            {entries
              .slice(0, 7)
              .reverse()
              .map((e) => (
                <div key={e.d} style={bandColorVar(BAND_COLOR[e.band])}>
                  <b>
                    {e.d.slice(8)}/{e.d.slice(5, 7)}
                  </b>
                  {BANDS[e.band].name}
                </div>
              ))}
          </div>
          {entries.map((e) => (
            <div className="hs-entry" key={e.d}>
              <span>
                <i style={bandColorVar(BAND_COLOR[e.band])} />
                <b>{e.d}</b> {BANDS[e.band].name}: {e.changed} changed, {e.kept + e.locked} kept
                {e.locked ? ` (${e.locked} locked)` : ''}
              </span>
              <button
                type="button"
                className="hs-x"
                aria-label="Delete entry"
                onClick={() => diary.remove(e.d)}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ap-ghost"
            onClick={() => downloadFile('hawa-sahi-diary.csv', diaryCsv(entries), 'text/csv')}
          >
            Download CSV
          </button>
          <button
            type="button"
            className="ap-ghost"
            onClick={() => {
              if (window.confirm('Clear the whole diary?')) diary.clear();
            }}
          >
            Clear diary
          </button>
        </>
      )}
    </section>
  );
}
