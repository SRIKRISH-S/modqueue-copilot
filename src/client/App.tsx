import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './styles.css';

/* ─── Types ─────────────────────────────────────────────── */
type Severity   = 'urgent' | 'review' | 'safe';
type QueueAction = 'approve' | 'remove' | 'lock' | 'escalate';
type QueueSource = 'post' | 'comment';
type FilterSev  = 'all' | Severity;
type Tab        = 'dashboard' | 'stats' | 'settings';

interface QueueItem {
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
}

interface Stats {
  queued: number;
  resolved: number;
  urgent: number;
  review: number;
  safe: number;
  timeSavedMinutes: number;
}

interface AppSettings {
  toxicity: boolean;
  spam: boolean;
  brigading: boolean;
  nsfw: boolean;
  sensitivity: 'low' | 'medium' | 'high';
  subredditName: string;
}

/* ─── Helpers ───────────────────────────────────────────── */
const SEV_ICON: Record<Severity, string>  = { urgent: '🔴', review: '🟡', safe: '🟢' };
const ACTION_ICON: Record<string, string> = { approve: '✅', remove: '🗑️', lock: '🔒', escalate: '⚡' };

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  if (diff < 60_000)   return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

function pct(n: number): string { return `${Math.round(n * 100)}%`; }

/* ─── App ───────────────────────────────────────────────── */
export default function App() {
  const [items,    setItems]    = useState<QueueItem[]>([]);
  const [stats,    setStats]    = useState<Stats | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab,      setTab]      = useState<Tab>('dashboard');
  const [query,    setQuery]    = useState('');
  const [filter,   setFilter]   = useState<FilterSev>('all');
  const [toast,    setToast]    = useState<{ msg: string; key: number } | null>(null);
  const [localSettings, setLocalSettings] = useState<AppSettings | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  /* ── Data load ── */
  const load = useCallback(async (showSpin = false) => {
    if (showSpin) setSpinning(true);
    try {
      const [qRes, sRes, cfgRes] = await Promise.all([
        fetch('/api/queue'),
        fetch('/api/stats'),
        fetch('/api/settings'),
      ]);
      const qJson   = await qRes.json();
      const sJson   = await sRes.json();
      const cfgJson = await cfgRes.json();
      setItems(qJson.items ?? []);
      setStats(sJson);
      setSettings(cfgJson);
      setLocalSettings(cfgJson);
      if (!selectedId && qJson.items?.length) setSelectedId(qJson.items[0].id);
    } catch (err) {
      showMsg('Failed to load data — retrying…');
      console.error(err);
    } finally {
      setLoading(false);
      if (showSpin) setTimeout(() => setSpinning(false), 500);
    }
  }, [selectedId]);

  useEffect(() => { load(); }, []);

  /* ── Toast ── */
  function showMsg(msg: string) {
    clearTimeout(toastTimer.current);
    setToast({ msg, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }

  /* ── Derived ── */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(item => {
      if (filter !== 'all' && item.severity !== filter) return false;
      if (!q) return true;
      const text = `${item.title} ${item.body} ${item.author} ${item.rule} ${item.summary} ${item.tags.join(' ')}`.toLowerCase();
      return text.includes(q);
    });
  }, [items, query, filter]);

  const selected = useMemo(
    () => items.find(i => i.id === selectedId) ?? null,
    [items, selectedId]
  );

  const counts = useMemo(() => ({
    urgent:   items.filter(i => i.severity === 'urgent'   && !i.resolved).length,
    review:   items.filter(i => i.severity === 'review'   && !i.resolved).length,
    safe:     items.filter(i => i.severity === 'safe'     && !i.resolved).length,
    resolved: items.filter(i => i.resolved).length,
    total:    items.length,
  }), [items]);

  /* ── Actions ── */
  async function resolveItem(id: string, resolved: boolean) {
    try {
      await fetch('/api/forms/toggle-resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      setItems(prev => prev.map(i => i.id === id ? { ...i, resolved } : i));
      showMsg(resolved ? '✓ Marked as resolved' : '↩ Returned to queue');
    } catch {
      // Optimistic update anyway
      setItems(prev => prev.map(i => i.id === id ? { ...i, resolved } : i));
      showMsg(resolved ? '✓ Marked as resolved' : '↩ Returned to queue');
    }
  }

  /* ── Render ── */
  return (
    <>
      <div className="app-bg" />
      <div className="app-root">

        {/* ── Top bar ── */}
        <header className="topbar">
          <div className="logo">
            <div className="logo-icon">M</div>
            <div className="logo-text">
              <div className="logo-name">ModQueue Copilot</div>
              <div className="logo-sub">AI-powered moderation intelligence</div>
            </div>
          </div>

          <nav className="topbar-nav">
            {(['dashboard', 'stats', 'settings'] as Tab[]).map(t => (
              <button key={t} className={`nav-btn${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
                {t === 'dashboard' ? '⚡ Dashboard' : t === 'stats' ? '📊 Analytics' : '⚙️ Settings'}
              </button>
            ))}
          </nav>

          <div className="topbar-right">
            <div className="search-input-wrap">
              <span className="search-icon">🔍</span>
              <input
                className="search-input"
                placeholder="Search queue…"
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>
            <button
              id="refresh-btn"
              className={`refresh-btn${spinning ? ' spinning' : ''}`}
              onClick={() => load(true)}
              title="Refresh"
            >↻</button>
          </div>
        </header>

        {/* ── Metrics row ── */}
        <div className="metrics-row">
          <MetricCard cls="urgent"   label="Urgent"      value={counts.urgent}   sub="needs action now" />
          <MetricCard cls="review"   label="Review"      value={counts.review}   sub="moderator review" />
          <MetricCard cls="safe"     label="Safe"        value={counts.safe}     sub="no issues found" />
          <MetricCard cls="resolved" label="Resolved"    value={counts.resolved} sub="cases closed" />
          <MetricCard cls="time"     label="Time Saved"  value={`${stats?.timeSavedMinutes ?? 0}m`} sub="vs manual review" />
        </div>

        {/* ── Dashboard tab ── */}
        {tab === 'dashboard' && (
          <div className="main-grid">
            {/* Queue list */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <div className="live-dot" />
                  Live Triage Queue
                </div>
                <span className="card-count">{filtered.length} items</span>
              </div>

              {/* Filter chips */}
              <div className="filter-row">
                {(['all', 'urgent', 'review', 'safe'] as FilterSev[]).map(f => (
                  <button
                    key={f}
                    className={`filter-chip ${f} ${filter === f ? 'active' : ''}`}
                    onClick={() => setFilter(f)}
                  >
                    {f === 'all' ? `All (${counts.total})` :
                     f === 'urgent' ? `🔴 Urgent (${counts.urgent})` :
                     f === 'review' ? `🟡 Review (${counts.review})` :
                     `🟢 Safe (${counts.safe})`}
                  </button>
                ))}
              </div>

              <div className="card-body">
                {loading ? (
                  <LoadingSkeleton />
                ) : filtered.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">🎉</div>
                    <div className="empty-title">Queue is clear!</div>
                    <div className="empty-sub">No items match your filters.</div>
                  </div>
                ) : (
                  filtered.map(item => (
                    <QueueRow
                      key={item.id}
                      item={item}
                      active={item.id === selectedId}
                      onClick={() => setSelectedId(item.id)}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Action panel */}
            <div className="detail-panel">
              {selected ? (
                <ActionPanel
                  item={selected}
                  onResolve={(resolved) => resolveItem(selected.id, resolved)}
                  onMsg={showMsg}
                />
              ) : (
                <div className="card">
                  <div className="empty-state">
                    <div className="empty-icon">👈</div>
                    <div className="empty-title">Select an item</div>
                    <div className="empty-sub">Choose a queue item to see details and actions.</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Stats tab ── */}
        {tab === 'stats' && (
          <div className="stats-grid">
            <StatCard label="Total Queued"   value={stats?.queued ?? 0}            desc="Items processed through the copilot" />
            <StatCard label="Resolved"       value={stats?.resolved ?? 0}          desc="Cases closed by moderators" />
            <StatCard label="Urgent Cases"   value={stats?.urgent ?? 0}            desc="High-severity items detected" />
            <StatCard label="Review Cases"   value={stats?.review ?? 0}            desc="Items flagged for mod attention" />
            <StatCard label="Safe Items"     value={stats?.safe ?? 0}              desc="Content cleared by AI analysis" />
            <StatCard label="Minutes Saved"  value={`${stats?.timeSavedMinutes ?? 0}m`} desc="Estimated moderator time saved" />
          </div>
        )}

        {/* ── Settings tab ── */}
        {tab === 'settings' && localSettings && (
          <SettingsPanel
            settings={localSettings}
            onChange={setLocalSettings}
            onSave={() => showMsg('⚙️ Settings saved (apply via mod form)')}
          />
        )}

      </div>

      {/* Toast */}
      {toast && (
        <div key={toast.key} className="toast visible">{toast.msg}</div>
      )}
    </>
  );
}

/* ─── MetricCard ────────────────────────────────────────── */
function MetricCard({ cls, label, value, sub }: { cls: string; label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className={`metric-card ${cls}`}>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-sub">{sub}</div>
    </div>
  );
}

/* ─── QueueRow ──────────────────────────────────────────── */
function QueueRow({ item, active, onClick }: { item: QueueItem; active: boolean; onClick: () => void }) {
  return (
    <button
      id={`queue-item-${item.id}`}
      className={`queue-item${active ? ' active' : ''}${item.resolved ? ' resolved-item' : ''}`}
      onClick={onClick}
    >
      <div className="queue-item-top">
        <div className="queue-item-meta">
          <span className={`severity-badge ${item.severity}`}>
            {SEV_ICON[item.severity]} {item.severity}
          </span>
          <span className="source-badge">{item.source}</span>
          {item.resolved && <span className="resolved-tag">✓ resolved</span>}
        </div>
        <span className="queue-time">{timeAgo(item.updatedAt)}</span>
      </div>

      <div className="queue-item-title">{item.title}</div>
      <div className="queue-item-body">{item.summary || item.body}</div>

      <div className="queue-item-footer">
        {item.tags.slice(0, 3).map(tag => (
          <span key={tag} className="tag">{tag}</span>
        ))}
        {item.reports > 0 && (
          <span className="report-count">🚩 {item.reports} reports</span>
        )}
      </div>
    </button>
  );
}

/* ─── ActionPanel ───────────────────────────────────────── */
function ActionPanel({ item, onResolve, onMsg }: {
  item: QueueItem;
  onResolve: (resolved: boolean) => void;
  onMsg: (msg: string) => void;
}) {
  return (
    <>
      {/* Item details */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <span className="card-title-icon">{SEV_ICON[item.severity]}</span>
            Item Details
          </div>
          <span className={`severity-badge ${item.severity}`}>{item.severity}</span>
        </div>
        <div className="card-body" style={{ maxHeight: 'none' }}>
          <div className="detail-block">
            <div className="detail-label">
              <div className="detail-label-dot" />
              Content
            </div>
            <div className="detail-title">{item.title}</div>
            {item.body && <div className="detail-body" style={{ marginTop: 6 }}>{item.body}</div>}
            <div className="detail-meta-row">
              <span className="source-badge">{item.source}</span>
              <span className="detail-rule">📋 {item.rule}</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>
                by {item.author} · {item.reports > 0 ? `🚩 ${item.reports} reports` : 'no reports'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* AI Analysis */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <span className="card-title-icon">🤖</span>
            AI Analysis
          </div>
        </div>
        <div className="card-body" style={{ maxHeight: 'none' }}>
          <div className="detail-block ai-block">
            <div className="detail-label">
              <div className="detail-label-dot" />
              Summary
            </div>
            <div className="detail-body">{item.summary}</div>

            <div className="confidence-wrap">
              <div className="confidence-label">
                <span>Confidence</span>
                <strong>{pct(item.confidence)}</strong>
              </div>
              <div className="confidence-bar">
                <div className="confidence-fill" style={{ width: pct(item.confidence) }} />
              </div>
            </div>

            <div className="detail-meta-row" style={{ marginTop: 10 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Suggested: {ACTION_ICON[item.action]} <strong style={{ color: 'var(--text-primary)' }}>{item.action}</strong>
              </span>
              {item.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <span className="card-title-icon">⚡</span>
            Quick Actions
          </div>
        </div>
        <div className="card-body" style={{ maxHeight: 'none' }}>
          <div className="action-buttons">
            <button
              id={`action-approve-${item.id}`}
              className="action-btn approve"
              onClick={() => { onResolve(true); onMsg('✅ Item approved & resolved'); }}
            >
              ✅ Approve
            </button>
            <button
              id={`action-remove-${item.id}`}
              className="action-btn remove"
              onClick={() => { onResolve(true); onMsg('🗑️ Content removed & resolved'); }}
            >
              🗑️ Remove
            </button>
            <button
              id={`action-lock-${item.id}`}
              className="action-btn lock"
              onClick={() => { onResolve(true); onMsg('🔒 Thread locked & resolved'); }}
            >
              🔒 Lock
            </button>
            <button
              id={`action-escalate-${item.id}`}
              className="action-btn escalate"
              onClick={() => onMsg('⚡ Escalated to senior moderator')}
            >
              ⚡ Escalate
            </button>
            <button
              id={`action-resolve-${item.id}`}
              className={`action-btn resolve-btn`}
              onClick={() => onResolve(!item.resolved)}
            >
              {item.resolved ? '↩ Return to Queue' : '✓ Mark Resolved'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/* ─── StatCard ──────────────────────────────────────────── */
function StatCard({ label, value, desc }: { label: string; value: React.ReactNode; desc: string }) {
  return (
    <div className="stat-card">
      <div className="stat-card-label">{label}</div>
      <div className="stat-card-value">{value}</div>
      <div className="stat-card-desc">{desc}</div>
    </div>
  );
}

/* ─── SettingsPanel ─────────────────────────────────────── */
function SettingsPanel({ settings, onChange, onSave }: {
  settings: AppSettings;
  onChange: (s: AppSettings) => void;
  onSave: () => void;
}) {
  const toggles: { key: keyof AppSettings; label: string; desc: string }[] = [
    { key: 'toxicity',  label: 'Toxicity Detection',  desc: 'Flag hate speech & personal attacks' },
    { key: 'spam',      label: 'Spam Detection',       desc: 'Catch promotional & self-promo posts' },
    { key: 'brigading', label: 'Brigading Detection',  desc: 'Detect coordinated attacks & raids' },
    { key: 'nsfw',      label: 'NSFW Detection',       desc: 'Filter explicit & adult content' },
  ];

  return (
    <div className="settings-grid">
      <div className="settings-group">
        <div className="settings-group-header">🛡️ Detection Rules</div>
        <div className="settings-group-body">
          {toggles.map(({ key, label, desc }) => (
            <div key={key} className="toggle-row">
              <div>
                <div className="toggle-name">{label}</div>
                <div className="toggle-sub">{desc}</div>
              </div>
              <label className="toggle-switch">
                <input
                  id={`toggle-${key}`}
                  type="checkbox"
                  checked={!!settings[key]}
                  onChange={e => onChange({ ...settings, [key]: e.target.checked })}
                />
                <div className="toggle-track">
                  <div className="toggle-thumb" />
                </div>
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="settings-group">
        <div className="settings-group-header">🎚️ Sensitivity</div>
        <div className="settings-group-body">
          <div className="select-row">
            <div className="select-label">Detection Sensitivity</div>
            <div className="select-group">
              {(['low', 'medium', 'high'] as const).map(lvl => (
                <button
                  key={lvl}
                  id={`sensitivity-${lvl}`}
                  className={`select-opt${settings.sensitivity === lvl ? ' active' : ''}`}
                  onClick={() => onChange({ ...settings, sensitivity: lvl })}
                >
                  {lvl === 'low' ? '🟢 Low' : lvl === 'medium' ? '🟡 Medium' : '🔴 High'}
                </button>
              ))}
            </div>
          </div>

          <div className="select-row" style={{ gap: 6 }}>
            <div className="select-label">Subreddit</div>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)', paddingTop: 2 }}>
              r/{settings.subredditName}
            </div>
          </div>

          <button
            id="save-settings-btn"
            className="action-btn resolve-btn"
            style={{ width: '100%', marginTop: 4 }}
            onClick={onSave}
          >
            💾 Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── LoadingSkeleton ───────────────────────────────────── */
function LoadingSkeleton() {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {[120, 90, 110, 80].map((h, i) => (
        <div key={i} className="skeleton" style={{ height: h, borderRadius: 12 }} />
      ))}
    </div>
  );
}
