import { Check } from '../components/Check';
import { Mascot } from '../components/Mascot';
import { SAMPLE_DAYS } from '../constants';
import type { SampleDay } from '../constants';
import type { Band, Household } from '../engine';

interface DayScreenProps {
  text: string;
  onText: (value: string) => void;
  hh: Household;
  onHousehold: (value: Household) => void;
  band: Band | null;
  onSample: (sample: SampleDay) => void;
  onNext: () => void;
}

const PLACEHOLDER = "8 am scooter to office\n9 am office, can't change\nshaam 5 baje cricket park mein";

export function DayScreen({ text, onText, hh, onHousehold, band, onSample, onNext }: DayScreenProps) {
  const toggle = (key: keyof Household) => (value: boolean) => onHousehold({ ...hh, [key]: value });
  return (
    <section className="ap-sec">
      <p className="ap-hi">
        <Mascot i={band ? band.i : null} />
        <span>
          <b>Namaste, main Hawa.</b> Aaj ka din batao, hawa ke hisaab se badal denge.
        </span>
      </p>
      <p className="ap-lead">
        Type your day the way you'd say it. English or Hinglish, one thing per line, with a time. Say "can't
        change" on anything fixed.
      </p>
      <textarea
        className="ap-text"
        value={text}
        onChange={(e) => onText(e.target.value)}
        rows={8}
        placeholder={PLACEHOLDER}
        aria-label="Your day"
      />
      {SAMPLE_DAYS.map((sample) => (
        <button key={sample.label} type="button" className="ap-ghost" onClick={() => onSample(sample)}>
          {sample.label}
        </button>
      ))}
      <h2 className="ap-h">Who is at home</h2>
      <Check checked={hh.vulnerable} onChange={toggle('vulnerable')}>
        Child under 5, older person, pregnancy, asthma, or a heart or lung condition
      </Check>
      <h2 className="ap-h">What is possible today</h2>
      <Check checked={hh.wfh} onChange={toggle('wfh')}>
        Someone can work from home
      </Check>
      <Check checked={hh.transit} onChange={toggle('transit')}>
        Metro or bus is available for the commute
      </Check>
      <Check checked={hh.biomass} onChange={toggle('biomass')}>
        We cook on wood, coal, dung or kerosene
      </Check>
      <button type="button" className="ap-cta" disabled={text.trim().length <= 3} onClick={onNext}>
        Next: today's air
      </button>
    </section>
  );
}
