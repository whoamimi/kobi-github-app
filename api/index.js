// Vercel entry point. vercel.json routes every path that is not a file in public/ here.
import { createApp } from '../src/app.js';

export default { fetch: createApp({ env: process.env }) };
