import { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { BAND_COLOR, DEFAULT_ACCENT, NO_BAND_COLOR, TAB_TITLE } from './constants';
import type { SampleDay } from './constants';
import { bandColorVar } from './cssVars';
import { BANDS } from './engine';
import { useAiAvailable } from './hooks/useAiAvailable';
import { useBandEntry } from './hooks/useBandEntry';
import { useDay } from './hooks/useDay';
import { useDiary } from './hooks/useDiary';
import { useLiveAir } from './hooks/useLiveAir';
import { useNavigation } from './hooks/useNavigation';
import { usePlanner } from './hooks/usePlanner';
import { AboutScreen } from './screens/AboutScreen';
import { AirScreen } from './screens/AirScreen';
import { BandsScreen } from './screens/BandsScreen';
import { DayScreen } from './screens/DayScreen';
import { DiaryScreen } from './screens/DiaryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { NowScreen } from './screens/NowScreen';
import { PlanScreen } from './screens/PlanScreen';

/** Moves keyboard focus to the main region, for the skip link. */
function skipToMain(e: React.MouseEvent) {
  e.preventDefault();
  const main = document.getElementById('main');
  main?.focus();
  main?.scrollIntoView();
}

export function App() {
  const nav = useNavigation();
  const { tab, go } = nav;
  const day = useDay();
  const { text, band } = day;
  const entry = useBandEntry(day.setBand);
  const air = useLiveAir();
  const diary = useDiary();
  const aiOn = useAiAvailable();
  const [useAI, setUseAI] = useState(true);
  const [doneTips, setDoneTips] = useState<Record<number, boolean>>({});
  const planner = usePlanner({ text, band, hh: day.hh, useGemini: aiOn && useAI });

  const hasText = text.trim().length > 3;
  const canBuild = hasText && band !== null;

  const loadSample = (sample: SampleDay) => {
    day.setText(sample.text);
    day.setBand(BANDS[sample.band]);
    entry.markSample();
    day.setHh(sample.household);
  };

  const build = async () => {
    await planner.build();
    go('plan');
  };

  const startOver = () => {
    day.setText('');
    day.setBand(null);
    entry.setReading('');
    planner.reset();
    setDoneTips({});
    go('day');
  };

  const toggleTip = (index: number) => setDoneTips((done) => ({ ...done, [index]: !done[index] }));
  const useBand = (b: (typeof BANDS)[number]) => {
    entry.chooseBand(b);
    go(hasText ? 'air' : 'day');
  };

  return (
    <div className="ap" style={bandColorVar(band ? BAND_COLOR[band.i] : DEFAULT_ACCENT)}>
      <a className="skip-link" href="#main" onClick={skipToMain}>
        Skip to main content
      </a>
      <Sidebar
        band={band}
        sample={entry.prov === 'sample'}
        tab={tab}
        planBuilt={planner.built}
        more={nav.more}
        onMore={nav.setMore}
        onGo={go}
      />
      <main className="ap-main" id="main" tabIndex={-1}>
        <header className="ap-bar">
          <h1 ref={nav.titleRef} tabIndex={-1}>
            {TAB_TITLE[tab]}
          </h1>
          <button
            type="button"
            className="ap-chip"
            onClick={() => go('air')}
            style={bandColorVar(band ? BAND_COLOR[band.i] : NO_BAND_COLOR)}
          >
            <i />
            {band ? band.name : 'Set band'}
          </button>
        </header>

        {tab === 'day' && (
          <DayScreen
            text={text}
            onText={day.setText}
            hh={day.hh}
            onHousehold={day.setHh}
            band={band}
            onSample={loadSample}
            onNext={() => go('air')}
          />
        )}
        {tab === 'now' && <NowScreen air={air} />}
        {tab === 'air' && (
          <AirScreen
            band={band}
            entry={entry}
            canBuild={canBuild}
            busy={planner.busy}
            built={planner.built}
            onBuild={() => void build()}
          />
        )}
        {tab === 'plan' && (
          <PlanScreen
            band={band}
            entry={entry}
            planner={planner}
            diary={diary}
            aiOn={aiOn}
            canBuild={canBuild}
            hasText={hasText}
            onBuild={() => void build()}
            onGo={go}
            onStartOver={startOver}
          />
        )}
        {tab === 'bands' && <BandsScreen band={band} onUse={useBand} />}
        {tab === 'diary' && <DiaryScreen diary={diary} />}
        {tab === 'about' && <AboutScreen band={band} />}
        {tab === 'home' && (
          <HomeScreen
            ready={planner.built && band !== null}
            hacks={planner.hacks}
            done={doneTips}
            onToggleTip={toggleTip}
            aiOn={aiOn}
            useAI={useAI}
            onUseAI={setUseAI}
          />
        )}
      </main>
    </div>
  );
}
