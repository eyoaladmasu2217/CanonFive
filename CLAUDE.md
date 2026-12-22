# CLAUDE.md — Project Context & Engineering Specification

## 1. Product Vision & Core Concept
We are building a **cultural taste-matching social platform** that connects pseudonymous users based on their deep media preferences. 

### The Core Hook: The "4+1" Taste Card
Users build a compact, expressive "cultural fingerprint" consisting of **4 mandatory core picks** and **1 optional wildcard pick**:
1. **1 Album** (Mandatory)
2. **1 TV Show** (Mandatory)
3. **1 Film** (Mandatory)
4. **1 Book** (Mandatory)
5. **1 Wildcard** (Optional — user selects category: `Anime / Manga`, `Video Game`, `Podcast / YouTuber`, or `Artist / Band`)

### Strategic Product Rules (Critical Design Constraints)
To avoid the failure modes of random chat sites (empty queues, bots, zero retention) and external link directories (users leaving the site immediately), the product enforces these four mechanics:
1. **Zero-Signup Card Creation -> Gated Connection:** Anyone can search media, build their 4+1 Taste Card, and download/share a high-craft visual card image without an account. Viewing matches, messaging, or joining rooms requires a 1-click pseudonymous signup (alias + avatar, no real name/photo required).
2. **Keep Users In-App (Micro-Rooms over External Links):** Do not export users to external Reddit/Discord links as the primary flow. Instead, auto-assign users into native **Micro-Rooms** (small group chats of 8–15 users clustered by high taste similarity) alongside 1-on-1 match DMs.
3. **Scheduled Drops + Async Matching:** Do not rely on a 24/7 synchronous random queue. Concentrate liquidity using **Scheduled Taste Drops** (e.g., daily at 8:00 PM) where users receive curated top taste-twins, supplemented by asynchronous 1-on-1 messaging so users never stare at an empty loading spinner.
4. **Mobile-First Web App (PWA):** Build a Next.js Progressive Web App that feels like a native mobile app on phones (bottom navigation, touch gestures, full-screen PWA manifest) while rendering a rich cinematic layout on desktop. This maximizes viral click-through from social media links without App Store friction.

---

## 2. Monetization Strategy
The architecture must support a **Freemium Consumer Subscription** model from day one:
* **Free Tier:** Create & share 4+1 Taste Card, access assigned Micro-Room, receive 1–2 curated 1-on-1 matches per Scheduled Drop.
* **Pro Tier ($7–$15/mo):** Unlimited match unlocks per drop, location-radius filtering (match locally vs. globally), intent filtering (Platonic Friends / Dating / Creative Collaborators), "Spotlight" queue boosts, and exclusive holographic card themes.
* **Payment Infrastructure:** Use **Polar.sh** or **Lemon Squeezy** (Merchant of Record) to handle global subscriptions, Apple Pay/cards, and international tax compliance out of the box.

---

## 3. Tech Stack & Free-Tier Infrastructure ($0 Launch Budget)

### Frontend (High-Craft Consumer UI)
* **Framework:** Next.js (App Router) + TypeScript
* **Styling:** Tailwind CSS + `shadcn/ui` (accessible primitives: Command palette for search, Drawers, Modals)
* **Animations:** `motion` (Framer Motion) — mandatory for 3D card tilt physics, spring transitions when locking in picks, and tactile micro-interactions
* **Visual Polish:** Magic UI / Aceternity UI patterns (holographic foil shaders, spotlight borders, ambient mesh gradients)
* **OG & Shareable Card Generation:** `@vercel/og` (Satori) to render crisp, downloadable PNG Taste Cards on the edge for TikTok, X, Instagram Stories, and Discord previews.

### Backend, Database & Real-Time
* **Database, Auth & Realtime:** **Supabase (PostgreSQL)**
  * `Supabase Auth`: Google/Apple OAuth + Magic Link email (pseudonymous profiles).
  * `pgvector`: Native vector similarity search for AI taste matching.
  * `Supabase Realtime`: WebSockets for Micro-Rooms and 1-on-1 DMs.
* **Caching Layer (Mandatory):** **Upstash Redis** — Cache all external media API search queries and metadata payloads for 30 days to stay well within free API rate limits and achieve <15ms search responses.
* **Background Jobs / Cron:** **Inngest** (or Trigger.dev) — Handles batch matching during Scheduled Drops without serverless timeouts.

### External Media APIs (Unified Search)
Build a unified server-side search endpoint (`/api/media/search?type=...&q=...`) with Redis caching:
* **Film & TV:** TMDB API
* **Album & Artist:** MusicBrainz API + Cover Art Archive (or Spotify Web API)
* **Book:** Open Library API / Google Books API
* **Anime / Manga:** AniList GraphQL API
* **Video Game:** RAWG API

### AI & Safety
* **Embeddings:** OpenAI `text-embedding-3-small` (1536 dimensions)
* **Moderation:** OpenAI Moderation API (free endpoint — run every chat message through this before persisting/broadcasting to prevent spam and explicit abuse)

### Hosting & Free-Tier Guardrails
* **Hosting:** **Cloudflare Pages** (via `@cloudflare/next-on-pages`) or **Vercel**. *(Note: Vercel Hobby prohibits commercial apps; move to Cloudflare Pages free tier or Vercel Pro before enabling paid subscriptions).*
* **Supabase Free Tier Limits to Respect:**
  * 500 MB DB storage, 200 concurrent Realtime connections, 2M Realtime messages/mo.
  * **7-Day Pause Prevention:** Include a lightweight `/api/health` endpoint pinged every 3 days via GitHub Actions cron so the free Supabase instance never pauses.
  * **Connection Discipline:** Unsubscribe from Supabase Realtime channels immediately on component unmount (`useEffect` cleanup) to preserve the 200-connection ceiling.

---

## 4. AI Matchmaking Architecture

Do **not** use generative LLMs to compare pairs of users at runtime. Use single-pass vector embeddings + hybrid SQL scoring:

1. **Metadata Enrichment:** When a user saves/updates their 4+1 Taste Card, compile the rich metadata for each selected item (Title, Creator/Director/Author, Release Decade, Genres, Mood/Theme Tags, Synopsis keywords).
2. **Taste Document Synthesis:** Format into a deterministic structured string:
   ```text
   FILM: {title} ({year}) | Genres: {genres} | Themes: {tags}
   SHOW: {title} ({year}) | Genres: {genres} | Themes: {tags}
   ALBUM: {title} by {artist} ({year}) | Genres: {genres} | Mood: {tags}
   BOOK: {title} by {author} ({year}) | Genres: {genres} | Themes: {tags}
   WILDCARD [{category}]: {title} ({year}) | Genres: {genres} | Themes: {tags}
   ```
3. **Vector Generation:** Call `text-embedding-3-small` once on save and store the 1536-float vector in `profiles.taste_embedding`.
4. **Hybrid Similarity Query:** Query top matches in PostgreSQL using cosine similarity (`1 - (a <=> b)`) plus deterministic bonuses:
   * Base score: Cosine similarity (`0.0` to `1.0`).
   * Exact title overlap bonus: `+0.05` per identical media ID shared between users.
   * Wildcard category alignment bonus: `+0.03` if both users filled the 5th slot with the same category (e.g., both picked `Anime / Manga`).
   * Never penalize 4-card users when matching against 5-card users.

---

## 5. Core Database Schema (Supabase PostgreSQL)

```sql
-- Enable pgvector
create extension if not exists vector;

-- User Profiles & Taste Cards
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  avatar_url text,
  bio text,
  intent text check (intent in ('friends', 'dating', 'creative', 'any')) default 'any',
  city text,
  is_pro boolean default false,
  -- 4+1 Media Picks stored as structured JSONB (id, title, creator, year, poster_url, genres, tags)
  film_pick jsonb not null,
  show_pick jsonb not null,
  album_pick jsonb not null,
  book_pick jsonb not null,
  wildcard_category text check (wildcard_category in ('anime', 'game', 'podcast', 'artist', null)),
  wildcard_pick jsonb,
  -- Vector embedding for AI matching
  taste_embedding vector(1536),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- HNSW index for fast approximate nearest neighbor search
create index on profiles using hnsw (taste_embedding vector_cosine_ops);

-- Curated Matches (Generated during Scheduled Drops or Pro unlocks)
create table matches (
  id uuid default gen_random_uuid() primary key,
  user_a uuid references profiles(id) on delete cascade not null,
  user_b uuid references profiles(id) on delete cascade not null,
  similarity_score float not null,
  shared_highlights jsonb, -- e.g., overlapping genres/titles for conversation starters
  status text check (status in ('pending', 'accepted', 'archived')) default 'pending',
  created_at timestamptz default now(),
  unique(user_a, user_b)
);

-- Taste-Cluster Micro-Rooms (8-15 users per room)
create table micro_rooms (
  id uuid default gen_random_uuid() primary key,
  name text not null, -- e.g., "Neo-Noir & Trip-Hop Club #4"
  vibe_tags text[] default '{}',
  centroid_embedding vector(1536),
  max_members int default 15,
  expires_at timestamptz,
  created_at timestamptz default now()
);

create table micro_room_members (
  room_id uuid references micro_rooms(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (room_id, user_id)
);

-- Unified Messages (supports both 1-on-1 matches and Micro-Rooms)
create table messages (
  id uuid default gen_random_uuid() primary key,
  match_id uuid references matches(id) on delete cascade,
  room_id uuid references micro_rooms(id) on delete cascade,
  sender_id uuid references profiles(id) on delete cascade not null,
  content text not null,
  created_at timestamptz default now(),
  check (
    (match_id is not null and room_id is null) or
    (match_id is null and room_id is not null)
  )
);
```

---

## 6. Recommended Folder Structure

```text
src/
├── app/
│   ├── (marketing)/page.tsx         # Landing + instant 4+1 Taste Card builder (zero signup)
│   ├── card/[username]/page.tsx     # Public shareable Taste Card page + dynamic OG metadata
│   ├── (app)/
│   │   ├── layout.tsx               # App shell (mobile bottom nav + desktop sidebar)
│   │   ├── drops/page.tsx           # Daily Scheduled Drop & top 1-on-1 taste twins
│   │   ├── rooms/page.tsx           # Assigned Micro-Rooms list
│   │   ├── rooms/[id]/page.tsx      # Real-time Micro-Room chat + pinned member cards
│   │   └── chat/[matchId]/page.tsx  # Real-time 1-on-1 DM + side-by-side Taste Card header
│   └── api/
│       ├── media/search/route.ts    # Unified 5-media search + Upstash Redis cache
│       ├── taste/embed/route.ts     # Enriches picks + generates OpenAI vector
│       ├── og/card/route.tsx        # @vercel/og dynamic social share PNG generator
│       ├── messages/route.ts        # OpenAI Moderation check + message insert
│       ├── webhooks/billing/route.ts# Polar.sh / Lemon Squeezy Pro subscription sync
│       └── health/route.ts          # Keep-alive endpoint for Supabase free tier
├── components/
│   ├── taste-card/                  # Interactive 3D holographic 4+1 card & slot picker modals
│   ├── chat/                        # Realtime message list, pinned compatibility banner
│   └── ui/                          # shadcn/ui primitives
└── lib/
├── supabase/                    # Server & client Supabase helpers
├── redis.ts                     # Upstash Redis client & cache wrappers
├── media-providers/             # TMDB, MusicBrainz, OpenLibrary, AniList, RAWG adapters
└── matching.ts                  # Hybrid vector + exact-overlap scoring logic
```

7. Coding & UX Standards for Claude Code

• Design Quality: Prioritize tactile consumer-app aesthetics. Every card interaction should feel physical (use motion springs, subtle glassmorphism, high-contrast typography, and cover art color extraction for ambient glows).
• Chat UX: Always pin a compact comparison bar at the top of 1-on-1 chats and Micro-Rooms showing both users' 4+1 picks and shared genres so users never run out of things to talk about.
• Strict Type Safety: Use TypeScript across all API adapters, normalizing responses from TMDB, MusicBrainz, Open Library, AniList, and RAWG into a single MediaItem interface before returning to the client.
• Security & RLS: Enable Supabase Row Level Security (RLS) on all tables. Users may only read/write messages in matches or micro_rooms where they are an active participant.