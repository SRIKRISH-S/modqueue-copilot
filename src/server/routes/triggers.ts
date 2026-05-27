import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { ensureSeedData } from '../core/storage.js';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  await ensureSeedData();
  return c.json<UiResponse>({
    showToast: 'ModQueue Copilot installed and seeded with demo data.'
  });
});
