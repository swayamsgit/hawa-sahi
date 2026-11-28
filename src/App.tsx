import React, { useEffect, useMemo, useState } from 'react';
import { BANDS, SAMPLE, SOURCES, bandFromReading, fmt, homeHacks, parseRoutine, replan, summarize } from './engine';
import type { Activity, Band, Cat, Household, PlanItem } from './engine';
import { PROXY_URL, aiAvailable, explainWithAI, readRoutineWithAI } from './ai';

const CAT_LABEL: Record<Cat, string> = { school: 'School', errand: 'Errand', outdoor: 'Outdoor play or exercise', cook: 'Cooking', clean: 'Cleaning', commute: 'Travel', work: 'Fixed work', worship: 'Puja with incense or coil', other: 'Other' };
const toTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromTime = (s: string) => { const [h, m] = s.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const BAND_COLOR = ['#6FAE9D', '#9CC08A', '#D9C26A', '#D9A56A', '#C2703F', '#8A3B2E'];

function Hero() {
    return <header className="hs-hero">
        <p className="hs-eyebrow">PromptWars 06 · Urban air quality assistant</p>
        <h1 className="hs-title">Hawa <em>Sahi</em></h1>
        <p className="hs-deva" lang="hi">हवा सही</p>
        <p className="hs-tag">Don't just check the air. Replan your day around it.</p>
        <svg className="hs-sky" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
            <polygon fill="#33423f" points="0,60 0,40 40,40 40,26 80,26 80,34 130,34 130,10 175,10 175,30 230,30 230,18 280,18 280,32 330,32 330,6 390,6 390,28 400,28 400,60" />
        </svg>
    </header>;
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
    return <label className="hs-check"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} /><span>{children}</span></label>;
}

function SrcTags({ src }: { src: string[] }) {
    return <>{src.map(s => <a key={s} className="hs-src" href={SOURCES[s].url} target="_blank" rel="noreferrer" title={SOURCES[s].label}>{s}</a>)}</>;
}

function Row({ p, onLock }: { p: PlanItem; onLock: (id: string) => void }) {
    const changed = p.status === 'MOVED' || p.status === 'SWAPPED' || p.status === 'TRIMMED';
    return <div className="hs-row">
        <div className="hs-time">{fmt(p.before.minutes)}</div>
        <div className="hs-before"><span className="hs-label">Before</span>{p.before.text}</div>
        <div className={`hs-after is-${p.status.toLowerCase()}`}>
            <span className="hs-label">After</span>
            <span className={`hs-chip is-${p.status.toLowerCase()}`}>{p.status}</span>
            <div className="hs-after-text">{changed && p.afterMinutes !== p.before.minutes ? `${fmt(p.afterMinutes)} · ` : ''}{p.afterText}</div>
            {p.why && <p className="hs-why">{p.why} <SrcTags src={p.src} /></p>}
            {p.tags.length > 0 && <p className="hs-tags">{p.tags.map(t => <span key={t} className={`hs-tag-${t}`}>{t === 'exposure' ? 'Exposure' : 'Emissions'}</span>)}</p>}
            <button type="button" className="hs-lockbtn" onClick={() => onLock(p.id)}>{p.before.locked ? 'Unlock this' : "I can't change this"}</button>
        </div>
    </div>;
}

export function App() {
    const [text, setText] = useState('');
    const [acts, setActs] = useState<Activity[]>([]);
    const [band, setBand] = useState<Band | null>(null);
    const [reading, setReading] = useState('');
    const [source, setSource] = useState('');
    const [asOf, setAsOf] = useState('');
    const [hh, setHh] = useState<Household>({ vulnerable: false, wfh: false, transit: false, biomass: false });
    const [built, setBuilt] = useState(false);
    const [prov, setProv] = useState<'sample' | 'entered'>('entered');
    const [useAI, setUseAI] = useState(true);
    const [aiOn, setAiOn] = useState(false);
    useEffect(() => { void aiAvailable().then(setAiOn); }, []);
    const [aiNote, setAiNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [rewrites, setRewrites] = useState<Record<string, string>>({});

    const plan = useMemo(() => band ? replan(acts, band, hh).map(p => rewrites[p.id] ? { ...p, why: rewrites[p.id] } : p) : [], [acts, band, hh, rewrites]);
    const sum = summarize(plan);
    const hacks = band ? homeHacks(band, hh) : [];

    const pickReading = (v: string) => { setProv('entered'); setReading(v); const b = bandFromReading(parseFloat(v)); if (b) setBand(b); };
    const sample = () => {
        setText(SAMPLE); setBand(BANDS[4]); setReading(''); setSource(''); setAsOf(''); setProv('sample');
        setHh({ vulnerable: true, wfh: false, transit: true, biomass: false });
    };
    const build = async () => {
        setRewrites({}); setAiNote(''); setBusy(true);
        let list: Activity[] | null = null;
        if (aiOn && useAI) {
            try { list = await readRoutineWithAI(PROXY_URL, text); setAiNote('Routine read by Gemini.'); }
            catch (e) { setAiNote(`${(e as Error).message} Used the built-in reader instead.`); }
        }
        setActs(list ?? parseRoutine(text)); setBuilt(true); setBusy(false);
    };
    const reword = async () => {
        setBusy(true);
        try { const r = await explainWithAI(PROXY_URL, plan, text); setRewrites(r); setAiNote(`Gemini reworded ${Object.keys(r).length} of ${plan.length} explanations. Any rewrite that changed a number was thrown out.`); }
        catch (e) { setAiNote((e as Error).message); }
        setBusy(false);
    };
    const upd = (id: string, patch: Partial<Activity>) => { setRewrites({}); setActs(a => a.map(x => x.id === id ? { ...x, ...patch, guessed: patch.minutes !== undefined ? undefined : x.guessed } : x).sort((p, q) => p.minutes - q.minutes)); };
    const toggleLock = (id: string) => upd(id, { locked: !acts.find(a => a.id === id)?.locked });
    const canBuild = text.trim().length > 3 && band !== null;

    return <div className="hs-app">
        <Hero />
        <main className="hs-main">
            <section className="hs-card hs-intro">
                <p className="hs-kicker">Step 1 · Your day</p>
                <h2 className="hs-h2">Type your day the way you'd say it.</h2>
                <p className="hs-help">English or Hinglish, one thing per line, with a time. Example: <i>5 pm kids ka cricket in the park</i>. Say "can't change" on anything fixed.</p>
                <textarea className="hs-text" value={text} onChange={e => setText(e.target.value)} rows={7} placeholder={'8 am scooter to office\n9 am office, can\'t change\nshaam 5 baje cricket park mein'} aria-label="Your day" />
                <button type="button" className="hs-link" onClick={sample}>Use a sample family day</button>
                <div className="hs-grid2">
                    <div>
                        <p className="hs-label2">Who is at home</p>
                        <Check checked={hh.vulnerable} onChange={v => setHh({ ...hh, vulnerable: v })}>Child under 5, older person, pregnancy, asthma, or a heart or lung condition</Check>
                    </div>
                    <div>
                        <p className="hs-label2">What is possible today</p>
                        <Check checked={hh.wfh} onChange={v => setHh({ ...hh, wfh: v })}>Someone can work from home</Check>
                        <Check checked={hh.transit} onChange={v => setHh({ ...hh, transit: v })}>Metro or bus is available for the commute</Check>
                        <Check checked={hh.biomass} onChange={v => setHh({ ...hh, biomass: v })}>We cook on wood, coal, dung or kerosene</Check>
                    </div>
                </div>
            </section>

            <section className="hs-card">
                <p className="hs-kicker">Step 2 · Today's reading</p>
                <h2 className="hs-h2">Which band is your city in?</h2>
                <p className="hs-help">Copy it from an official source, such as the <a href="https://app.cpcbccr.com/AQI_India/" target="_blank" rel="noreferrer">CPCB AQI page</a> or <a href="https://aqi.delhi.gov.in/health" target="_blank" rel="noreferrer">Delhi AQI</a>. Hawa Sahi never calculates an AQI and never invents one. It also cannot check what you enter, so it shows your entry as yours.</p>
                <div className="hs-bands" role="group" aria-label="National AQI category">
                    {BANDS.map(b => <button key={b.i} type="button" aria-pressed={band?.i === b.i} className={`hs-band${band?.i === b.i ? ' is-on' : ''}`} style={{ ['--bc' as string]: BAND_COLOR[b.i] }} onClick={() => { setBand(b); setReading(''); setProv('entered'); }}>
                        <strong>{b.name}</strong><span>{b.lo}–{b.hi}</span></button>)}
                </div>
                <div className="hs-grid3">
                    <label>Number you copied (optional)<input className="hs-in" inputMode="numeric" value={reading} onChange={e => pickReading(e.target.value)} placeholder="e.g. 363" /></label>
                    <label>Source<input className="hs-in" value={source} onChange={e => setSource(e.target.value)} placeholder="e.g. CPCB, Delhi AQI" /></label>
                    <label>As of<input className="hs-in" value={asOf} onChange={e => setAsOf(e.target.value)} placeholder="e.g. 3 pm, 28 Nov" /></label>
                </div>
                {reading && !bandFromReading(parseFloat(reading)) && <p className="hs-warn">The National AQI runs 0 to 500. Pick a band above instead.</p>}
                <button type="button" className="hs-go" disabled={!canBuild || busy} onClick={() => { void build(); }}>{busy ? 'Working…' : built ? 'Rebuild my day' : 'Rebuild my day'}</button>
                {!canBuild && <p className="hs-help">Add your day and pick a band to continue.</p>}
            </section>

            {built && band && <>
                <section className="hs-card hs-board" aria-live="polite">
                    <p className="hs-kicker">The board · {band.name} day</p>
                    <h2 className="hs-h1">Your day, rebuilt.</h2>
                    <p className="hs-stamp">{prov === 'sample' ? <><b>Illustrative sample: {band.name} day.</b> Not a live reading.</> : <>Band you entered: <b>{band.name}{reading && bandFromReading(parseFloat(reading)) ? ` (${reading})` : ''}</b>{source ? `, from ${source}` : ', source not entered'}{asOf ? `, as of ${asOf}` : ''}. Copied by you from an official source; Hawa Sahi has not verified it.</>}</p>
                    <div className="hs-summary">
                        <div><b>{sum.moved + sum.swapped}</b><span>moved or swapped</span></div>
                        <div><b>{sum.trimmed}</b><span>adjusted</span></div>
                        <div><b>{sum.kept + sum.locked}</b><span>kept as is</span></div>
                        <div><b>{sum.locked}</b><span>locked by you</span></div>
                    </div>
                    <p className="hs-help">{sum.exposure} {sum.exposure === 1 ? 'change is' : 'changes are'} about what you breathe. {sum.emissions} {sum.emissions === 1 ? 'is' : 'are'} about what the family puts out. Staying indoors changes your exposure, not the city's pollution. These are counts of choices, not health scores.</p>
                    {plan.map(p => <Row key={p.id} p={p} onLock={toggleLock} />)}
                    {plan.length === 0 && <p className="hs-help">I couldn't find any activities. Add a time and a line per activity.</p>}
                </section>

                <section className="hs-card">
                    <p className="hs-kicker">How I read your day</p>
                    <h2 className="hs-h2">Fix anything I got wrong.</h2>
                    <p className="hs-help">The board updates as you edit. Lock what can't move and the plan works around it.</p>
                    {acts.map(a => <div className="hs-edit" key={a.id}>
                        <input type="time" className="hs-in" value={toTime(a.minutes)} onChange={e => upd(a.id, { minutes: fromTime(e.target.value) })} aria-label="Time" />
                        <input className="hs-in" value={a.text} onChange={e => upd(a.id, { text: e.target.value })} aria-label="Activity" />
                        <select className="hs-in" value={a.cat} onChange={e => upd(a.id, { cat: e.target.value as Cat })} aria-label="Type">{(Object.keys(CAT_LABEL) as Cat[]).map(c => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}</select>
                        {(a.cat === 'commute') && <select className="hs-in" value={a.mode} onChange={e => upd(a.id, { mode: e.target.value as Activity['mode'] })} aria-label="Travel mode"><option value="two">Two-wheeler</option><option value="car">Car</option><option value="auto">Auto</option><option value="transit">Metro or bus</option><option value="walk">Walk</option><option value="none">Other</option></select>}
                        <Check checked={a.locked} onChange={v => upd(a.id, { locked: v })}>Can't change</Check>
                        <button type="button" className="hs-x" aria-label="Remove" onClick={() => setActs(x => x.filter(y => y.id !== a.id))}>×</button>
                        {a.guessed && <p className="hs-warn">I guessed am or pm here. Check the time.</p>}
                    </div>)}
                    <button type="button" className="hs-link" onClick={() => setActs(x => [...x, { id: `n${Date.now()}`, minutes: 12 * 60, text: 'New activity', cat: 'other', mode: 'none', locked: false }].sort((p, q) => p.minutes - q.minutes))}>Add an activity</button>
                </section>

                <section className="hs-card">
                    <p className="hs-kicker">At home</p>
                    <h2 className="hs-h2">Indoor air, today.</h2>
                    <ul className="hs-list">{hacks.map((h, i) => <li key={i}>{h.text} <SrcTags src={[h.src]} /></li>)}</ul>
                    <p className="hs-fine">General guidance from the sources below, not medical advice. See a doctor if you have symptoms.</p>
                </section>
            </>}

            <section className="hs-card hs-ai">
                <p className="hs-kicker">GenAI mode</p>
                <h2 className="hs-h2">Gemini reads and rewords.</h2>
                <p className="hs-help">Gemini reads messy plans into timed activities and can reword each explanation in your language. It never sets the band, writes numbers, or decides what to change; the advisory rules do. It runs through Hawa Sahi's own server, so no key is needed here. Your routine text is sent to Google's free-tier Gemini API, which may use it to improve Google's products. Leave it off to keep everything in this tab.</p>
                {aiOn ? <Check checked={useAI} onChange={setUseAI}>Use Gemini to read my day</Check> : <p className="hs-stamp" role="status">GenAI mode is off right now. The built-in reader is used and everything else works the same.</p>}
                {built && aiOn && <button type="button" className="hs-go is-quiet" disabled={busy} onClick={() => { void reword(); }}>Reword explanations with Gemini</button>}
                {aiNote && <p className="hs-stamp" role="status">{aiNote}</p>}
            </section>

            <section className="hs-card hs-sources">
                <p className="hs-kicker">Sources and honesty</p>
                <h2 className="hs-h2">What this is built on.</h2>
                <ul className="hs-list">{Object.entries(SOURCES).map(([k, s]) => <li key={k}><span className="hs-src">{k}</span> <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a>. {s.what}</li>)}</ul>
                <p className="hs-fine">The band shown is the one you enter, ideally copied from an official National AQI source. Hawa Sahi cannot verify it. Hawa Sahi does not compute an AQI, forecast one, or convert between scales. The advice follows the advisories above. It does not promise health outcomes or estimate how much any change helps.</p>
            </section>
        </main>
        <footer className="hs-foot"><span>CPCB category ranges</span><span>No invented scores</span><span>Emissions vs exposure</span><span>You lock what can't move</span></footer>
    </div>;
}
