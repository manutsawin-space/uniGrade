import { createBuuGradesPagesHandler } from '../../../server/buu-pages-http.mjs';

export const onRequest = createBuuGradesPagesHandler({
  load: async () => ({
    ...(await import('../../../server/reg-client.mjs')),
    ...(await import('../../../server/grade-parser.mjs'))
  })
});
