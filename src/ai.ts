// Optional GenAI layer. The browser talks to Hawa Sahi's own small proxy; the Gemini key lives only on the
// proxy (see worker/worker.js). No key is ever typed into or stored by this page.
import type { Activity, PlanItem } from './engine';

// Same-origin proxy path. If the server reports GenAI off, the built-in reader is used.
export const PROXY_URL: string = '/api';

// Asks the server whether GenAI is switched on. Any failure means off.
export async function aiAvailable(): Promise<boolean> {
    try { const r = await fetch(`${PROXY_URL}/status`); return r.ok && (await r.json()).enabled === true; } catch { return false; }
}

async function post(base: string, path: string, body: unknown): Promise<any> {
    const res = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(res.status === 502 || res.status === 503 ? 'GenAI is unavailable right now.' : `GenAI request failed (${res.status}).`);
    return res.json();
}

export async function readRoutineWithAI(base: string, input: string): Promise<Activity[]> {
    const data = await post(base, '/read', { text: input });
    if (!Array.isArray(data?.activities)) throw new Error('GenAI returned no routine.');
    return data.activities.map((a: any, i: number): Activity => ({ id: `g${i}-${Math.random().toString(36).slice(2, 6)}`, minutes: a.minutes, text: a.text, cat: a.cat, mode: a.mode, locked: a.locked === true }))
        .sort((x: Activity, y: Activity) => x.minutes - y.minutes);
}

export async function explainWithAI(base: string, plan: PlanItem[], sample: string): Promise<Record<string, string>> {
    const data = await post(base, '/explain', { sample, items: plan.filter(p => p.why).map(p => ({ id: p.id, why: p.why })) });
    return data?.rewrites ?? {};
}
