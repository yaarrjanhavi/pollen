# Pollen: *grow something together*

A tiny, calm, shared pixel-art garden for two people. Each person waters the same plant once a day in their own timezone, leaves tiny notes on the garden sign, answers an optional daily question, and watches their garden bloom together.

## Features

- **No accounts or passwords**: Uses Supabase Anonymous Auth + `localStorage`, plus a personal `"Save my garden"` recovery code (`PLN-XXXX-XXXX`) so either person can return even after clearing browser storage.
- **Exactly 2 people per garden**: Person A picks one of 5 seeds (`cherry_blossom`, `sunflower`, `tulip`, `cactus`, `bonsai`) and shares `/join/CODE` via the Web Share API (with clipboard copy fallback). A third visitor is blocked from joining or reading.
- **Once-per-local-day watering**: Enforced in both the UI and Postgres (`UNIQUE (member_id, local_date)`).
  - `+1` growth point when at least one person waters that day.
  - `+2` total when both water (`Double Water Bloom` with golden pollen sparkles and chime).
- **Kind growth rules**: Stages at `0` (Seed), `3` (Sprout), `8` (Small Plant), `15` (Bud), `25` (Bloom), `40` (Full Bloom), plus new flowering variants every `+15` points after 40. Plants look thirsty after 3 unwatered days and wilted after 7, never die, and perk right back up when watered.
- **Shared streak & keepsake decorations**: Streak milestones at `7` (Butterfly & Bee), `14` (Cedar Bench & Lantern), and `30` days (Pebble Pond & Night Fireflies).
- **Live sync & small connections**: Real-time watering updates, tap-the-plant tiny notes (max 80 chars, last 20 in Garden Log), rate-limited `"Sparkle"` (thinking of you) bursts, and a daily prompt.
- **Privacy-first local weather sky**: Optional `LOCAL SKY` toggle uses browser geolocation rounded to 1 decimal place (`~11 km`) with the keyless [Open-Meteo](https://open-meteo.com/) API to show clear, cloudy, mist, rain, storm, or snow pixel weather in memory only; nothing about your location or weather is ever saved.
- **Web Audio API sound effects**: Gentle procedural sounds (water trickle, chimes, rustle, partner bell) and optional nature ambient layer, muted/unmuted anytime and respecting `prefers-reduced-motion`.
- **Extras**: Downloadable pixel garden postcard PNG and opt-in daily browser reminder.

## Folder Structure

```text
pollen/
├── index.html
├── package.json
├── vite.config.js
├── vercel.json                 # SPA rewrite (keeps /api/pollen intact and routes /join/CODE)
├── .env.example
├── api/
│   └── pollen.js               # Vercel Serverless Function for Upstash Redis (zero SQL option)
├── public/
│   └── favicon.svg             # Pixel cherry blossom favicon
├── supabase/
│   └── schema.sql              # Optional Supabase SQL tables, RLS policies, RPCs, Realtime
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles/
    │   └── global.css          # CSS variables palette, responsive mobile-first layout
    ├── data/
    │   ├── plants.js           # Plant configs, stages, health rules (+ guide to add plants)
    │   ├── decorations.js      # Streak milestone keepsakes (+ guide to add decorations)
    │   └── prompts.js          # Curated daily gentle questions
    ├── lib/
    │   ├── backend.js          # Auto-selects Upstash Redis (/api/pollen), Supabase, or local fallback
    │   ├── redisBackend.js     # Client adapter for /api/pollen (Upstash Redis)
    │   ├── supabaseClient.js   # Supabase Anonymous Auth, RPCs, and Realtime subscriptions
    │   ├── localBackend.js     # LocalStorage + BroadcastChannel fallback when no cloud backend is set
    │   ├── sound.js            # Web Audio API synth SFX & nature ambient
    │   ├── shareCard.js        # Offscreen pixel postcard PNG generator
    │   └── time.js             # Local date, time-of-day sky, relative time formatting
    └── components/
        ├── GardenCanvas.jsx    # 160x128 pixel-art renderer (dawn/day/dusk/night, plants, decorations)
        ├── GardenLog.jsx       # Daily prompt, last 20 notes, milestone tracker
        ├── GardenView.jsx      # Main responsive workspace + bottom thumb dock / side panel
        ├── NoteModal.jsx       # Tap-the-plant tiny note composer
        ├── Onboarding.jsx      # Create garden, /join/CODE flow, save-code recovery
        ├── PixelIcons.jsx      # Crisp inline SVG pixel icons
        └── SaveModal.jsx       # Recovery code, invite link, postcard download, reminder toggle
```

---

## Cloud Backend Option A: Upstash Redis on Vercel (Zero SQL, Recommended)

1. Open your project in **Vercel** -> **Storage** (or **Integrations** / **Marketplace**) and add **Upstash Redis** (free tier).
2. Connect it to your Pollen project. Vercel automatically sets `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`).
3. Go to **Deployments** -> `...` -> **Redeploy**.
4. Pollen automatically detects `/api/pollen` and uses Upstash Redis with zero SQL tables or extra keys to copy.

---

## Cloud Backend Option B: Supabase Setup (Free Tier)

1. Create a new project at [supabase.com](https://supabase.com).
2. Enable **Anonymous Sign-Ins**:
   - Go to **Authentication -> Providers -> Anonymous Sign-Ins** and toggle it **On**, then save.
3. Run the database schema:
   - Open **SQL Editor -> New query**.
   - Copy the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and run it.
   - This creates the 4 tables (`gardens`, `members`, `waterings`, `notes`), enables **Row Level Security (RLS)** on every table, creates the `SECURITY DEFINER` RPCs (`create_garden`, `peek_invite`, `join_garden`, `recover_garden_member`, `water_plant`, `send_ping`), and enables **Realtime** on all 4 tables.
4. Copy your project credentials from **Project Settings -> API**:
   - `Project URL` -> `VITE_SUPABASE_URL`
   - `anon public` key -> `VITE_SUPABASE_ANON_KEY`

### Summary of RLS Policies

- **`gardens`**: `SELECT` allowed only when `public.is_garden_member(id)` is true (`auth.uid()` exists in `members` for that garden).
- **`members`**: `SELECT` allowed only for `public.is_garden_member(garden_id)`. `UPDATE` allowed only for `user_id = auth.uid()`. Recovery codes are stored as SHA-256 hashes (`recovery_code_hash`) and never returned by queries.
- **`waterings`**: `SELECT` allowed only for `public.is_garden_member(garden_id)`. Watering mutations go through the `water_plant` RPC, which enforces `unique (member_id, local_date)`.
- **`notes`**: `SELECT` and `INSERT` allowed only when `public.is_garden_member(garden_id)` and `public.is_my_member(member_id)` are true. `DELETE` allowed only for the author (`public.is_my_member(member_id)`).

---

## Deploying to Vercel

1. Push this repository to GitHub (or GitLab/Bitbucket).
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Framework preset: **Vite** (Build command: `npm run build`, Output directory: `dist`).
4. Add the two **Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. The included `vercel.json` rewrites `/join/CODE` routes to `index.html` cleanly.

---

## Local Development

```bash
npm install
cp .env.example .env   # Optional: add your Supabase URL & anon key
npm run dev
```

If `.env` is not configured, Pollen runs in **local preview mode** using `localStorage` and `BroadcastChannel` so you can still test two-tab watering, invite links, and 3rd-person blocking locally on `localhost`.

## Extending Plants & Decorations

- **New plants**: Add your plant config in `src/data/plants.js`, allow its key in the `gardens.plant_type` check constraint in `supabase/schema.sql`, and add its pixel sprite branch inside `drawPlant()` in `src/components/GardenCanvas.jsx`.
- **New decorations**: Add your decoration in `src/data/decorations.js` and draw it inside `drawDecorations()` in `src/components/GardenCanvas.jsx`.
