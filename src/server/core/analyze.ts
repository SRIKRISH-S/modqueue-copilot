import type { AnalyzeInput, AnalyzeResult, AppSettings, QueueAction, Severity } from './types.js';

const toxicWords = ['hate', 'idiot', 'stupid', 'kill', 'trash', 'dumb'];
const spamWords = ['buy now', 'discount', 'promo', 'subscribe', 'link in bio', 'sale'];
const brigadingWords = ['raid', 'mass report', 'dogpile', 'brigade'];
const nsfwWords = ['nsfw', 'nude', 'sex', 'explicit'];

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function firstMatch(text: string, terms: string[]) {
  const lower = text.toLowerCase();
  return terms.find((term) => lower.includes(term)) ?? '';
}

export function analyzeContent(input: AnalyzeInput, settings: AppSettings): AnalyzeResult {
  const title = input.title ?? '';
  const body = input.body ?? '';
  const text = `${title}\n${body}`.trim().toLowerCase();
  const tags: string[] = [];

  let severity: Severity = 'safe';
  let confidence = 0.22;
  let action: QueueAction = 'approve';
  let rule = 'No match';

  const toxicityHit = settings.toxicity && firstMatch(text, toxicWords);
  const spamHit = settings.spam && firstMatch(text, spamWords);
  const brigadingHit = settings.brigading && firstMatch(text, brigadingWords);
  const nsfwHit = settings.nsfw && firstMatch(text, nsfwWords);

  if (brigadingHit) {
    severity = 'urgent';
    confidence = 0.93;
    action = 'escalate';
    rule = 'Rule 7 — No brigading';
    tags.push('brigading', brigadingHit);
  } else if (toxicityHit) {
    severity = 'urgent';
    confidence = 0.91;
    action = 'remove';
    rule = 'Rule 2 — Be respectful';
    tags.push('toxicity', toxicityHit);
  } else if (spamHit) {
    severity = 'review';
    confidence = 0.84;
    action = 'remove';
    rule = 'Rule 4 — No self-promo';
    tags.push('spam', spamHit);
  } else if (nsfwHit) {
    severity = 'review';
    confidence = 0.79;
    action = 'lock';
    rule = 'Rule 5 — No NSFW';
    tags.push('nsfw', nsfwHit);
  } else {
    severity = 'safe';
    confidence = 0.18;
    action = 'approve';
    rule = 'No match';
    tags.push('clean');
  }

  const sensitivityBoost = settings.sensitivity === 'high' ? 0.08 : settings.sensitivity === 'low' ? -0.05 : 0;
  confidence = clamp(confidence + sensitivityBoost, 0.05, 0.99);

  if (input.reports && input.reports >= 10 && severity === 'safe') {
    severity = 'review';
    action = 'escalate';
    confidence = clamp(confidence + 0.2, 0.05, 0.99);
    rule = 'High report volume';
    tags.push('high-reports');
  }

  const summary =
    severity === 'urgent'
      ? `High-risk content detected. Suggested action: ${action}.`
      : severity === 'review'
        ? `Likely rule issue flagged for moderator review. Suggested action: ${action}.`
        : 'No immediate moderation issue detected.';

  return {
    severity,
    confidence,
    summary,
    action,
    rule,
    tags,
  };
}

export function buildHumanSummary(item: AnalyzeInput, result: AnalyzeResult) {
  const source = item.source ?? 'post';
  const author = item.author ?? 'unknown user';

  return {
    oneLine: `${source} by ${author} looks like ${result.severity} priority.`,
    detail: result.summary,
    suggestedAction: result.action,
    rule: result.rule,
    confidenceLabel: `${Math.round(result.confidence * 100)}% confidence`,
  };
}
