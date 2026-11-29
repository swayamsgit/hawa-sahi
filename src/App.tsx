import React, { useEffect, useMemo, useState } from 'react';
import { BANDS, SAMPLE, SOURCES, bandFromReading, fmt, homeHacks, parseRoutine, replan, summarize } from './engine';
import type { Activity, Band, Cat, Household, PlanItem } from './engine';
import { PROXY_URL, aiAvailable, explainWithAI, readRoutineWithAI } from './ai';

const CAT_LABEL: Record<Cat, string> = { school: 'School', errand: 'Errand', outdoor: 'Outdoor play or exercise', cook: 'Cooking', clean: 'Cleaning', commute: 'Travel', work: 'Fixed work', worship: 'Puja with incense or coil', other: 'Other' };
const toTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromTime = (s: string) => { const [h, m] = s.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const CAT_ICON: Record<Cat, string> = { school: 'Sc', errand: 'Er', outdoor: 'Ou', cook: 'Ck', clean: 'Cl', commute: 'Tr', work: 'Wk', worship: 'Pj', other: '··' };
const ICON_D: Record<Cat, string> = {
    school: 'M4 8l8-4 8 4-8 4zM7 10.5V15c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5',
    errand: 'M5 7h14l-1.5 10h-11zM9 7a3 3 0 0 1 6 0',
    outdoor: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M3 12h18',
    cook: 'M5 11h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM9 4c0 2-1 2-1 4M13 4c0 2-1 2-1 4M17 4c0 2-1 2-1 4',
    clean: 'M14 3l4 4-9 9-5 1 1-5zM13 8l3 3',
    commute: 'M6 17a2.5 2.5 0 1 0 0 .1M18 17a2.5 2.5 0 1 0 0 .1M8.5 17h7M6 14l2-5h5l3 5M13 9l-1-3h-2',
    work: 'M4 8h16v11H4zM9 8V5h6v3',
    worship: 'M12 3c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7zM6 20h12',
    other: 'M12 5v14M5 12h14',
};
const HINGLISH = ['Aaj hawa saaf hai. Bindaas nikalo.', 'Hawa theek hai. Bas dhyaan rakhna.', 'Thodi bhaari hawa. Sensitive logon ka khayal rakho.', 'Hawa kharab hai. Bahar ka plan halka karo.', 'Bahut kharab hawa. Bachchon aur buzurgon ko andar rakho.', 'Severe hawa. Jitna ho sake ghar ke andar raho.'];
const BAND_NOTE = ['Air is clean. Go about your day.', 'Fine for most. Very sensitive people may feel it.', 'Breathing trouble for people with lung, heart or asthma conditions.', 'Most people may feel discomfort on long exposure.', 'Respiratory illness on prolonged exposure. Cut outdoor time.', 'Affects healthy people too. Stay indoors where you can.'];
const BAND_COLOR = ['#6FAE9D', '#9CC08A', '#D9C26A', '#D9A56A', '#C2703F', '#8A3B2E'];

async function copyText(t: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(t); return true; } catch { /* fall back */ }
    try { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch { return false; }
}

function Ring({ band, sample }: { band: Band | null; sample: boolean }) {
    const r = 54, C = 2 * Math.PI * r, seg = C / 6;
    return <div className="ap-ring" role="img" aria-label={band ? `${band.name}, AQI ${band.lo} to ${band.hi}` : 'No band picked'}>
        <svg viewBox="0 0 140 140">
            <g transform="rotate(-90 70 70)">
                {BANDS.map(b => <circle key={b.i} cx="70" cy="70" r={r} fill="none" stroke={BAND_COLOR[b.i]} strokeWidth={band?.i === b.i ? 16 : 10} strokeDasharray={`${seg - 5} ${C - seg + 5}`} strokeDashoffset={-b.i * seg} opacity={!band || band.i === b.i ? 1 : .3} style={{ transition: 'all .35s' }} />)}
            </g>
        </svg>
        <div className="ap-ring-c"><b>{band ? band.name : 'No band'}</b><span>{band ? `AQI ${band.lo} to ${band.hi}` : 'Pick one in Air'}</span><em>{band ? (sample ? 'sample, not live' : 'your pick, unverified') : ''}</em></div>
    </div>;
}

function Mascot({ i }: { i: number | null }) {
    const lvl = i ?? 1;
    const mouth = lvl <= 1 ? 'M20 33q6 6 12 0' : lvl === 2 ? 'M21 35h10' : 'M20 36q6-5 12 0';
    return <svg className="ap-mascot" viewBox="0 0 52 48" width="48" height="44" aria-hidden="true">
        <path d="M14 38a10 10 0 0 1-1-20 12 12 0 0 1 23-3 11 11 0 0 1 3 22z" fill="#fff" stroke="#0f1f1b" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="21" cy="26" r="2" fill="#0f1f1b" /><circle cx="31" cy="26" r="2" fill="#0f1f1b" />
        {lvl >= 5 ? <rect x="17" y="30" width="18" height="9" rx="4" fill="#9fd0c2" stroke="#0f1f1b" strokeWidth="2" /> : <path d={mouth} fill="none" stroke="#0f1f1b" strokeWidth="2" strokeLinecap="round" />}
    </svg>;
}

function Timeline({ plan }: { plan: PlanItem[] }) {
    if (!plan.length) return null;
    const lo = 5 * 60, hi = 24 * 60, pos = (m: number) => Math.min(100, Math.max(0, (m - lo) / (hi - lo) * 100));
    return <div className="hs-tl" role="group" aria-label="Your day on one line">
        <p className="hs-tl-title">Your day at a glance</p>
        {plan.map(p => {
            const moved = p.afterMinutes !== p.before.minutes && p.status !== 'KEPT' && p.status !== 'LOCKED';
            const a = pos(p.before.minutes), z = pos(p.afterMinutes);
            return <div className="hs-tl-row" key={p.id}>
                <span className="hs-tl-name">{p.before.text}</span>
                <div className="hs-tl-track">
                    {moved && <span className="hs-tl-line" style={{ left: Math.min(a, z) + '%', width: Math.abs(z - a) + '%' }} />}
                    <span className="hs-dot is-before" style={{ left: a + '%' }} />
                    {moved && <span className="hs-dot is-after" style={{ left: z + '%' }} />}
                </div>
                <span className="hs-tl-when">{moved ? `${fmt(p.before.minutes)} → ${fmt(p.afterMinutes)}` : `${fmt(p.before.minutes)} · ${p.status === 'LOCKED' ? 'locked' : p.status === 'KEPT' ? 'kept' : 'same time, adjusted'}`}</span>
            </div>;
        })}
        <div className="hs-tl-scale"><span>5 am</span><span>11 am</span><span>5 pm</span><span>11 pm</span></div>
        <p className="hs-tl-key"><i className="k-b" /> original time <i className="k-a" /> new time</p>
    </div>;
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
        <div className="hs-time"><svg className="hs-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON_D[p.before.cat]} /></svg>{fmt(p.before.minutes)}</div>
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

type Tab = 'day' | 'now' | 'air' | 'plan' | 'home' | 'bands' | 'diary' | 'about';
const Wind = () => <span className="hs-wind" aria-hidden="true"><i /><i /><i /><i /></span>;
const WMO: Record<number, string> = { 0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Rain showers', 81: 'Rain showers', 82: 'Violent showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail' };
const usCat = (n: number) => n <= 50 ? ['Good', 0] : n <= 100 ? ['Moderate', 2] : n <= 150 ? ['Unhealthy for sensitive groups', 3] : n <= 200 ? ['Unhealthy', 4] : n <= 300 ? ['Very unhealthy', 4] : ['Hazardous', 5];
interface Place { name: string; admin1?: string; country?: string; latitude: number; longitude: number }
interface Live { place: string; at: string; aqi: number | null; pm25: number | null; pm10: number | null; temp: number | null; feels: number | null; hum: number | null; wind: number | null; code: number | null; hours: { t: string; v: number }[] }
const SAMPLES: { l: string; t: string; b: number; h: Household }[] = [
    { l: 'School-run day', t: '7 am bachchon ko school chhodna scooter se\n9 am office, can\'t change\n1 pm lunch cooking\n4 pm kids ka football ground mein\n6 pm sabzi aur chemist\n8 pm dinner banana', b: 3, h: { vulnerable: true, wfh: false, transit: false, biomass: false } },
    { l: 'Work-from-home day', t: '8 am jhadu pocha\n10 am work from home, can\'t change\n1 pm lunch cooking\n5:30 pm evening walk park mein\n7 pm dinner banana', b: 4, h: { vulnerable: false, wfh: true, transit: false, biomass: false } },
];
interface Entry { d: string; band: number; changed: number; kept: number; locked: number }
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function planText(band: Band, plan: PlanItem[]) { return `Hawa Sahi plan (${band.name} day)\n` + plan.map(p => `${fmt(p.before.minutes)} ${p.before.text} -> ${p.status === 'KEPT' || p.status === 'LOCKED' ? p.status.toLowerCase() : fmt(p.afterMinutes) + ' ' + p.afterText}`).join('\n'); }
function buildIcs(band: Band, plan: PlanItem[]) {
    const day = todayStr().replace(/-/g, ''), t = (m: number) => `${day}T${String(Math.floor(m / 60) % 24).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
    const esc = (x: string) => x.replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
    const ev = plan.map((p, i) => { const keep = p.status === 'KEPT' || p.status === 'LOCKED'; const m = keep ? p.before.minutes : p.afterMinutes; const title = keep ? p.before.text : p.afterText;
        return ['BEGIN:VEVENT', `UID:hawa-${day}-${i}@hawa-sahi`, `DTSTAMP:${day}T000000Z`, `DTSTART:${t(m)}`, `DTEND:${t(m + 30)}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(`Hawa Sahi, ${band.name} day. ${p.why || ''}`)}`, 'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:Hawa Sahi', 'END:VALARM', 'END:VEVENT'].join('\r\n'); });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hawa Sahi//EN', ...ev, 'END:VCALENDAR'].join('\r\n');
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
    useEffect(() => { try { const v = JSON.parse(localStorage.getItem('hs-day') || 'null'); if (v?.text) { setText(v.text); if (v.band != null) setBand(BANDS[v.band]); if (v.hh) setHh(v.hh); } } catch { /* ignore */ } }, []);
    useEffect(() => { try { localStorage.setItem('hs-day', JSON.stringify({ text, band: band?.i ?? null, hh })); } catch { /* ignore */ } }, [text, band, hh]);
    const [diary, setDiary] = useState<Entry[]>([]);
    useEffect(() => { try { setDiary(JSON.parse(localStorage.getItem('hs-diary') || '[]')); } catch { /* ignore */ } }, []);
    const saveDiary = (d: Entry[]) => { setDiary(d); try { localStorage.setItem('hs-diary', JSON.stringify(d)); } catch { /* ignore */ } };
    const [city, setCity] = useState(() => { try { return localStorage.getItem('hs-city') || ''; } catch { return ''; } });
    const [live, setLive] = useState<Live | null>(null);
    const [liveErr, setLiveErr] = useState('');
    const [liveBusy, setLiveBusy] = useState(false);
    const [choices, setChoices] = useState<Place[]>([]);
    const loadPlace = async (pl: Place) => {
        setChoices(c => c);
        setLiveBusy(true); setLiveErr('');
        try {
            const q = `latitude=${pl.latitude}&longitude=${pl.longitude}&timezone=auto`;
            const [aq, wx] = await Promise.all([
                fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=us_aqi,pm2_5,pm10&hourly=us_aqi&forecast_days=2`).then(r => r.json()),
                fetch(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m`).then(r => r.json()),
            ]);
            if (!aq.current && !wx.current) throw new Error('No data came back for this place.');
            const c = aq.current || {}, w = wx.current || {};
            const ht: string[] = aq.hourly?.time || [], hv: (number | null)[] = aq.hourly?.us_aqi || [];
            const from = Math.max(0, ht.findIndex(x => x >= (c.time || '').slice(0, 13)));
            const hours = ht.slice(from, from + 24).map((t, i) => ({ t, v: hv[from + i] as number })).filter(x => x.v != null);
            setLive({ place: [pl.name, pl.admin1, pl.country].filter(Boolean).join(', '), at: w.time || c.time || '', aqi: c.us_aqi ?? null, pm25: c.pm2_5 ?? null, pm10: c.pm10 ?? null, temp: w.temperature_2m ?? null, feels: w.apparent_temperature ?? null, hum: w.relative_humidity_2m ?? null, wind: w.wind_speed_10m ?? null, code: w.weather_code ?? null, hours });
            if (!pl.name.startsWith('Your location')) { try { localStorage.setItem('hs-city', pl.name); } catch { /* ignore */ } }
        } catch (e) { setLive(null); setLiveErr(`Could not load live data (${(e as Error).message}). Check your connection and try again.`); }
        setLiveBusy(false);
    };
    const findCity = async (name = city) => {
        if (name.trim().length < 2) return;
        setLiveBusy(true); setLiveErr(''); setChoices([]);
        try {
            const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name.trim())}&count=5&language=en`).then(x => x.json());
            const list: Place[] = r.results || [];
            if (!list.length) { setLive(null); setLiveErr('No place found with that name.'); setLiveBusy(false); return; }
            await loadPlace(list[0]); setChoices(list.slice(1));
        } catch (e) { setLiveErr(`Could not search (${(e as Error).message}).`); setLiveBusy(false); }
    };
    const myLoc = () => {
        if (!navigator.geolocation) { setLiveErr('Location is not available in this browser.'); return; }
        setLiveBusy(true); setLiveErr('');
        navigator.geolocation.getCurrentPosition(p => { void loadPlace({ name: `Your location (${p.coords.latitude.toFixed(2)}, ${p.coords.longitude.toFixed(2)})`, latitude: p.coords.latitude, longitude: p.coords.longitude }); }, () => { setLiveErr('Location permission was not given. Type a city instead.'); setLiveBusy(false); }, { timeout: 10000 });
    };
    const autoRef = React.useRef(false);
    useEffect(() => {
        if (autoRef.current || live) return;
        autoRef.current = true;
        const saved = city.trim().length > 1;
        if (!navigator.geolocation) { if (saved) void findCity(); return; }
        setLiveBusy(true); setLiveErr('');
        navigator.geolocation.getCurrentPosition(
            p => { void loadPlace({ name: `Your location (${p.coords.latitude.toFixed(2)}, ${p.coords.longitude.toFixed(2)})`, latitude: p.coords.latitude, longitude: p.coords.longitude }); },
            () => { setLiveBusy(false); if (saved) { void findCity(); } else { setLiveErr('Location is off or was not allowed, so type a city below.'); } },
            { timeout: 10000, maximumAge: 600000 });
    });
    const [done, setDone] = useState<Record<number, boolean>>({});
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
        setActs(list ?? parseRoutine(text)); setBuilt(true); setBusy(false); setTab('plan'); window.scrollTo(0, 0);
    };
    const reword = async () => {
        setBusy(true);
        try { const r = await explainWithAI(PROXY_URL, plan, text); setRewrites(r); setAiNote(`Gemini reworded ${Object.keys(r).length} of ${plan.length} explanations. Any rewrite that changed a number was thrown out.`); }
        catch (e) { setAiNote((e as Error).message); }
        setBusy(false);
    };
    const upd = (id: string, patch: Partial<Activity>) => { setRewrites({}); setActs(a => a.map(x => x.id === id ? { ...x, ...patch, guessed: patch.minutes !== undefined ? undefined : x.guessed } : x).sort((p, q) => p.minutes - q.minutes)); };
    const toggleLock = (id: string) => upd(id, { locked: !acts.find(a => a.id === id)?.locked });
    const [tab, setTab] = useState<Tab>('day');
    const canBuild = text.trim().length > 3 && band !== null;

    const TABS: { k: typeof tab; l: string; d: string }[] = [{ k: 'day', l: 'Day', d: 'M4 6h16M4 12h16M4 18h10' }, { k: 'now', l: 'Now', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' }, { k: 'air', l: 'Air', d: 'M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7' }, { k: 'plan', l: 'Plan', d: 'M5 12l4 4 10-10' }, { k: 'home', l: 'Home', d: 'M4 11l8-7 8 7v9H4z' }, { k: 'bands', l: 'Bands', d: 'M5 20V10M10 20V5M15 20v-8M20 20V8' }, { k: 'diary', l: 'Diary', d: 'M6 3h12v18H6zM9 8h6M9 12h6' }, { k: 'about', l: 'About', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.5' }];
    const [more, setMore] = useState(false);
    const go = (k: typeof tab) => { setTab(k); setMore(false); window.scrollTo(0, 0); };
    const titles = { day: 'Your day', now: 'City right now', air: "Today's air", plan: 'Your plan', home: 'At home', bands: 'Know the bands', diary: 'My air diary', about: 'About Hawa Sahi' };
    return <div className="ap" style={{ ['--bc' as string]: band ? BAND_COLOR[band.i] : '#8fbfb0' }}>
        <aside className="ap-side">
            <div className="ap-brand"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7" /></svg><span>Hawa Sahi</span><i lang="hi">हवा सही</i></div>
            <Ring band={band} sample={prov === 'sample'} />
            <nav className="ap-nav" aria-label="Sections">
                {TABS.map(t => <button key={t.k} type="button" className={`${tab === t.k ? 'on' : ''}${['home', 'bands', 'diary', 'about'].includes(t.k) ? ' sec' : ''}`} aria-current={tab === t.k ? 'page' : undefined} onClick={() => go(t.k)}>
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.d} /></svg><span>{t.l}</span>{t.k === 'plan' && built && <u />}</button>)}
                <button type="button" className={`more${['home', 'bands', 'diary', 'about'].includes(tab) ? ' on' : ''}`} aria-expanded={more} onClick={() => setMore(m => !m)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" /></svg><span>More</span></button>
            </nav>
            {more && <div className="ap-more" role="menu" onClick={() => setMore(false)}><div className="ap-sheet" onClick={e => e.stopPropagation()}>{TABS.filter(t => ['home', 'bands', 'diary', 'about'].includes(t.k)).map(t => <button key={t.k} type="button" role="menuitem" className={tab === t.k ? 'on' : ''} onClick={() => go(t.k)}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.d} /></svg>{t.l}</button>)}</div></div>}
            <svg className="ap-sky" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true"><polygon fill="#0a2a26" opacity=".55" points="0,70 0,40 25,40 25,26 55,26 55,38 90,38 90,18 120,18 120,34 165,34 165,22 200,22 200,36 235,36 235,12 270,12 270,32 300,32 300,70" /><polygon fill="#06201c" points="0,70 0,52 30,52 30,42 60,42 60,50 100,50 100,32 135,32 135,48 175,48 175,38 210,38 210,50 250,50 250,28 285,28 285,46 300,46 300,70" /><g fill="#ffd89a" opacity=".8"><rect x="104" y="38" width="3" height="3" /><rect x="116" y="38" width="3" height="3" /><rect x="254" y="34" width="3" height="3" /><rect x="264" y="40" width="3" height="3" /><rect x="180" y="44" width="3" height="3" /><rect x="34" y="47" width="3" height="3" /></g></svg>
            <p className="ap-tag">Don't just check the air. Replan your day around it.</p>
        </aside>
        <div className="ap-main">
            <header className="ap-bar"><h1>{titles[tab]}</h1><button type="button" className="ap-chip" onClick={() => go('air')} style={{ ['--bc' as string]: band ? BAND_COLOR[band.i] : '#cfd8d3' }}><i />{band ? band.name : 'Set band'}</button></header>

            {tab === 'day' && <section className="ap-sec">
                <p className="ap-hi"><Mascot i={band ? band.i : null} /><span><b>Namaste, main Hawa.</b> Aaj ka din batao, hawa ke hisaab se badal denge.</span></p>
                <p className="ap-lead">Type your day the way you'd say it. English or Hinglish, one thing per line, with a time. Say "can't change" on anything fixed.</p>
                <textarea className="ap-text" value={text} onChange={e => setText(e.target.value)} rows={8} placeholder={'8 am scooter to office\n9 am office, can\'t change\nshaam 5 baje cricket park mein'} aria-label="Your day" />
                <button type="button" className="ap-ghost" onClick={sample}>Use a sample family day</button>
                {SAMPLES.map(x => <button key={x.l} type="button" className="ap-ghost" onClick={() => { setText(x.t.replace(/\\n/g, '\n')); setBand(BANDS[x.b]); setReading(''); setSource(''); setAsOf(''); setProv('sample'); setHh(x.h); }}>{x.l}</button>)}
                <h2 className="ap-h">Who is at home</h2>
                <Check checked={hh.vulnerable} onChange={v => setHh({ ...hh, vulnerable: v })}>Child under 5, older person, pregnancy, asthma, or a heart or lung condition</Check>
                <h2 className="ap-h">What is possible today</h2>
                <Check checked={hh.wfh} onChange={v => setHh({ ...hh, wfh: v })}>Someone can work from home</Check>
                <Check checked={hh.transit} onChange={v => setHh({ ...hh, transit: v })}>Metro or bus is available for the commute</Check>
                <Check checked={hh.biomass} onChange={v => setHh({ ...hh, biomass: v })}>We cook on wood, coal, dung or kerosene</Check>
                <button type="button" className="ap-cta" disabled={text.trim().length <= 3} onClick={() => go('air')}>Next: today's air</button>
            </section>}

            {tab === 'now' && <section className="ap-sec" aria-live="polite">
                <p className="ap-hi"><Mascot i={live?.aqi != null ? Number(usCat(live.aqi)[1]) : null} /><span><b>Abhi ki hawa.</b> Shehar ka naam likho, abhi ka mausam aur hawa dekho.</span></p>
                <div className="hs-cityrow"><input className="ap-in" value={city} onChange={e => setCity(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void findCity(); }} placeholder="City, e.g. Delhi, Bhubaneswar" aria-label="City" /><button type="button" className="ap-cta" style={{ width: 'auto', padding: '0 22px', margin: 0 }} disabled={liveBusy || city.trim().length < 2} onClick={() => { void findCity(); }}>{liveBusy ? <><Wind />Looking…</> : 'Check now'}</button><button type="button" className="ap-ghost" disabled={liveBusy} onClick={myLoc}>Use my location</button></div>
                
                {liveErr && <p className="ap-warn" role="alert">{liveErr}</p>}
                {live && <>
                    <p className="ap-stamp"><b>{live.place}</b>. Local time of data: {live.at.replace('T', ' ')}.</p>
                    {live.place.startsWith('Your location') && <p className="ap-stamp">Picked from your device location, rounded to about 1 km. Wrong spot? Type a different city above.</p>}
                    <div className="hs-now">
                        {live.aqi != null && <div className="big" style={{ ['--bc' as string]: BAND_COLOR[Number(usCat(live.aqi)[1])] }}><b>US AQI {Math.round(live.aqi)}</b><span>{usCat(live.aqi)[0]} on the US EPA scale. PM2.5 {live.pm25 ?? '-'} µg/m³, PM10 {live.pm10 ?? '-'} µg/m³.</span></div>}
                        {live.temp != null && <div><b>{Math.round(live.temp)}°C</b><span>Temperature{live.feels != null ? `, feels like ${Math.round(live.feels)}°C` : ''}</span></div>}
                        {live.code != null && <div><b style={{ fontSize: 20 }}>{WMO[live.code] || 'Weather code ' + live.code}</b><span>Sky now</span></div>}
                        {live.hum != null && <div><b>{Math.round(live.hum)}%</b><span>Humidity</span></div>}
                        {live.wind != null && <div><b>{Math.round(live.wind)} km/h</b><span>Wind at 10 m</span></div>}
                    </div>
                    {live.hours.length > 3 && (() => { const mx = Math.max(...live.hours.map(h => h.v), 1); const lo = live.hours.reduce((m, h) => h.v < m.v ? h : m), hi = live.hours.reduce((m, h) => h.v > m.v ? h : m); const hh12 = (t: string) => fmt(parseInt(t.slice(11, 13), 10) * 60);
                        return <div className="hs-hours"><p className="hs-tl-title" style={{ color: 'var(--acc2)' }}>Next 24 hours, modelled US AQI</p>
                            <div className="hs-bars" role="img" aria-label={`Modelled US AQI for the next 24 hours. Lowest ${Math.round(lo.v)} at ${hh12(lo.t)}, highest ${Math.round(hi.v)} at ${hh12(hi.t)}.`}>{live.hours.map(h => <span key={h.t} title={`${hh12(h.t)}: ${Math.round(h.v)}`} style={{ height: Math.max(6, h.v / mx * 100) + '%', background: BAND_COLOR[Number(usCat(h.v)[1])], outline: h === lo ? '2px solid #0f1f1b' : undefined }} />)}</div>
                            <div className="hs-tl-scale"><span>{hh12(live.hours[0].t)}</span><span>{hh12(live.hours[Math.floor(live.hours.length / 2)].t)}</span><span>{hh12(live.hours[live.hours.length - 1].t)}</span></div>
                            <p className="ap-fine">Lowest modelled hour: <b>{hh12(lo.t)}</b> (US AQI {Math.round(lo.v)}). Highest: <b>{hh12(hi.t)}</b> ({Math.round(hi.v)}). A model forecast, not a promise; use it as a rough guide for when to schedule outdoor errands.</p></div>; })()}
                    <p className="ap-fine"><b>Read this first.</b> The air number is a computer-model estimate (CAMS atmospheric model, via Open-Meteo), for a grid cell around the place, on the <b>US AQI</b> scale. It is not a station reading and not India's CPCB National AQI, so it can differ from the band on the CPCB or Delhi AQI page. Hawa Sahi does not convert it. For your plan, pick the band from an official source on the Air tab. Weather is a model analysis too.</p>
                </>}
                {choices.length > 0 && <div style={{ marginTop: 10 }}><p className="ap-fine">Not the right place? Try another match:</p>{choices.map(c => <button key={`${c.latitude},${c.longitude}`} type="button" className="ap-ghost" onClick={() => { void loadPlace(c); }}>{[c.name, c.admin1, c.country].filter(Boolean).join(', ')}</button>)}</div>}
                {!live && !liveBusy && !liveErr && <p className="ap-fine">Nothing is loaded yet. Your city name stays on this device.</p>}
                <p className="ap-fine">Data: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0, free non-commercial use), air quality from Copernicus CAMS. Official India readings: <a href="https://app.cpcbccr.com/AQI_India/" target="_blank" rel="noreferrer">CPCB AQI page</a>.</p>
            </section>}

            {tab === 'air' && <section className="ap-sec">
                <p className="ap-hi"><Mascot i={band ? band.i : null} /><span><b>{band ? HINGLISH[band.i] : 'Aaj ki hawa kaisi hai?'}</b> Official source se band copy karo.</span></p>
                <p className="ap-lead">Copy today's band from an official source, such as the <a href="https://app.cpcbccr.com/AQI_India/" target="_blank" rel="noreferrer">CPCB AQI page</a> or <a href="https://aqi.delhi.gov.in/health" target="_blank" rel="noreferrer">Delhi AQI</a>. Hawa Sahi never calculates or invents an AQI and cannot check what you enter.</p>
                <div className="ap-bands" role="group" aria-label="National AQI category">
                    {BANDS.map(b => <button key={b.i} type="button" aria-pressed={band?.i === b.i} className={band?.i === b.i ? 'on' : ''} style={{ ['--bc' as string]: BAND_COLOR[b.i] }} onClick={() => { setBand(b); setReading(''); setProv('entered'); }}><i /><strong>{b.name}</strong><span>{b.lo}-{b.hi}</span></button>)}
                </div>
                {band && <p className="ap-note"><b>{band.name}.</b> {BAND_NOTE[band.i]}</p>}
                <div className="ap-fields">
                    <label>Number you copied (optional)<input className="ap-in" inputMode="numeric" value={reading} onChange={e => pickReading(e.target.value)} placeholder="e.g. 363" /></label>
                    <label>Source<input className="ap-in" value={source} onChange={e => setSource(e.target.value)} placeholder="e.g. CPCB, Delhi AQI" /></label>
                    <label>As of<input className="ap-in" value={asOf} onChange={e => setAsOf(e.target.value)} placeholder="e.g. 3 pm, 28 Nov" /></label>
                </div>
                {reading && !bandFromReading(parseFloat(reading)) && <p className="ap-warn">The National AQI runs 0 to 500. Pick a band above instead.</p>}
                <button type="button" className="ap-cta" disabled={!canBuild || busy} onClick={() => { void build(); }}>{busy ? <><Wind />Working…</> : built ? 'Rebuild my day' : 'Build my plan'}</button>
                {!canBuild && <p className="ap-fine">Add your day and pick a band to continue.</p>}
            </section>}

            {tab === 'plan' && (built && band ? <section className="ap-sec" aria-live="polite">
                <p className="ap-hi"><Mascot i={band.i} /><span><b>{HINGLISH[band.i]}</b> Maine tumhara din dobara bana diya.</span></p>
                <p className="ap-stamp">{prov === 'sample' ? <><b>Illustrative sample: {band.name} day.</b> Not a live reading.</> : <>Band you entered: <b>{band.name}{reading && bandFromReading(parseFloat(reading)) ? ` (${reading})` : ''}</b>{source ? `, from ${source}` : ', source not entered'}{asOf ? `, as of ${asOf}` : ''}. Copied by you from an official source; Hawa Sahi has not verified it.</>}</p>
                <div className="ap-stats">
                    <div><b>{sum.moved + sum.swapped}</b><span>moved or swapped</span></div>
                    <div><b>{sum.trimmed}</b><span>adjusted</span></div>
                    <div><b>{sum.kept + sum.locked}</b><span>kept as is</span></div>
                    <div><b>{sum.locked}</b><span>locked by you</span></div>
                </div>
                <p className="ap-fine">{sum.exposure} {sum.exposure === 1 ? 'change is' : 'changes are'} about what you breathe. {sum.emissions} {sum.emissions === 1 ? 'is' : 'are'} about what the family puts out. Staying indoors changes your exposure, not the city's pollution. Counts of choices, not health scores.</p>
                <Timeline plan={plan} />
                <div className="ap-actions"><button type="button" className="ap-ghost" onClick={() => { const t = plan.map(p => `${fmt(p.before.minutes)} ${p.before.text} -> ${p.status === 'KEPT' || p.status === 'LOCKED' ? p.status.toLowerCase() : fmt(p.afterMinutes) + ' ' + p.afterText}`).join('\n'); void copyText(`Hawa Sahi plan (${band.name} day)\n${t}`).then(ok => setAiNote(ok ? 'Plan copied. Paste it into WhatsApp.' : 'Could not copy. Use Print instead.')); }}>Copy plan</button><button type="button" className="ap-ghost" onClick={() => { const t = `Hawa Sahi plan (${band.name} day)\n` + plan.map(p => `${fmt(p.before.minutes)} ${p.before.text} -> ${p.status === 'KEPT' || p.status === 'LOCKED' ? p.status.toLowerCase() : fmt(p.afterMinutes) + ' ' + p.afterText}`).join('\n'); if (navigator.share) void navigator.share({ title: 'Hawa Sahi plan', text: t }).catch(() => undefined); else void copyText(t).then(ok => setAiNote(ok ? 'Plan copied. Paste it into WhatsApp.' : 'Could not share.')); }}>Share</button><button type="button" className="ap-ghost" onClick={() => { window.open('https://wa.me/?text=' + encodeURIComponent(planText(band, plan)), '_blank', 'noopener'); }}>WhatsApp</button><button type="button" className="ap-ghost" onClick={() => { const u = URL.createObjectURL(new Blob([buildIcs(band, plan)], { type: 'text/calendar' })); const l = document.createElement('a'); l.href = u; l.download = 'hawa-sahi-plan.ics'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); setAiNote('Calendar file downloaded. Open it to add today\'s plan with 10-minute reminders.'); }}>Add to calendar</button><button type="button" className="ap-ghost" onClick={() => { const e: Entry = { d: todayStr(), band: band.i, changed: sum.moved + sum.swapped + sum.trimmed, kept: sum.kept, locked: sum.locked }; saveDiary([e, ...diary.filter(x => x.d !== e.d)].slice(0, 60)); setAiNote('Saved to your diary on this device.'); }}>Save to diary</button><button type="button" className="ap-ghost" onClick={() => window.print()}>Print</button><button type="button" className="ap-ghost" onClick={() => { setText(''); setBand(null); setReading(''); setActs([]); setBuilt(false); setDone({}); setAiNote(''); go('day'); }}>Start over</button>{aiOn && <button type="button" className="ap-ghost" disabled={busy} onClick={() => { void reword(); }}>Reword with Gemini</button>}</div>
                {aiNote && <p className="ap-stamp" role="status">{aiNote}</p>}
                <div className="ap-rows">{plan.map(p => <Row key={p.id} p={p} onLock={toggleLock} />)}</div>
                {plan.length === 0 && <p className="ap-fine">I couldn't find any activities. Add a time and a line per activity.</p>}
                <details className="ap-edit"><summary>Fix how I read your day</summary>
                    <p className="ap-fine">The plan updates as you edit. Lock what can't move and it plans around it.</p>
                    {acts.map(a => <div className="hs-edit" key={a.id}>
                        <input type="time" className="ap-in" value={toTime(a.minutes)} onChange={e => upd(a.id, { minutes: fromTime(e.target.value) })} aria-label="Time" />
                        <input className="ap-in" value={a.text} onChange={e => upd(a.id, { text: e.target.value })} aria-label="Activity" />
                        <select className="ap-in" value={a.cat} onChange={e => upd(a.id, { cat: e.target.value as Cat })} aria-label="Type">{(Object.keys(CAT_LABEL) as Cat[]).map(c => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}</select>
                        {(a.cat === 'commute') && <select className="ap-in" value={a.mode} onChange={e => upd(a.id, { mode: e.target.value as Activity['mode'] })} aria-label="Travel mode"><option value="two">Two-wheeler</option><option value="car">Car</option><option value="auto">Auto</option><option value="transit">Metro or bus</option><option value="walk">Walk</option><option value="none">Other</option></select>}
                        <Check checked={a.locked} onChange={v => upd(a.id, { locked: v })}>Can't change</Check>
                        <button type="button" className="hs-x" aria-label="Remove" onClick={() => setActs(x => x.filter(y => y.id !== a.id))}>×</button>
                        {a.guessed && <p className="ap-warn">I guessed am or pm here. Check the time.</p>}
                    </div>)}
                    <button type="button" className="ap-ghost" onClick={() => setActs(x => [...x, { id: `n${Date.now()}`, minutes: 12 * 60, text: 'New activity', cat: 'other' as Cat, mode: 'none' as Activity['mode'], locked: false }].sort((p, q) => p.minutes - q.minutes))}>Add an activity</button>
                </details>
            </section> : <section className="ap-sec ap-empty"><h2 className="ap-h">No plan yet</h2><p className="ap-lead">Add your day and today's band, then build. You get a before and after for every activity, with the reason and the source.</p><button type="button" className="ap-cta" disabled={busy} onClick={() => { if (canBuild) void build(); else go(text.trim().length > 3 ? 'air' : 'day'); }}>{canBuild ? 'Build my plan' : text.trim().length > 3 ? "Pick today's band" : 'Add your day'}</button></section>)}

            {tab === 'bands' && <section className="ap-sec">
                <p className="ap-hi"><Mascot i={band ? band.i : null} /><span><b>Chhe bands, chhe tarah ka din.</b> Apna band chuno.</span></p>
                <p className="ap-lead">India's National AQI has six categories. Tap one to use it for your plan. The notes are the category descriptions from the sources listed on About.</p>
                {BANDS.map(b => <div className="hs-band" key={b.i} style={{ ['--bc' as string]: BAND_COLOR[b.i] }}>
                    <div><h3>{b.name} <small>AQI {b.lo} to {b.hi}</small></h3><p>{BAND_NOTE[b.i]}</p><p lang="hi-Latn"><i>{HINGLISH[b.i]}</i></p><button type="button" className="ap-ghost" onClick={() => { setBand(b); setReading(''); setProv('entered'); go(text.trim().length > 3 ? 'air' : 'day'); }}>Use {b.name}</button></div>
                </div>)}
            </section>}

            {tab === 'diary' && <section className="ap-sec">
                <p className="ap-hi"><Mascot i={diary[0] ? diary[0].band : null} /><span><b>Roz ka hisaab.</b> Saved plans stay on this device only.</span></p>
                <p className="ap-lead">Build a plan, then tap Save to diary on the Plan page. This is the band you entered each day, not a measured reading.</p>
                {diary.length > 0 ? <>
                    <div className="hs-strip" aria-label="Last 7 saved days">{[...diary.slice(0, 7)].reverse().map(e => <div key={e.d} style={{ ['--bc' as string]: BAND_COLOR[e.band] }}><b>{e.d.slice(8)}/{e.d.slice(5, 7)}</b>{BANDS[e.band].name}</div>)}</div>
                    {diary.map(e => <div className="hs-entry" key={e.d}><span><i style={{ ['--bc' as string]: BAND_COLOR[e.band] } as React.CSSProperties} /><b>{e.d}</b> {BANDS[e.band].name}: {e.changed} changed, {e.kept + e.locked} kept{e.locked ? ` (${e.locked} locked)` : ''}</span><button type="button" className="hs-x" aria-label="Delete entry" onClick={() => saveDiary(diary.filter(x => x.d !== e.d))}>×</button></div>)}
                    <button type="button" className="ap-ghost" onClick={() => { const csv = 'date,band,changed,kept,locked\n' + diary.map(e => `${e.d},${BANDS[e.band].name},${e.changed},${e.kept},${e.locked}`).join('\n'); const u = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); const l = document.createElement('a'); l.href = u; l.download = 'hawa-sahi-diary.csv'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); }}>Download CSV</button><button type="button" className="ap-ghost" onClick={() => { if (window.confirm('Clear the whole diary?')) saveDiary([]); }}>Clear diary</button>
                </> : <p className="ap-stamp">No days saved yet.</p>}
            </section>}

            {tab === 'about' && <section className="ap-sec">
                <p className="ap-hi"><Mascot i={band ? band.i : null} /><span><b>Main Hawa hoon.</b> Yeh app kaise kaam karta hai, seedha bata deti hoon.</span></p>
                <h2 className="ap-h">How it works</h2>
                <ol className="hs-steps"><li>Write your day the way you'd say it, English or Hinglish.</li><li>Copy today's AQI band from an official source and pick it.</li><li>Get a before and after for every activity, with the reason and source. Lock anything you can't change.</li><li>Copy, share, add to your calendar, or save to your diary.</li></ol>
                <h2 className="ap-h">What it will not do</h2>
                <p className="ap-fine">It does not measure, forecast or convert air quality. It cannot verify the band you enter. It does not give medical advice or promise health outcomes.</p>
                <h2 className="ap-h">Your data</h2>
                <p className="ap-fine">Your day, band, household answers and diary are stored in this browser only. If Gemini is on, the routine text is sent to Google's free-tier Gemini API to be read. Turn it off on the Home page to keep everything in this tab.</p>
                <h2 className="ap-h">Open source</h2>
                <p className="ap-fine"><a href="https://github.com/swayamsgit/hawa-sahi" target="_blank" rel="noreferrer">github.com/swayamsgit/hawa-sahi</a>. Built for PromptWars Challenge 06, Urban Air Quality Assistant. Text font: Atkinson Hyperlegible (SIL OFL).</p>
            </section>}

            {tab === 'home' && <section className="ap-sec">
                {built && band ? <>
                    <p className="ap-lead">Indoor air, today. Tap a tip to tick it off. {Object.values(done).filter(Boolean).length} of {hacks.length} done.</p>
                    <div className="hs-tips">{hacks.map((h, i) => <div className={`hs-tip${done[i] ? ' is-done' : ''}`} key={i} onClick={() => setDone({ ...done, [i]: !done[i] })} role="checkbox" aria-checked={!!done[i]} tabIndex={0} onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setDone({ ...done, [i]: !done[i] }); } }}><span className="hs-tip-n">{done[i] ? '✓' : i + 1}</span><p>{h.text} <SrcTags src={[h.src]} /></p></div>)}</div>
                    <p className="ap-fine">General guidance from the sources below, not medical advice. See a doctor if you have symptoms.</p>
                </> : <p className="ap-lead">Build your plan first. Indoor-air tips for your band show up here.</p>}
                <h2 className="ap-h">GenAI mode</h2>
                <p className="ap-fine">Gemini reads messy plans into timed activities and can reword each explanation. It never sets the band, writes numbers, or decides what to change; the advisory rules do. It runs through Hawa Sahi's own server, so no key is needed. Your routine text goes to Google's free-tier Gemini API, which may use it to improve Google's products. Leave it off to keep everything in this tab.</p>
                {aiOn ? <Check checked={useAI} onChange={setUseAI}>Use Gemini to read my day</Check> : <p className="ap-stamp" role="status">GenAI mode is off right now. The built-in reader is used and everything else works the same.</p>}
                <h2 className="ap-h">Sources and honesty</h2>
                <ul className="hs-list">{Object.entries(SOURCES).map(([k, x]) => <li key={k}><span className="hs-src">{k}</span> <a href={x.url} target="_blank" rel="noreferrer">{x.label}</a>. {x.what}</li>)}</ul>
                <p className="ap-fine">The band shown is the one you enter, ideally copied from an official National AQI source. Hawa Sahi cannot verify it, and does not compute, forecast or convert an AQI. It does not promise health outcomes or estimate how much any change helps.</p>
            </section>}
        </div>
    </div>;
}
