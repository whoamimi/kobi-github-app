// Vercel entry point. vercel.json routes every path that is not a file in public/ here.
import { getCache, waitUntil } from '@vercel/functions';
import { createApp } from '../src/app.js';

// The store outlives deployments and, on some plans, is shared by every project in the team. Keying by
// deployment means a report scored by older rules is never served.
const sharedCache = getCache({ namespace: `kobi-${process.env.VERCEL_DEPLOYMENT_ID ?? 'local'}` });

export default { fetch: createApp({ env: process.env, sharedCache, background: waitUntil }) };
