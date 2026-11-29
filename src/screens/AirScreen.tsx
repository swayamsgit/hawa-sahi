import { CPCB_URL, DELHI_AQI_URL, ExternalLink } from '../components/ExternalLink';
import { Mascot } from '../components/Mascot';
import { Wind } from '../components/Wind';
import { BAND_COLOR, BAND_NOTE, HINGLISH } from '../constants';
import { bandColorVar } from '../cssVars';
import { BANDS, bandFromReading } from '../engine';
import type { Band } from '../engine';
import type { useBandEntry } from '../hooks/useBandEntry';

interface AirScreenProps {
  band: Band | null;
  entry: ReturnType<typeof useBandEntry>;
  canBuild: boolean;
  busy: boolean;
  built: boolean;
  onBuild: () => void;
}

export function AirScreen({ band, entry, canBuild, busy, built, onBuild }: AirScreenProps) {
  const { reading, source, asOf, typeReading, chooseBand, setSource, setAsOf } = entry;
  const buttonLabel = built ? 'Rebuild my day' : 'Build my plan';
  return (
    <section className="ap-sec">
      <p className="ap-hi">
        <Mascot i={band ? band.i : null} />
        <span>
          <b>{band ? HINGLISH[band.i] : 'Aaj ki hawa kaisi hai?'}</b> Official source se band copy karo.
        </span>
      </p>
      <p className="ap-lead">
        Copy today's band from an official source, such as the{' '}
        <ExternalLink href={CPCB_URL}>CPCB AQI page</ExternalLink> or{' '}
        <ExternalLink href={DELHI_AQI_URL}>Delhi AQI</ExternalLink>. Hawa Sahi never calculates or invents an
        AQI and cannot check what you enter.
      </p>
      <div className="ap-bands" role="group" aria-label="National AQI category">
        {BANDS.map((b) => (
          <button
            key={b.i}
            type="button"
            aria-pressed={band?.i === b.i}
            className={band?.i === b.i ? 'on' : ''}
            style={bandColorVar(BAND_COLOR[b.i])}
            onClick={() => chooseBand(b)}
          >
            <i />
            <strong>{b.name}</strong>
            <span>
              {b.lo}-{b.hi}
            </span>
          </button>
        ))}
      </div>
      {band && (
        <p className="ap-note">
          <b>{band.name}.</b> {BAND_NOTE[band.i]}
        </p>
      )}
      <div className="ap-fields">
        <label>
          Number you copied (optional)
          <input
            className="ap-in"
            inputMode="numeric"
            value={reading}
            onChange={(e) => typeReading(e.target.value)}
            placeholder="e.g. 363"
          />
        </label>
        <label>
          Source
          <input
            className="ap-in"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="e.g. CPCB, Delhi AQI"
          />
        </label>
        <label>
          As of
          <input
            className="ap-in"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value)}
            placeholder="e.g. 3 pm, 28 Nov"
          />
        </label>
      </div>
      {reading && !bandFromReading(parseFloat(reading)) && (
        <p className="ap-warn">The National AQI runs 0 to 500. Pick a band above instead.</p>
      )}
      <button type="button" className="ap-cta" disabled={!canBuild || busy} onClick={onBuild}>
        {busy ? (
          <>
            <Wind />
            Working…
          </>
        ) : (
          buttonLabel
        )}
      </button>
      {!canBuild && <p className="ap-fine">Add your day and pick a band to continue.</p>}
    </section>
  );
}
