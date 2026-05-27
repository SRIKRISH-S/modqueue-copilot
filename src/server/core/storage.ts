import { redis } from '@devvit/redis';
import type { AppSettings, QueueItem } from './types.js';

const ITEMS_KEY = 'modqueue:items';
const SETTINGS_KEY = 'modqueue:settings';
const STATS_KEY = 'modqueue:stats';

const defaultSettings: AppSettings = {
  toxicity: true,
  spam: true,
  brigading: true,
  nsfw: false,
  sensitivity: 'medium',
  subredditName: 'testsubreddit',
};

export async function getSettings(): Promise<AppSettings> {
  const raw = await redis.hGet(SETTINGS_KEY, 'current');
  if (!raw) return defaultSettings;

  try {
    return { ...defaultSettings, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return defaultSettings;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await redis.hSet(SETTINGS_KEY, { current: JSON.stringify(settings) });
}

export async function upsertQueueItem(item: QueueItem): Promise<void> {
  await redis.hSet(ITEMS_KEY, { [item.id]: JSON.stringify(item) });
}

export async function getQueueItem(id: string): Promise<QueueItem | null> {
  const raw = await redis.hGet(ITEMS_KEY, id);
  return raw ? (JSON.parse(raw) as QueueItem) : null;
}

export async function getAllQueueItems(): Promise<QueueItem[]> {
  const raw = await redis.hGetAll(ITEMS_KEY);
  return Object.values(raw)
    .map((value) => {
      try {
        return JSON.parse(value) as QueueItem;
      } catch {
        return null;
      }
    })
    .filter((item): item is QueueItem => item !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function markResolved(id: string, resolved = true): Promise<void> {
  const item = await getQueueItem(id);
  if (!item) return;
  item.resolved = resolved;
  item.updatedAt = Date.now();
  await upsertQueueItem(item);
}

export async function ensureSeedData() {
  const existing = await getAllQueueItems();
  if (existing.length > 0) return;

  const now = Date.now();
  const sample: QueueItem[] = [
    {
      id: 'sample-1',
      title: 'Possible harassment in comments',
      author: 'u/alpha_fox',
      body: 'Multiple replies contain personal insults and escalating language.',
      source: 'comment',
      subreddit: defaultSettings.subredditName,
      reports: 14,
      rule: 'Rule 2 — Be respectful',
      severity: 'urgent',
      confidence: 0.92,
      summary: 'Multiple replies contain personal insults and escalating language.',
      action: 'remove',
      tags: ['toxicity', 'repeat-offense'],
      createdAt: now - 100000,
      updatedAt: now - 90000,
    },
    {
      id: 'sample-2',
      title: 'Likely spam promotion',
      author: 'u/deal_hunter99',
      body: 'Check out this limited time promo and discount link.',
      source: 'post',
      subreddit: defaultSettings.subredditName,
      reports: 8,
      rule: 'Rule 4 — No self-promo',
      severity: 'review',
      confidence: 0.84,
      summary: 'Post promotes the same product across multiple communities.',
      action: 'remove',
      tags: ['spam', 'crosspost'],
      createdAt: now - 80000,
      updatedAt: now - 70000,
    },
    {
      id: 'sample-3',
      title: 'Question about rules',
      author: 'u/new_member_17',
      body: 'Where can I find the subreddit rules?',
      source: 'post',
      subreddit: defaultSettings.subredditName,
      reports: 0,
      rule: 'No match',
      severity: 'safe',
      confidence: 0.18,
      summary: 'A normal onboarding question with no rule violation detected.',
      action: 'approve',
      tags: ['new user'],
      createdAt: now - 60000,
      updatedAt: now - 60000,
    },
    {
      id: 'sample-4',
      title: 'Possible vote manipulation',
      author: 'u/community_watch',
      body: 'Looks like a coordinated wave of replies from fresh accounts.',
      source: 'comment',
      subreddit: defaultSettings.subredditName,
      reports: 11,
      rule: 'Rule 7 — No brigading',
      severity: 'urgent',
      confidence: 0.88,
      summary: 'Unusual burst of similar comments from fresh accounts.',
      action: 'escalate',
      tags: ['brigading', 'risk'],
      createdAt: now - 40000,
      updatedAt: now - 35000,
    },
  ];

  for (const item of sample) {
    await upsertQueueItem(item);
  }
}

export async function getStats() {
  const items = await getAllQueueItems();
  const resolved = items.filter((item) => item.resolved).length;
  const urgent = items.filter((item) => item.severity === 'urgent').length;
  const review = items.filter((item) => item.severity === 'review').length;
  const safe = items.filter((item) => item.severity === 'safe').length;
  const queued = items.length;
  const timeSavedMinutes = Math.round(queued * 3.2 + resolved * 1.5);

  await redis.hSet(STATS_KEY, {
    lastComputed: JSON.stringify({
      queued,
      resolved,
      urgent,
      review,
      safe,
      timeSavedMinutes,
      updatedAt: Date.now(),
    }),
  });

  return { queued, resolved, urgent, review, safe, timeSavedMinutes };
}
