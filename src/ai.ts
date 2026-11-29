// Optional GenAI layer. The browser talks to Hawa Sahi's own small proxy; the Gemini key lives only on the
// proxy (see worker/handler.mjs). No key is ever typed into or stored by this page.
import type { Activity, Cat, Mode, PlanItem } from './engine';

/** Same-origin proxy path. If the server reports GenAI off, the built-in reader is used. */
export const PROXY_URL = '/api';

/** What the proxy returns for one activity after server-side validation (see validateRead in the worker). */
interface ProxyActivity {
  minutes: number;
  text: string;
  cat: Cat;
  mode: Mode;
  locked: boolean;
}

/** Asks the server whether GenAI is switched on. Any failure means off. */
export async function aiAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${PROXY_URL}/status`);
    return res.ok && ((await res.json()) as { enabled?: boolean }).enabled === true;
  } catch {
    return false;
  }
}

async function post<T>(base: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const unavailable = res.status === 502 || res.status === 503;
    throw new Error(
      unavailable ? 'GenAI is unavailable right now.' : `GenAI request failed (${res.status}).`,
    );
  }
  return (await res.json()) as T;
}

const randomSuffix = () => Math.random().toString(36).slice(2, 6);

export async function readRoutineWithAI(base: string, input: string): Promise<Activity[]> {
  const data = await post<{ activities?: ProxyActivity[] }>(base, '/read', { text: input });
  if (!Array.isArray(data.activities)) throw new Error('GenAI returned no routine.');
  return data.activities
    .map((a, i): Activity => ({ ...a, id: `g${i}-${randomSuffix()}`, locked: a.locked === true }))
    .sort((x, y) => x.minutes - y.minutes);
}

/** Asks the proxy to reword each plan row's "why". Returns a map of plan item id to new text. */
export async function explainWithAI(
  base: string,
  plan: PlanItem[],
  sample: string,
): Promise<Record<string, string>> {
  const items = plan.filter((p) => p.why).map((p) => ({ id: p.id, why: p.why }));
  const data = await post<{ rewrites?: Record<string, string> }>(base, '/explain', { sample, items });
  return data.rewrites ?? {};
}
