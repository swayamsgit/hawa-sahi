// Hawa Sahi Cloudflare Pages worker entry. All logic lives in worker/handler.mjs (bundled into dist/_worker.js by build.mjs).
import { callGemini, createHandler } from './worker/handler.mjs';

const api = createHandler({ callModel: callGemini });

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.pathname.startsWith('/api/')) return api(request, env, url.pathname.slice(4));
        return env.ASSETS.fetch(request);
    },
};
