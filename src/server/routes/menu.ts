import { Hono } from 'hono';
import type { MenuItemRequest, UiResponse } from '@devvit/web/shared';
import { context, reddit } from '@devvit/web/server';
import { getSettings } from '../core/storage.js';

export const menu = new Hono();

menu.post('/open-copilot', async (c) => {
  const _request = await c.req.json<MenuItemRequest>();
  const settings = await getSettings();

  return c.json<UiResponse>({
    showForm: {
      name: 'copilotForm',
      form: {
        title: context.commentId ? 'Analyze comment' : 'Analyze post',
        acceptLabel: 'Analyze',
        cancelLabel: 'Cancel',
        fields: [
          {
            name: 'sensitivity',
            label: `Current sensitivity: ${settings.sensitivity}`,
            type: 'string',
            defaultValue: settings.sensitivity,
          },
          { name: 'title', label: 'Title', type: 'string', defaultValue: '' },
          { name: 'body', label: 'Body / context', type: 'string', defaultValue: '' },
          { name: 'author', label: 'Author', type: 'string', defaultValue: '' },
          {
            name: 'source',
            label: 'Source',
            type: 'string',
            defaultValue: context.commentId ? 'comment' : 'post',
          },
          {
            name: 'reports',
            label: 'Reports',
            type: 'number',
            defaultValue: 0,
          },
          {
            name: 'saveToQueue',
            label: 'Save to queue',
            type: 'boolean',
            defaultValue: true,
          },
          {
            name: 'action',
            label: 'Suggested action',
            type: 'string',
            defaultValue: 'remove',
          },
          {
            name: 'note',
            label: 'Moderator note',
            type: 'string',
            defaultValue: '',
          },
        ],
      },
    },
  });
});

menu.post('/mop-comments', async (c) => {
  const _request = await c.req.json<MenuItemRequest>();

  return c.json<UiResponse>({
    showForm: {
      name: 'mopComment',
      form: {
        title: 'Mop comments',
        acceptLabel: 'Mop',
        cancelLabel: 'Cancel',
        fields: [
          {
            name: 'remove',
            label: 'Remove comments',
            type: 'boolean',
            defaultValue: true,
          },
          {
            name: 'lock',
            label: 'Lock comments',
            type: 'boolean',
            defaultValue: false,
          },
          {
            name: 'skipDistinguished',
            label: 'Skip distinguished comments',
            type: 'boolean',
            defaultValue: false,
          },
        ],
      },
    },
  });
});

menu.post('/mop-post', async (c) => {
  const _request = await c.req.json<MenuItemRequest>();

  return c.json<UiResponse>({
    showForm: {
      name: 'mopPost',
      form: {
        title: 'Mop post comments',
        acceptLabel: 'Mop',
        cancelLabel: 'Cancel',
        fields: [
          {
            name: 'remove',
            label: 'Remove comments',
            type: 'boolean',
            defaultValue: true,
          },
          {
            name: 'lock',
            label: 'Lock comments',
            type: 'boolean',
            defaultValue: false,
          },
          {
            name: 'skipDistinguished',
            label: 'Skip distinguished comments',
            type: 'boolean',
            defaultValue: false,
          },
        ],
      },
    },
  });
});

menu.post('/create-dashboard-post', async (c) => {
  try {
    const subredditName = context.subredditName;
    if (!subredditName) {
      return c.json<UiResponse>({ showToast: 'Failed to identify subreddit.' });
    }

    await reddit.submitCustomPost({
      subredditName,
      title: '🛡️ ModQueue Copilot Dashboard',
      entry: 'default',
    });

    return c.json<UiResponse>({
      showToast: 'Dashboard post created! Refresh your feed to view it.',
    });
  } catch (err: any) {
    console.error(err);
    return c.json<UiResponse>({
      showToast: `Failed to create dashboard: ${err.message}`,
    });
  }
});