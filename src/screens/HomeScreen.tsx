import { Check } from '../components/Check';
import { SrcTags } from '../components/SrcTags';
import { SOURCES } from '../engine';
import type { Hack } from '../engine';

interface HomeScreenProps {
  ready: boolean;
  hacks: Hack[];
  done: Record<number, boolean>;
  onToggleTip: (index: number) => void;
  aiOn: boolean;
  useAI: boolean;
  onUseAI: (value: boolean) => void;
}

function Tip({
  hack,
  index,
  done,
  onToggle,
}: {
  hack: Hack;
  index: number;
  done: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={`hs-tip${done ? ' is-done' : ''}`}
      onClick={onToggle}
      role="checkbox"
      aria-checked={done}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <span className="hs-tip-n">{done ? '✓' : index + 1}</span>
      <p>
        {hack.text} <SrcTags src={[hack.src]} />
      </p>
    </div>
  );
}

export function HomeScreen({ ready, hacks, done, onToggleTip, aiOn, useAI, onUseAI }: HomeScreenProps) {
  const doneCount = Object.values(done).filter(Boolean).length;
  return (
    <section className="ap-sec">
      {ready ? (
        <>
          <p className="ap-lead">
            Indoor air, today. Tap a tip to tick it off. {doneCount} of {hacks.length} done.
          </p>
          <div className="hs-tips">
            {hacks.map((h, i) => (
              <Tip key={h.text} hack={h} index={i} done={!!done[i]} onToggle={() => onToggleTip(i)} />
            ))}
          </div>
          <p className="ap-fine">
            General guidance from the sources below, not medical advice. See a doctor if you have symptoms.
          </p>
        </>
      ) : (
        <p className="ap-lead">Build your plan first. Indoor-air tips for your band show up here.</p>
      )}
      <h2 className="ap-h">GenAI mode</h2>
      <p className="ap-fine">
        Gemini reads messy plans into timed activities and can reword each explanation. It never sets the
        band, writes numbers, or decides what to change; the advisory rules do. It runs through Hawa Sahi's
        own server, so no key is needed. Your routine text goes to Google's free-tier Gemini API, which may
        use it to improve Google's products. Leave it off to keep everything in this tab.
      </p>
      {aiOn ? (
        <Check checked={useAI} onChange={onUseAI}>
          Use Gemini to read my day
        </Check>
      ) : (
        <p className="ap-stamp" role="status">
          GenAI mode is off right now. The built-in reader is used and everything else works the same.
        </p>
      )}
      <h2 className="ap-h">Sources and honesty</h2>
      <ul className="hs-list">
        {Object.entries(SOURCES).map(([k, x]) => (
          <li key={k}>
            <span className="hs-src">{k}</span>{' '}
            <a href={x.url} target="_blank" rel="noopener noreferrer">
              {x.label}
            </a>
            . {x.what}
          </li>
        ))}
      </ul>
      <p className="ap-fine">
        The band shown is the one you enter, ideally copied from an official National AQI source. Hawa Sahi
        cannot verify it, and does not compute, forecast or convert an AQI. It does not promise health
        outcomes or estimate how much any change helps.
      </p>
    </section>
  );
}
