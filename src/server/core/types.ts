export type Severity = 'urgent' | 'review' | 'safe';

export type QueueSource = 'post' | 'comment';

export type QueueAction = 'approve' | 'remove' | 'lock' | 'escalate';

export type QueueItem = {
  id: string;
  title: string;
  author: string;
  body: string;
  source: QueueSource;
  subreddit: string;
  reports: number;
  rule: string;
  severity: Severity;
  confidence: number;
  summary: string;
  action: QueueAction;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  resolved?: boolean;
};

export type AppSettings = {
  toxicity: boolean;
  spam: boolean;
  brigading: boolean;
  nsfw: boolean;
  sensitivity: 'low' | 'medium' | 'high';
  subredditName: string;
};

export type AnalyzeInput = {
  title: string;
  body?: string;
  author?: string;
  source?: QueueSource;
  reports?: number;
  subreddit?: string;
};

export type AnalyzeResult = {
  severity: Severity;
  confidence: number;
  summary: string;
  action: QueueAction;
  rule: string;
  tags: string[];
};
