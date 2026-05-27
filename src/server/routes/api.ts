import { Hono } from 'hono';
import { getAllQueueItems, getSettings, getStats, markResolved, saveSettings } from '../core/storage.js';

export const api = new Hono();

api.get('/queue', async (c) => {
  const items = await getAllQueueItems();
  return c.json({ items });
});

api.get('/stats', async (c) => {
  const stats = await getStats();
  return c.json(stats);
});

api.get('/settings', async (c) => {
  const settings = await getSettings();
  return c.json(settings);
});

api.get('/summary', async (c) => {
  const items = await getAllQueueItems();
  const urgent = items.filter((item) => item.severity === 'urgent').length;
  const review = items.filter((item) => item.severity === 'review').length;
  const safe = items.filter((item) => item.severity === 'safe').length;
  return c.json({ urgent, review, safe, total: items.length });
});

/* Client-facing action routes */
api.post('/forms/toggle-resolve', async (c) => {
  const { id, resolved } = await c.req.json<{ id: string; resolved?: boolean }>();
  await markResolved(id, resolved !== false);
  return c.json({ ok: true });
});

api.post('/forms/save-settings', async (c) => {
  const settings = await c.req.json();
  await saveSettings(settings);
  return c.json({ ok: true });
});
