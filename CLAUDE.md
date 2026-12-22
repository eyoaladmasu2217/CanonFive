# CLAUDE.md — CanonFive: Project Context & Engineering Specification

## 1. Product Vision

**CanonFive is your cross-media taste identity, and how it compares with everyone else's.**

Letterboxd owns film, Goodreads owns books, Last.fm owns music. Nobody owns the *cross-media taste graph*. That graph is the long-term moat; viral, shareable Taste Cards are the distribution engine.

**Comparison is the core social action, not chat.** Chat with strangers is a later, earned layer — only after mutual opt-in.

### The "4+1" Taste Card
A compact, high-craft cultural fingerprint:
1. **1 Album** (mandatory)
2. **1 TV Show** (mandatory)
3. **1 Film** (mandatory)
4. **1 Book** (mandatory)
5. **1 Wildcard** (optional) — launch with `Anime / Manga` and `Video Game` only; add `Podcast / YouTuber` and `Artist / Band` later.

Two card types:
* **Canon Card** — your all-time 4+1. Changes rarely; it's your identity.
* **Now Card** — what you're into this month. Prompts a monthly re-visit and re-share; feeds a year-end recap.

---

## 2. Product Principles (Critical Constraints)

1. **Valuable without strangers.** Every feature in Phase 1 must deliver value between people who already know each other (friends, followers, group chats). Stranger matching is added only after the share loop is proven.
2. **Zero-signup creation, gated saving.** Anyone can build and download a card without an account. Saving a card, getting a permanent public URL, and comparing require a 1-click pseudonymous signup (alias + avatar; no real name/photo).
3. **Compare is the viral loop.** Every shared card carries a "Compare with me" CTA. A visitor must build their own card to see the compatibility result — every comparison is a new user.
4. **Explain every match.** Never show a bare score. Always show *why*: shared picks, shared genres, and especially shared *rare* picks ("You both love *Stalker* and Boards of Canada").
5. **Friends-first, single intent.** No dating mode at launch. Never mix dating and platonic users in shared spaces. Dating, if ever built, is a separate, verified, opt-in mode.
6. **No open DMs, ever.** Chat opens only after both users tap "Wave". The first message must be a reply to one of the other person's picks.
7. **Concentrate liquidity.** Stranger matches arrive in a **weekly Drop** (not daily) so each drop has enough users to produce good matches.
8. **Mobile-first PWA.** Next.js PWA that feels native on phones (bottom nav, gestures, installable) and cinematic on desktop. No App Store friction.
9. **Measure before building the next phase.** Each phase has go/no-go gates (Section 4). Do not build Phase N+1 features before Phase N gates are met.

---

## 3. Safety & Trust (Non-Negotiable)

* **Age:** Card creation and compare are open to 13+. Stranger matching, Waves, DMs, and Clubs are **18+ only** (age confirmation at signup; gate features server-side).
* **Mutual opt-in:** No message can be sent to a user who hasn't waved back.
* **Block & report** available on every profile, card, message, and Club from day one of any social feature.
* **Rate limits** on Waves, messages, and compares (per user + per IP).
* **Moderation:** Run every message through the OpenAI Moderation API before persisting/broadcasting. Store reports in a `reports` table for human review.
* **RLS:** Supabase Row Level Security on **all** tables. Users may only read/write messages in conversations or Clubs where they are an active participant.
* **Compliance awareness:** UK Online Safety Act and US state age-verification laws apply to stranger chat — keep chat features 18+ and auditable.

---

## 4. Phased Roadmap & Go/No-Go Gates

### Phase 1 — Card + Compare (build first, ~4–6 weeks)
* Card builder (Canon Card) with unified media search.
* Public card page `/c/[username]` with dynamic OG image.
* Downloadable share images (Story 9:16, square 1:1, OG 1.91:1).
* **Compare 1:1:** visitor builds card → sees compatibility score + explained overlap.
* **Group Compare:** shareable link for a friend group → leaderboard of who's most/least aligned, the "taste twin" pair, and the outlier.
* **Now Card** (monthly).
* Analytics (PostHog) instrumented on every funnel step.
* **NOT in Phase 1:** chat, stranger matching, embeddings, Redis, background jobs, billing.

**Gate to Phase 2:**
* ≥ 25% of shared-link visitors complete their own card.
* Viral coefficient ≥ 0.3 (new card-makers per existing card-maker).
* If neither is approached, iterate on the card/compare UX — do not add features.

### Phase 2 — Taste Twins (~6 weeks)
* **"This or That" swipe game:** rapid "Love / Meh / Haven't seen" on popular + niche titles. ~30 swipes ≈ 1 minute; enriches the taste profile far beyond 5 picks.
* Rarity-weighted matching (Section 6).
* **Weekly Drop:** top 3 taste twins (free) delivered at a fixed time.
* **Wave** mutual opt-in → 1:1 DMs (Supabase Realtime) with pinned comparison bar.
* Block/report/rate limits/moderation live.

**Gate to Phase 3:**
* ≥ 30% of mutual matches exchange 3+ messages.
* ≥ 20% week-4 retention among users who received a Drop.

### Phase 3 — Clubs + Pro + Partners
* **Clubs:** time-boxed (e.g., 7-day) groups of 8–15 taste-similar users around **one shared object** ("This week: 12 of you are listening to *[album]*. Room closes Sunday."). Daily prompts. Auto-archive at expiry.
* Pro subscription and billing.
* Sponsored card templates for studios/labels/publishers.
* Affiliate links on picks.
* Embedding-based matching once user count justifies it (≈10k+ profiles).

### Later (only if users demand it)
* Dating mode (separate, verified, opt-in, never mixed with friends spaces).
* Location-radius matching.
* Native app wrappers.

---

## 5. Monetization

1. **Pro (~$4–5/mo or ~$30/yr)** — priced like Letterboxd Pro, not a dating app:
   * Premium/holographic card themes
   * Deep taste stats ("your taste is 87% more obscure than average", genre/decade breakdowns)
   * Unlimited compare history, extra matches per Drop
   * See who compared with you
2. **Sponsored card templates** — studios, labels, publishers, festivals pay for themed card frames around releases/events. Likely the largest revenue line.
3. **Affiliate links** — Bookshop.org, vinyl retailers, streaming affiliate programs on each pick.

**Billing:** Polar.sh or Lemon Squeezy (Merchant of Record) for global tax compliance. Phase 3 only.

**Hosting note:** Vercel Hobby prohibits commercial use. Move to Vercel Pro or Cloudflare Pages before enabling payments or sponsors.

---

## 6. Matching Architecture

Do **not** use generative LLMs to compare users at runtime.

### Phase 1–2: Rarity-Weighted Overlap (deterministic, explainable)
Score between users A and B (normalize final score to 0–100):
* **Exact pick overlap:** for each shared media ID, add `w = log(N / df)` (IDF-style), where `N` = total profiles and `df` = profiles containing that item. Sharing an obscure pick counts far more than sharing a ubiquitous one.
* **Creator overlap:** shared director/author/artist/developer — half weight of exact overlap, same IDF weighting.
* **Genre/tag similarity:** cosine similarity over each user's genre/tag frequency vector (weighted by tag rarity).
* **Swipe agreement (Phase 2):** agreement on "Love" items, IDF-weighted; disagreement on "Love vs Meh" is a small penalty.
* **Wildcard:** +small bonus if both filled the same wildcard category. **Never penalize 4-card users** vs 5-card users.
* Output must include `shared_highlights` (top shared items, creators, genres, ordered by rarity) for UI explanations and conversation starters.

Item document frequency (`df`) lives in a `media_items` table counter updated on card save.

### Phase 3+: Hybrid Embeddings
Once profiles ≈10k+, add OpenAI `text-embedding-3-small` (1536-d) on a deterministic taste document, stored in `pgvector`. Final score = blend of cosine similarity and the rarity-weighted overlap above. Keep explanations driven by the deterministic overlap.

---

## 7. Tech Stack

### Phase 1 (keep it lean)
* **Framework:** Next.js (App Router) + TypeScript (strict)
* **Styling:** Tailwind CSS + `shadcn/ui` (Command palette for search, Drawer, Dialog)
* **Animation:** `motion` (Framer Motion) — card tilt physics, spring lock-in of picks, tactile micro-interactions
* **Share images:** `@vercel/og` (Satori)
* **DB & Auth:** Supabase (Postgres + Auth: Google/Apple OAuth + magic link)
* **Media API cache:** `media_items` table in Supabase (cache normalized metadata; refresh after 30 days). No Redis yet.
* **Analytics:** PostHog
* **Media APIs (server-side only, via `/api/media/search?type=&q=`):**
  * Film & TV: TMDB (attribution required per TMDB terms)
  * Album: MusicBrainz + Cover Art Archive (respect ~1 req/sec, set a proper User-Agent) — or Deezer public search as fallback
  * Book: Open Library (Google Books as fallback)
  * Anime/Manga: AniList GraphQL
  * Video Game: RAWG
  * Do **not** depend on Spotify Web API (restricted for new apps).

### Added in Phase 2
* Supabase Realtime (DMs) — unsubscribe on unmount to respect connection limits
* OpenAI Moderation API
* Scheduled Drop job: Supabase cron (`pg_cron`) or Inngest

### Added in Phase 3
* Upstash Redis (if search latency/rate limits demand it)
* pgvector + embeddings
* Polar.sh / Lemon Squeezy

### Free-tier guardrails
* Supabase free: 500 MB DB, 200 concurrent Realtime connections, 2M Realtime msgs/mo.
* `/api/health` endpoint pinged every 3 days by GitHub Actions cron to prevent Supabase free-tier pausing.

---

## 8. Database Schema

### Phase 1
```sql
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  avatar_url text,
  bio text,
  birth_year int,                     -- for 18+ gating of social features
  is_pro boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Normalized, cached media metadata (one row per external item)
create table media_items (
  id text primary key,                -- e.g. 'tmdb:movie:550', 'mb:release-group:<mbid>', 'ol:work:OL45883W'
  type text not null check (type in ('film','show','album','book','anime','game')),
  title text not null,
  creator text,
  year int,
  image_url text,
  genres text[] default '{}',
  tags text[] default '{}',
  pick_count int default 0,           -- document frequency for rarity weighting
  fetched_at timestamptz default now()
);

create table cards (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade, -- null for anonymous drafts
  kind text not null check (kind in ('canon','now')),
  period text,                        -- 'YYYY-MM' for Now cards, null for canon
  film_id text references media_items(id) not null,
  show_id text references media_items(id) not null,
  album_id text references media_items(id) not null,
  book_id text references media_items(id) not null,
  wildcard_category text check (wildcard_category in ('anime','game')),
  wildcard_id text references media_items(id),
  theme text default 'default',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create unique index on cards (user_id, kind, coalesce(period, ''));

create table compares (
  id uuid default gen_random_uuid() primary key,
  card_a uuid references cards(id) on delete cascade not null,
  card_b uuid references cards(id) on delete cascade not null,
  score int not null,                 -- 0-100
  shared_highlights jsonb,
  created_at timestamptz default now()
);

create table compare_groups (
  id uuid default gen_random_uuid() primary key,
  slug text unique not null,
  name text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);

create table compare_group_members (
  group_id uuid references compare_groups(id) on delete cascade,
  card_id uuid references cards(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (group_id, card_id)
);
```

### Phase 2 (add)
```sql
create table swipes (
  user_id uuid references profiles(id) on delete cascade,
  media_id text references media_items(id),
  verdict text check (verdict in ('love','meh','unseen')),
  created_at timestamptz default now(),
  primary key (user_id, media_id)
);

create table drops (
  id uuid default gen_random_uuid() primary key,
  scheduled_for timestamptz not null,
  created_at timestamptz default now()
);

create table matches (
  id uuid default gen_random_uuid() primary key,
  drop_id uuid references drops(id) on delete set null,
  user_a uuid references profiles(id) on delete cascade not null,
  user_b uuid references profiles(id) on delete cascade not null,
  score int not null,
  shared_highlights jsonb,
  a_waved boolean default false,
  b_waved boolean default false,
  status text check (status in ('pending','connected','archived')) default 'pending',
  created_at timestamptz default now(),
  unique (user_a, user_b)
);

create table messages (
  id uuid default gen_random_uuid() primary key,
  match_id uuid references matches(id) on delete cascade,
  club_id uuid,                       -- FK added in Phase 3
  sender_id uuid references profiles(id) on delete cascade not null,
  content text not null,
  reply_to_media_id text references media_items(id), -- first message must reply to a pick
  created_at timestamptz default now(),
  check ((match_id is not null) <> (club_id is not null))
);

create table blocks (
  blocker_id uuid references profiles(id) on delete cascade,
  blocked_id uuid references profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (blocker_id, blocked_id)
);

create table reports (
  id uuid default gen_random_uuid() primary key,
  reporter_id uuid references profiles(id) on delete set null,
  target_user_id uuid references profiles(id) on delete cascade,
  message_id uuid references messages(id) on delete set null,
  reason text not null,
  status text check (status in ('open','reviewed','actioned')) default 'open',
  created_at timestamptz default now()
);
```

### Phase 3 (add)
```sql
create table clubs (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  focus_media_id text references media_items(id) not null, -- the shared object
  max_members int default 15,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);

create table club_members (
  club_id uuid references clubs(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (club_id, user_id)
);

-- + profiles.taste_embedding vector(1536) with HNSW index when embeddings are introduced
```

---

## 9. Folder Structure

```text
src/
├── app/
│   ├── (marketing)/page.tsx          # Landing + instant card builder (zero signup)
│   ├── c/[username]/page.tsx         # Public card + "Compare with me" CTA + OG metadata
│   ├── compare/[id]/page.tsx         # 1:1 compare result (explained overlap)
│   ├── g/[slug]/page.tsx             # Group compare leaderboard
│   ├── (app)/
│   │   ├── layout.tsx                # App shell (mobile bottom nav / desktop sidebar)
│   │   ├── me/page.tsx               # My Canon + Now cards, stats
│   │   ├── swipe/page.tsx            # Phase 2: This-or-That game
│   │   ├── drops/page.tsx            # Phase 2: weekly taste twins
│   │   ├── chat/[matchId]/page.tsx   # Phase 2: DM with pinned comparison bar
│   │   └── clubs/[id]/page.tsx       # Phase 3: time-boxed Club
│   └── api/
│       ├── media/search/route.ts     # Unified search + media_items cache
│       ├── compare/route.ts          # Scoring + shared_highlights
│       ├── og/card/route.tsx         # Share image generator
│       ├── health/route.ts           # Supabase keep-alive
│       ├── messages/route.ts         # Phase 2: moderation + insert
│       └── webhooks/billing/route.ts # Phase 3
├── components/
│   ├── taste-card/                   # 3D card, slot picker, themes
│   ├── compare/                      # Score reveal, overlap explanation, group leaderboard
│   ├── chat/                         # Phase 2
│   └── ui/                           # shadcn/ui primitives
└── lib/
    ├── supabase/                     # Server & client helpers
    ├── media-providers/              # TMDB, MusicBrainz, OpenLibrary, AniList, RAWG adapters
    ├── media-types.ts                # Shared MediaItem interface
    ├── scoring.ts                    # Rarity-weighted overlap scoring
    └── analytics.ts                  # PostHog events
```

---

## 10. Coding & UX Standards

* **Build only the current phase.** Don't scaffold future-phase features unless asked.
* **Design quality:** tactile consumer-app feel — motion springs, subtle glassmorphism, bold typography, cover-art color extraction for ambient glows. The card itself gets the most design effort; it *is* the marketing.
* **Share-first:** every result screen (card, compare, group compare) has a one-tap share with a purpose-built image.
* **Explain, don't just score:** compare and match UIs always lead with shared rare picks, then shared creators, then genres.
* **Pinned comparison bar** at the top of every DM and Club showing both users' picks and shared highlights.
* **Strict type safety:** normalize every provider response into a single `MediaItem` interface before it leaves the server.
* **Instrument everything:** fire PostHog events for card_started, card_completed, card_shared, compare_viewed, compare_completed, group_joined — these power the phase gates.
* **Security:** RLS on all tables; API keys server-side only; validate all input with zod.
