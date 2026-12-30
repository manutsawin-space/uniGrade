import { createBuuRefreshPagesHandler } from '../../../server/buu-pages-http.mjs';

export const onRequest = createBuuRefreshPagesHandler({
  load: async () => ({
    ...(await import('../../../server/reg-client.mjs')),
    ...(await import('../../../server/grade-parser.mjs'))
  })
});
