import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type { UiResponse } from '@devvit/web/shared';
import { analyzeContent, buildHumanSummary } from '../core/analyze.js';
import { getSettings, markResolved, upsertQueueItem } from '../core/storage.js';
import type { AppSettings, AnalyzeInput, QueueAction, QueueItem } from '../core/types.js';

export const forms = new Hono();

type CopilotFormRequest = {
  title: string;
  body?: string;
  author?: string;
  source?: 'post' | 'comment';
  reports?: number;
  action?: QueueAction;
  note?: string;
  saveToQueue?: boolean;
};

type MopFormRequest = {
  remove: boolean;
  lock: boolean;
  skipDistinguished: boolean;
};

function targetIdFromContext() {
  return context.commentId ?? context.postId ?? null;
}

async function fetchTargetText() {
  const commentId = context.commentId;
  const postId = context.postId;

  if (commentId) {
    const comment: any = await reddit.getCommentById(commentId);
    return {
      id: commentId,
      title: comment.body?.slice(0, 160) ?? 'Comment',
      body: comment.body ?? '',
      author: comment.authorName ?? 'unknown',
      source: 'comment' as const,
      reports: 0,
      subreddit: context.subredditName ?? 'unknown',
    };
  }

  if (postId) {
    const post: any = await reddit.getPostById(postId);
    return {
      id: postId,
      title: post.title ?? 'Post',
      body: post.selfText ?? post.body ?? '',
      author: post.authorName ?? 'unknown',
      source: 'post' as const,
      reports: 0,
      subreddit: context.subredditName ?? 'unknown',
    };
  }

  return null;
}

forms.post('/mop-comment-submit', async (c) => {
  const { remove, lock, skipDistinguished } = await c.req.json<MopFormRequest>();
  const commentId = context.commentId;

  if (!commentId) {
    return c.json<UiResponse>({ showToast: 'This action must be run on a comment.' });
  }

  if (!remove && !lock) {
    return c.json<UiResponse>({ showToast: 'Select at least one action.' });
  }

  try {
    const root: any = await reddit.getCommentById(commentId);

    async function* walkReplies(comment: any): AsyncGenerator<any> {
      if (skipDistinguished && comment.distinguishedBy) return;
      yield comment;
      const replies = await comment.replies.all();
      for (const reply of replies) {
        yield* walkReplies(reply);
      }
    }

    for await (const comment of walkReplies(root)) {
      if (remove && !comment.removed) await comment.remove();
      if (lock && !comment.locked) await comment.lock();
    }

    await markResolved(commentId, true);
    return c.json<UiResponse>({ showToast: 'Comments mopped. Refresh to see the cleanup.' });
  } catch (err) {
    console.error(err);
    return c.json<UiResponse>({ showToast: 'Mop failed. Try again later.' });
  }
});

forms.post('/mop-post-submit', async (c) => {
  const { remove, lock, skipDistinguished } = await c.req.json<MopFormRequest>();
  const postId = context.postId;

  if (!postId) {
    return c.json<UiResponse>({ showToast: 'This action must be run on a post.' });
  }

  if (!remove && !lock) {
    return c.json<UiResponse>({ showToast: 'Select at least one action.' });
  }

  try {
    const post: any = await reddit.getPostById(postId);
    const comments = await post.comments.all();

    async function* walkComments(list: any[]): AsyncGenerator<any> {
      for (const comment of list) {
        if (skipDistinguished && comment.distinguishedBy) continue;
        yield comment;
        const replies = await comment.replies.all();
        yield* walkComments(replies);
      }
    }

    for await (const comment of walkComments(comments)) {
      if (remove && !comment.removed) await comment.remove();
      if (lock && !comment.locked) await comment.lock();
    }

    await markResolved(postId, true);
    return c.json<UiResponse>({ showToast: 'Post comments mopped. Refresh to see the cleanup.' });
  } catch (err) {
    console.error(err);
    return c.json<UiResponse>({ showToast: 'Mop failed. Try again later.' });
  }
});

forms.post('/copilot-submit', async (c) => {
  const payload = await c.req.json<CopilotFormRequest>();
  const settings = await getSettings();
  const target = await fetchTargetText();

  if (!target && !payload.title) {
    return c.json<UiResponse>({ showToast: 'Nothing to analyze.' });
  }

  const input: AnalyzeInput = target
    ? { ...target, reports: payload.reports ?? target.reports, source: payload.source ?? target.source }
    : {
        title: payload.title,
        body: payload.body,
        author: payload.author,
        source: payload.source,
        reports: payload.reports,
        subreddit: context.subredditName ?? 'unknown',
      };

  const result = analyzeContent(input, settings);
  const summary = buildHumanSummary(input, result);

  const id = target?.id ?? `${Date.now()}`;
  const item: QueueItem = {
    id,
    title: input.title,
    body: input.body ?? '',
    author: input.author ?? 'unknown',
    source: input.source ?? 'post',
    subreddit: input.subreddit ?? context.subredditName ?? 'unknown',
    reports: input.reports ?? 0,
    rule: result.rule,
    severity: result.severity,
    confidence: result.confidence,
    summary: summary.detail,
    action: payload.action ?? result.action,
    tags: result.tags,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  if (payload.saveToQueue !== false) {
    await upsertQueueItem(item);
  }

  if (payload.note) {
    item.summary = `${item.summary} Moderator note: ${payload.note}`;
    await upsertQueueItem(item);
  }

  return c.json<UiResponse>({
    showToast: `${summary.oneLine} ${summary.confidenceLabel}`,
  });
});

forms.post('/settings-submit', async (c) => {
  const settings = await c.req.json<AppSettings>();
  // Storage helper is available from the main dashboard routes; settings form keeps the route for future use.
  return c.json<UiResponse>({ showToast: `Settings payload received for ${settings.subredditName}.` });
});

forms.post('/toggle-resolve', async (c) => {
  const { id } = await c.req.json<{ id: string }>();
  await markResolved(id, true);
  return c.json<UiResponse>({ showToast: 'Marked resolved.' });
});

forms.post('/resolve', async (c) => {
  const id = targetIdFromContext();
  if (!id) return c.json<UiResponse>({ showToast: 'No target item found.' });
  await markResolved(id, true);
  return c.json<UiResponse>({ showToast: 'Item resolved.' });
});

forms.post('/unresolve', async (c) => {
  const id = targetIdFromContext();
  if (!id) return c.json<UiResponse>({ showToast: 'No target item found.' });
  await markResolved(id, false);
  return c.json<UiResponse>({ showToast: 'Item returned to queue.' });
});

forms.post('/analyze-current', async (c) => {
  const target = await fetchTargetText();
  if (!target) return c.json<UiResponse>({ showToast: 'No target content found.' });

  const settings = await getSettings();
  const result = analyzeContent(target, settings);
  return c.json<UiResponse>({
    showToast: `${result.summary} Rule: ${result.rule}`,
  });
});
