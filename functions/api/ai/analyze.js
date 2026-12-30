import {createGeminiPagesHandler} from '../../../server/gemini-pages-http.mjs';

// The Cloudflare secret is passed into the existing coach, never the client.
export const onRequest=createGeminiPagesHandler({load:()=>import('../../../server/gemini-coach.mjs')});
