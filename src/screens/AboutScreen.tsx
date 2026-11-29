import { ExternalLink } from '../components/ExternalLink';
import { Mascot } from '../components/Mascot';
import type { Band } from '../engine';

export function AboutScreen({ band }: { band: Band | null }) {
  return (
    <section className="ap-sec">
      <p className="ap-hi">
        <Mascot i={band ? band.i : null} />
        <span>
          <b>Main Hawa hoon.</b> Yeh app kaise kaam karta hai, seedha bata deti hoon.
        </span>
      </p>
      <h2 className="ap-h">How it works</h2>
      <ol className="hs-steps">
        <li>Write your day the way you'd say it, English or Hinglish.</li>
        <li>Copy today's AQI band from an official source and pick it.</li>
        <li>
          Get a before and after for every activity, with the reason and source. Lock anything you can't
          change.
        </li>
        <li>Copy, share, add to your calendar, or save to your diary.</li>
      </ol>
      <h2 className="ap-h">What it will not do</h2>
      <p className="ap-fine">
        It does not measure, forecast or convert air quality. It cannot verify the band you enter. It does not
        give medical advice or promise health outcomes.
      </p>
      <h2 className="ap-h">Your data</h2>
      <p className="ap-fine">
        Your day, band, household answers and diary are stored in this browser only. If Gemini is on, the
        routine text is sent to Google's free-tier Gemini API to be read. Turn it off on the Home page to keep
        everything in this tab.
      </p>
      <h2 className="ap-h">Open source</h2>
      <p className="ap-fine">
        <ExternalLink href="https://github.com/swayamsgit/hawa-sahi">
          github.com/swayamsgit/hawa-sahi
        </ExternalLink>
        . Built for PromptWars Challenge 06, Urban Air Quality Assistant. Text font: Atkinson Hyperlegible
        (SIL OFL).
      </p>
    </section>
  );
}
