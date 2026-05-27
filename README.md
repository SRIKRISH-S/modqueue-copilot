# 🛡️ ModQueue Copilot

> **AI-powered moderation intelligence for Reddit communities — triage faster, decide smarter.**

ModQueue Copilot is a Devvit mod tool that transforms the chaotic moderation queue into a structured, one-click decision engine. It uses rule-based AI analysis to cluster reports by severity, surface plain-language summaries, and suggest the optimal moderation action — all from inside Reddit.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| **AI Triage Engine** | Automatically classifies content as Urgent 🔴 / Review 🟡 / Safe 🟢 |
| **One-Click Actions** | Approve, Remove, Lock, Escalate — directly from the dashboard |
| **Mop Comments** | Bulk-remove or lock entire comment threads with one menu tap |
| **Confidence Scores** | Each decision comes with a confidence percentage and rule citation |
| **Live Queue Dashboard** | Real-time view of all flagged items with severity filtering & search |
| **Analytics Tab** | Time-saved metrics, resolved vs pending counts, category breakdown |
| **Settings Panel** | Toggle detection rules (toxicity, spam, brigading, NSFW) per subreddit |
| **Persistent State** | Everything stored in Devvit Redis — survives across sessions |
| **Auto Seed Data** | Installs with demo data so mods can explore immediately |

---

## 🎯 What Problem It Solves

Reddit moderators spend **2–5 minutes** per queue item reading context, deciding on action, and executing it. For active subreddits this adds up to **hours per day**.

ModQueue Copilot reduces this to **seconds** by:
1. Pre-analyzing content and surfacing the most likely rule violation
2. Displaying the item, summary, and suggested action on one screen
3. Letting mods tap a single button to act

**Estimated time saved: ~3.2 minutes per item** (tracked live in the Analytics tab).

---

## 🚀 Quick Install

1. Visit the [App Directory page](https://developers.reddit.com/apps/modcopilotai)
2. Click **Install** and select your subreddit
3. The app seeds demo data automatically on install
4. Right-click any post or comment → **Open ModQueue Copilot**

---

## 🔧 For Developers

### Prerequisites
- Node.js 22.2+
- Devvit CLI (`npm install -g devvit`)

### Setup
```bash
git clone <your-repo>
cd modqueue-copilot
npm install
npm run login        # authenticate with Devvit
npm run build        # compile server + client
npx devvit upload    # deploy to your subreddit
```

### Development
```bash
npm run dev          # live playtest mode
```

### Project Structure
```
src/
  server/
    index.ts          # Hono server entry point
    routes/
      api.ts          # Public API: /api/queue, /stats, /settings, forms
      menu.ts         # Reddit menu item handlers
      forms.ts        # Form submission handlers (analyze, mop, resolve)
      triggers.ts     # App install trigger (seed data)
    core/
      analyze.ts      # AI analysis engine (rule-based classifier)
      storage.ts      # Redis persistence layer
      types.ts        # Shared TypeScript types
  client/
    App.tsx           # React dashboard (glassmorphism UI)
    styles.css        # Full design system (CSS custom properties)
    index.html        # HTML entry with SEO meta tags
```

---

## 🤖 AI Engine

The analysis engine (`src/server/core/analyze.ts`) classifies content using:

- **Toxicity detection** — personal attacks, hate speech keywords
- **Spam detection** — promotional language, self-promo patterns  
- **Brigading detection** — coordinated attack language
- **NSFW detection** — explicit content markers
- **Report volume** — high report count escalates severity
- **Sensitivity tuning** — Low / Medium / High adjusts confidence thresholds

All configurable per subreddit via the Settings panel.

---

## 📊 Dashboard

The React webview dashboard includes:

- **5 live metric cards** — Urgent, Review, Safe, Resolved, Time Saved
- **Filter chips** — filter queue by severity with one click
- **Confidence bar** — animated gradient showing AI certainty
- **Action panel** — Approve / Remove / Lock / Escalate / Mark Resolved
- **Toast notifications** — spring-animated action confirmations
- **Shimmer loading state** — polished skeleton while data loads
- **Analytics tab** — full stats breakdown
- **Settings tab** — toggle each detection rule, set sensitivity

---

## 🏆 Hackathon Category

**New Mod Tool** — This tool is built from scratch on Devvit, using:
- `@devvit/web` for the server + webview framework
- `@devvit/redis` for persistent queue state
- `hono` as the HTTP router
- React + Vite for the dashboard client
- esbuild for server bundling

> Built for the Reddit Mod Tools and Migrated Apps Hackathon (April–May 2026)

---

## 📄 License

BSD-3-Clause
