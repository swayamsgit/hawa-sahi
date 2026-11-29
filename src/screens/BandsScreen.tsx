import { Mascot } from '../components/Mascot';
import { BAND_COLOR, BAND_NOTE, HINGLISH } from '../constants';
import { bandColorVar } from '../cssVars';
import { BANDS } from '../engine';
import type { Band } from '../engine';

interface BandsScreenProps {
  band: Band | null;
  onUse: (band: Band) => void;
}

export function BandsScreen({ band, onUse }: BandsScreenProps) {
  return (
    <section className="ap-sec">
      <p className="ap-hi">
        <Mascot i={band ? band.i : null} />
        <span>
          <b>Chhe bands, chhe tarah ka din.</b> Apna band chuno.
        </span>
      </p>
      <p className="ap-lead">
        India's National AQI has six categories. Tap one to use it for your plan. The notes are the category
        descriptions from the sources listed on About.
      </p>
      {BANDS.map((b) => (
        <div className="hs-band" key={b.i} style={bandColorVar(BAND_COLOR[b.i])}>
          <div>
            <h3>
              {b.name}{' '}
              <small>
                AQI {b.lo} to {b.hi}
              </small>
            </h3>
            <p>{BAND_NOTE[b.i]}</p>
            <p lang="hi-Latn">
              <i>{HINGLISH[b.i]}</i>
            </p>
            <button type="button" className="ap-ghost" onClick={() => onUse(b)}>
              Use {b.name}
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
