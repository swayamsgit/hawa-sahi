// Hawa Sahi engine: reads a family's day, then rebuilds it under the official advisory for the day's AQI band.
// Nothing here computes an AQI. The band comes from an official reading the family types in.

export type Cat = 'school' | 'errand' | 'outdoor' | 'cook' | 'clean' | 'commute' | 'work' | 'worship' | 'other';
export type Mode = 'two' | 'car' | 'transit' | 'auto' | 'walk' | 'none';
export interface Activity { id: string; minutes: number; text: string; cat: Cat; mode: Mode; locked: boolean; guessed?: boolean }
export interface Household { vulnerable: boolean; wfh: boolean; transit: boolean; biomass: boolean }
export type Status = 'KEPT' | 'MOVED' | 'SWAPPED' | 'TRIMMED' | 'LOCKED';
export interface PlanItem {
    id: string; before: Activity; status: Status; afterMinutes: number; afterText: string;
    why: string; src: string[]; tags: ('exposure' | 'emissions')[]; note?: string;
}
export interface Band { i: number; name: string; lo: number; hi: number }

export const BANDS: Band[] = [
    { i: 0, name: 'Good', lo: 0, hi: 50 },
    { i: 1, name: 'Satisfactory', lo: 51, hi: 100 },
    { i: 2, name: 'Moderate', lo: 101, hi: 200 },
    { i: 3, name: 'Poor', lo: 201, hi: 300 },
    { i: 4, name: 'Very Poor', lo: 301, hi: 400 },
    { i: 5, name: 'Severe', lo: 401, hi: 500 },
];
// Looks a typed official reading up in CPCB's published category ranges. It never derives an index.
export function bandFromReading(n: number): Band | null {
    if (!Number.isFinite(n) || n < 0 || n > 500) return null;
    // Whole-number ranges in the published table leave gaps such as 50.5, so compare against each band's upper edge.
    return BANDS.find(b => n <= b.hi) ?? null;
}

export const SOURCES: Record<string, { label: string; url: string; what: string }> = {
    S1: { label: 'Delhi AQI health advisory', url: 'https://aqi.delhi.gov.in/health', what: 'Category ranges and precautions on India\'s National AQI scale (CPCB).' },
    S2: { label: 'NCDC advisory on air pollution and health', url: 'https://ncdc.mohfw.gov.in/uploads/pdf/air6.pdf', what: 'Ministry of Health advice by AQI category, ventilation, cooking, cleaning, masks.' },
    S3: { label: 'WHO: household air pollution and health', url: 'https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health', what: 'Why indoor sources (cooking fuel, smoke) matter at home.' },
};

export function fmt(m: number): string {
    const h24 = Math.floor(m / 60) % 24, mm = m % 60;
    const h = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h24 < 12 ? 'am' : 'pm'}`;
}

const has = (s: string, re: RegExp) => re.test(s.toLowerCase());

export function classify(text: string): { cat: Cat; mode: Mode; locked: boolean } {
    const t = text.toLowerCase();
    let mode: Mode = 'none';
    if (/scooter|activa|bike|motorcycle|two.?wheeler|moped/.test(t)) mode = 'two';
    else if (/\bcar\b|drive|driving|\bcab\b|taxi/.test(t)) mode = 'car';
    else if (/metro|\bbus\b|train|local (train|bus)/.test(t)) mode = 'transit';
    else if (/\bauto\b|rickshaw|rikshaw/.test(t)) mode = 'auto';
    else if (/\bwalk/.test(t)) mode = 'walk';
    const locked = /can'?t change|cannot change|can not change|fixed|mandatory|compulsory|zaroori|nahi badal|nahi ho sakta|\bmust\b|no choice|has to|hona hi/.test(t);
    let cat: Cat = 'other';
    if (/school|drop.?off|pick.?up|bachch|bacch|kids? to|tuition/.test(t)) cat = 'school';
    else if (/market|sabzi|sabji|mandi|kirana|grocer|chemist|dawai|medical store|shopping|bazaar|bazar|errand|vegetable/.test(t)) cat = 'errand';
    else if (/cricket|football|badminton|park|jog|\brun\b|running|sair|playground|ground|cycling|khel|\bplay\b|evening walk|morning walk|\bwalk\b/.test(t) && !/office|work|school/.test(t)) cat = 'outdoor';
    else if (/cook|khana|khaana|dinner|lunch|breakfast|nashta|chulha|tandoor|roti|tadka|tiffin/.test(t) && !/out|restaurant|order/.test(t)) cat = 'cook';
    else if (/jhadu|jhaadu|sweep|safai|clean|mop|pocha|dusting/.test(t)) cat = 'clean';
    else if (/agarbatti|incense|dhoop|mosquito coil|puja|pooja|aarti/.test(t)) cat = 'worship';
    else if (mode !== 'none' || /commute|nikal|jaana|jana\b|\bto work|\bto office|\bto college|travel/.test(t)) cat = 'commute';
    else if (/office|work|meeting|college|class|desk|shift/.test(t)) cat = 'work';
    return { cat, mode, locked };
}

// Rule-based reader. Handles "8am scooter to office", "shaam 5 baje cricket", one item per line, ';' or 'phir'/'then'.
export function parseRoutine(input: string): Activity[] {
    const parts = input.split(/\n|;|\bphir\b|\bthen\b|\band then\b|\bfir\b/i).map(s => s.trim()).filter(Boolean);
    const out: Activity[] = [];
    parts.forEach((raw, idx) => {
        const t = raw.toLowerCase();
        const m = t.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|baje|bje)?/);
        let minutes = 0, guessed = true;
        const dayWord = /subah|subha|morning|savere/.test(t) ? 'am' : /dopahar|afternoon|lunch/.test(t) ? 'noon' : /shaam|sham|evening|sandhya/.test(t) ? 'pm' : /raat|night/.test(t) ? 'night' : '';
        if (m) {
            let h = parseInt(m[1], 10); const mm = m[2] ? parseInt(m[2], 10) : 0;
            if (h >= 0 && h <= 24) {
                const ap = m[3] === 'am' || m[3] === 'pm' ? m[3] : '';
                if (ap) { guessed = false; if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; }
                else if (dayWord === 'am') { guessed = false; if (h === 12) h = 0; }
                else if (dayWord === 'pm' || dayWord === 'night') { guessed = false; if (h < 12) h += 12; }
                else if (dayWord === 'noon') { guessed = false; if (h < 7) h += 12; }
                else if (h >= 1 && h <= 6) h += 12; else if (h === 12) h = 12;
                minutes = h * 60 + mm;
            }
        } else if (dayWord) {
            minutes = dayWord === 'am' ? 8 * 60 : dayWord === 'noon' ? 13 * 60 : dayWord === 'pm' ? 18 * 60 : 21 * 60;
        } else { minutes = out.length ? out[out.length - 1].minutes : 9 * 60; }
        let text = raw.replace(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|baje|bje)?/i, '').replace(/\b(subah|subha|shaam|sham|dopahar|raat|morning|evening|afternoon|night)\b/ig, '').replace(/^[\s\-–,:·.]+|[\s,:·.]+$/g, '').replace(/\s{2,}/g, ' ');
        if (!text) text = raw;
        text = text.charAt(0).toUpperCase() + text.slice(1);
        const c = classify(raw);
        out.push({ id: `a${idx}-${Math.random().toString(36).slice(2, 6)}`, minutes, text, cat: c.cat, mode: c.mode, locked: c.locked, guessed: guessed || undefined });
    });
    return out.sort((a, b) => a.minutes - b.minutes);
}

const inWorstHours = (m: number) => m < 9 * 60 + 30 || m >= 17 * 60 + 30; // NCDC: morning and late evening
const midday = 13 * 60;

function indoorSwap(text: string): string {
    return /cricket|football|badminton|khel|play|ground/i.test(text) ? 'Indoor game at home' : 'Indoor movement at home: yoga, stretching or skipping';
}

export function replan(acts: Activity[], band: Band, hh: Household): PlanItem[] {
    const b = band.i;
    const poorUp = b >= 3;
    const items: PlanItem[] = [];
    // errands batching state
    const movable = acts.filter(a => a.cat === 'errand' && !a.locked);
    const batchLeader = movable[0]?.id;
    const batchNames = movable.map(a => a.text.replace(/^(go to|going to|jana|jaana)\s+/i, '').toLowerCase());
    for (const a of acts) {
        const base: PlanItem = { id: a.id, before: a, status: 'KEPT', afterMinutes: a.minutes, afterText: a.text, why: '', src: [], tags: [] };
        const lock = (it: PlanItem, advice: string, src: string[]) => ({ ...it, status: 'LOCKED' as Status, why: `You said this can't change, so it stays. ${advice}`, src });
        switch (a.cat) {
            case 'outdoor': {
                if (b <= 1 && !(b === 1 && hh.vulnerable)) { items.push({ ...base, why: 'Air is in a range where the advisory asks nothing special of the general population.', src: ['S2'] }); break; }
                // A lock wins over every outdoor change: the activity stays where the family put it, with advice for doing it.
                if (a.locked) { items.push(lock(base, b >= 3 ? 'The advisory says avoid outdoor physical exertion on days like this, so keep it as short and light as you can.' : 'The advisory asks for less strenuous outdoor exertion at this level, so keep it light.', ['S2'])); break; }
                if (b === 1) { items.push({ ...base, status: 'TRIMMED', afterText: `${a.text}, lighter and shorter`, why: 'For vulnerable family members the advisory asks for less prolonged or strenuous outdoor exertion.', src: ['S2'], tags: ['exposure'] }); break; }
                if (b === 2 && !hh.vulnerable) { items.push({ ...base, status: 'TRIMMED', afterText: `${a.text}, shorter and less strenuous`, why: 'At Moderate the advisory asks the general population to do less prolonged or strenuous outdoor exertion.', src: ['S2'], tags: ['exposure'] }); break; }
                const late = inWorstHours(a.minutes);
                const why = b === 2 ? 'At Moderate the advisory asks vulnerable people to avoid prolonged or strenuous outdoor exertion.' : late ? 'On Poor to Severe days the advisory says avoid outdoor physical exertion, especially in the morning and late evening.' : 'On Poor to Severe days the advisory says avoid outdoor physical exertion.';
                items.push({ ...base, status: 'MOVED', afterText: indoorSwap(a.text), why, src: ['S2'], tags: ['exposure'] });
                break;
            }
            case 'commute': {
                const vehicle = a.mode === 'two' || a.mode === 'car' || a.mode === 'auto';
                if (!poorUp) { items.push({ ...base, why: 'Nothing in the advisory asks you to change a commute at this level.', src: ['S2'] }); break; }
                if (a.locked) { items.push(lock(base, `If you choose a mask, a well-fitted N95 or N99 may help for a short exposure; cloth and paper masks do not. Avoid slow, heavy-traffic roads where you can.`, ['S2'])); break; }
                if (b >= 4 && hh.wfh) { items.push({ ...base, status: 'SWAPPED', afterText: 'Work from home today', why: 'Delhi\'s advisory for Very Poor air lists working from home where possible. You told us someone can.', src: ['S1'], tags: ['exposure', 'emissions'] }); break; }
                if (vehicle && hh.transit) { items.push({ ...base, status: 'SWAPPED', afterText: 'Metro or bus instead of your own vehicle', why: 'Vehicle exhaust is a listed source of outdoor air pollution, so this lowers what the family puts out. It is an emissions change, not an exposure change: the walk to the stop is still outdoors.', src: ['S2'], tags: ['emissions'] }); break; }
                items.push({ ...base, afterText: `${a.text}${a.mode === 'car' ? ' with AC on re-circulate' : ''}`, why: `No swap offered: you did not say one is available. Advice for the trip itself: avoid slow, heavy-traffic roads${a.mode === 'car' ? ', AC on re-circulate' : ''}; a well-fitted N95 is an optional extra, cloth does not count.`, src: ['S2'], tags: ['exposure'] });
                break;
            }
            case 'errand': {
                if (!poorUp) { items.push({ ...base, why: 'No change needed at this level.', src: ['S2'] }); break; }
                if (a.locked) { items.push(lock(base, 'Go in the middle of the day if you can and wear a well-fitted N95 if you choose a mask.', ['S2'])); break; }
                if (a.id === batchLeader) {
                    items.push({ ...base, status: 'MOVED', afterMinutes: midday, afterText: `One midday trip: ${batchNames.join(' + ')}`, why: 'The advisory points away from morning and late-evening hours on poor days, and fewer outings means less time outside. Batched into one trip in the afternoon window.', src: ['S2'], tags: ['exposure'] });
                } else {
                    items.push({ ...base, status: 'MOVED', afterMinutes: midday, afterText: 'Folded into the midday trip', why: 'Same trip as above, so you go out once.', src: ['S2'], tags: ['exposure'] });
                }
                break;
            }
            case 'cook': {
                const late = inWorstHours(a.minutes);
                const bio = hh.biomass || /lakdi|lakri|wood|coal|koyla|kande|uple|gobar|dung|kerosene|mitti ke tel/i.test(a.text);
                const vent = poorUp ? (late ? ' Keep external doors and windows shut in these morning and evening hours.' : ' If the home needs air, the advisory allows ventilating between 12 and 4.') : '';
                if (bio) {
                    items.push({ ...base, status: 'TRIMMED', afterText: `${a.text}: use gas or electric today if you can`, why: `This is an indoor source of particles and the plan does not make it safe. The advisory names gas or electricity as the clean fuels, and a clean cook stove if you have no other option.${vent}`.trim(), src: ['S2', 'S3'], tags: ['exposure', 'emissions'] });
                    break;
                }
                if (!poorUp) { items.push({ ...base, why: 'No change needed at this level.', src: ['S2'] }); break; }
                items.push({ ...base, status: 'TRIMMED', afterText: `${a.text}, exhaust fan or chimney on`, why: `Cooking is an indoor source of particles.${vent}`.trim(), src: ['S2', 'S3'], tags: ['exposure'] });
                break;
            }
            case 'clean': {
                if (poorUp && /pocha|mop/i.test(a.text) && !/jhadu|jhaadu|sweep/i.test(a.text)) { items.push({ ...base, why: 'Wet mopping is what the advisory recommends. Keep it.', src: ['S2'] }); break; }
                items.push(poorUp ? { ...base, status: 'TRIMMED', afterText: /pocha/i.test(a.text) ? 'Wet mop only, skip dry sweeping' : 'Wet mop instead of sweeping', why: 'The advisory says wet mop rather than sweep or dry-dust indoors, so dust is not put back in the air.', src: ['S2'], tags: ['exposure'] } : { ...base, why: 'No change needed at this level.', src: ['S2'] });
                break;
            }
            case 'worship': {
                items.push({ ...base, status: poorUp ? 'TRIMMED' : 'KEPT', afterText: poorUp ? `${a.text}, no incense or coil smoke in closed rooms` : a.text, why: 'The advisory asks you not to burn incense sticks or mosquito coils in closed premises.', src: ['S2'], tags: poorUp ? ['exposure'] : [] });
                break;
            }
            case 'school': {
                items.push({ ...base, why: poorUp ? 'School stays. One thing to ask: whether outdoor sports or assembly are on today, since the advisory says avoid outdoor physical exertion. Children under 5 are vulnerable under the advisory.' : 'School runs as usual at this level.', src: ['S2'] });
                break;
            }
            default:
                items.push(a.locked ? { ...base, status: 'LOCKED', why: "You said this can't change, so the rest of the day is planned around it.", src: [] } : { ...base, why: 'Indoor or fixed. Nothing to change.', src: [] });
        }
    }
    return items.sort((x, y) => x.afterMinutes - y.afterMinutes);
}

export interface Hack { text: string; src: string; when?: number }
export function homeHacks(band: Band, hh: Household): Hack[] {
    const b = band.i; const out: Hack[] = [];
    if (b >= 3) {
        out.push({ text: 'Keep external doors and windows shut in the morning and late-evening hours. If the home needs air, open them between 12 and 4.', src: 'S2' });
        out.push({ text: 'Wet mop instead of sweeping or dry dusting.', src: 'S2' });
        out.push({ text: 'No incense sticks, mosquito coils, or burning in closed rooms. No smoking indoors.', src: 'S2' });
        out.push({ text: 'If you use an air purifier, follow the maker\'s guidance and clean or replace filters. Avoid ozone-generating purifiers.', src: 'S2' });
        out.push({ text: 'Running the AC? Use re-circulate mode, at home or in a car.', src: 'S2' });
        out.push({ text: 'Rinse eyes with running water and gargle with warm water. Keep to water, fruit and vegetables. See a doctor for breathlessness, chest discomfort, dizziness or eye irritation.', src: 'S2' });
    } else if (b === 2) {
        out.push({ text: 'Wet mop instead of sweeping. Skip incense and coils in closed rooms.', src: 'S2' });
    } else {
        out.push({ text: 'Nothing special needed. Wet mopping and no indoor burning are still good habits.', src: 'S2' });
    }
    if (hh.vulnerable && b >= 3) out.push({ text: 'Vulnerable members (children under 5, older people, pregnancy, asthma or heart conditions): stay indoors and keep activity low, keep prescribed medicines handy, and get medical advice if symptoms worsen.', src: 'S2' });
    return out;
}

export function summarize(plan: PlanItem[]) {
    const n = (s: Status) => plan.filter(p => p.status === s).length;
    return {
        total: plan.length, moved: n('MOVED'), swapped: n('SWAPPED'), trimmed: n('TRIMMED'), kept: n('KEPT'), locked: n('LOCKED'),
        exposure: plan.filter(p => p.tags.includes('exposure')).length,
        emissions: plan.filter(p => p.tags.includes('emissions')).length,
    };
}

export const SAMPLE = `7:30 am jhadu pocha
8 am scooter to office
9 am office, can't change
12:30 pm lunch cooking
shaam 5 baje kids ka cricket park mein
6 pm sabzi aur chemist
8 pm dinner banana`;
