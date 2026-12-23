# Pressed-Flower Diary

An interactive handmade birthday gift diary featuring a creator setup wizard, a countdown opening gate, a brass PIN clasp reveal, a torn birthday ticket cover, memory rooms and mini-games, pressed botanical pages, a wax-sealed letter, a floating Shin-chan companion, live Creator–Guest chat & reactions via Supabase Realtime, optional Gemini AI mascot replies, and a multi-stage birthday cake finale.

---

## Key Features

### Creator Flow (Setup Wizard & Live Dashboard)
- **10-step Setup Wizard**: Customize recipient and sender names, PIN clasp length (4 or 6 digits) with hints, Polaroid photo gallery, taped keepsake posters, ribbon drawer notes, promises, playful 4-option quiz, personal letter & P.S., voice note recording/upload, background soundtrack, Shin-chan mascot expressions/stickers/messages, chapter intros, scheduled opening countdown (date, time, IANA timezone, manual override), and birthday finale (video, cake flavor/topping, candles, birthday song, surprise letter).
- **Live Preview Modal**: Preview the desktop and mobile guest experience directly inside the wizard with an isolated sandbox chat mode.
- **Creator Live Dashboard**:
  - Supabase email/password authentication (`auth.uid()` ownership enforced via RLS).
  - Save drafts (`draft_data`) and publish sanitized guest snapshots (`published_data` with plaintext PIN and private creator notes stripped).
  - Generate and rotate invite links (`/?gift=<slug>&invite=<token>`), inspect active guest sessions, issue 24-hour cross-device recovery codes, and revoke sessions.
  - Monitor real-time guest presence, visited chapters, and chronological activity timeline (`joined`, `unlocked`, `scene_viewed`, `game_completed`, `letter_opened`, `cake_cut`, `message_sent`).
  - Toggle live runtime controls (`chat_enabled`, `ai_enabled`, `chat_mode`: `ai | creator | hybrid`, `auto_react_enabled`), trigger live mascot reactions, and send live emoji reactions (`quick`, `storm`, or `message` overlay).

### Guest Flow (Interactive Birthday Diary)
- **Opening Countdown Gate**: Scheduled countdown rendered in the chosen timezone using server-synchronized time (`serverNow`), optional photo gallery, customizable themes, sleeping/interactive Shin-chan companion, and optional countdown chat before unlock.
- **Scene 0 — Brass Clasp Lock**: 4- or 6-digit PIN clasp with hints, rate-limiting, cross-device recovery code option, and Shin-chan feedback.
- **Scene 1 — Torn Ticket Cover**: Interactive ribbon pull & torn admission ticket reveal.
- **Scene 2 — Our Story Scroll**: Smooth-scrolled Polaroid strip, taped posters, together-days counter, and pressed botanical narrative.
- **Rooms 3–9 — Interactive Keepsakes & Mini-Games**:
  - **Room 3 (Foggy Window)**: Wipe condensation off a rainy canvas window to reveal photos.
  - **Room 4 (Memory Garden)**: Botanical card-matching memory game.
  - **Room 5 (Ribbon Drawer)**: Pull hanging silk ribbons to unroll personal notes.
  - **Room 6 (Pop Quiz)**: Custom 4-choice relationship quiz with per-answer reactions.
  - **Room 7 (Record Player)**: Vinyl turntable for the recorded/uploaded voice note and ambient background soundtrack.
  - **Room 9 (Promises)**: Interactive botanical pledge checklist.
  - **Room 8 (Wax-Sealed Letter)**: Break the wax seal for typewriter letter reveal and flip-over P.S.
- **Scene 10 — Birthday Cake & Finale**: Built-in or YouTube birthday video stage, celebration fireworks, microphone/tap candle-blowing cake, custom birthday song playback, interactive cake-cutting stage, and final surprise keepsake reveal.
- **Shin-chan Companion & Chat Drawer**: Draggable floating companion across scenes, scripted Shin-chan intermission moments (including dodging "No" button option), and live Creator + AI chat drawer.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Framer Motion, GSAP (`DrawSVGPlugin`, `ScrollTrigger`, `Flip`, `SplitText`, `MotionPathPlugin`), Lenis, `@tsparticles/react` (`@tsparticles/slim`), `canvas-confetti`, `lucide-react`, Web Audio API (`DiaryAudioEngine`).
- **Backend**: Node.js + Express (`server.ts`) mounting Vite middleware in development and serving `dist/` in production.
- **Database, Auth, Storage & Realtime**: Supabase (`@supabase/supabase-js`) with PostgreSQL, Row Level Security (RLS), Supabase Auth, Storage (`diary-audio` bucket), and Broadcast + Postgres Changes + Presence channels.
- **AI Integration (Optional)**: `@google/genai` SDK (`ai.interactions.create`, model `gemini-helium`) via server-side endpoints only.

---

## Project Structure

```text
.
├── index.html                  # HTML entry, typography links & OpenGraph metadata
├── metadata.json               # App name, permissions (microphone), Gemini capability
├── package.json                # Dependencies and npm scripts
├── server.ts                   # Express API server + Vite dev / static production server
├── supabase.schema.sql         # Idempotent PostgreSQL schema, RLS policies & Realtime setup
├── tsconfig.json               # TypeScript configuration
├── vite.config.ts              # Vite + React + Tailwind v4 + src/assets static copy plugin
├── server/
│   ├── clients.ts              # Lazy Supabase admin, Gemini client & Realtime Broadcast REST helper
│   ├── promptBuilder.ts        # Shin-chan system prompt & expression normalizer
│   └── security.ts             # scrypt PIN hashing, HMAC token/channel derivation, cookies & rate limits
├── public/
│   └── assets/aistudio/        # Built-in birthday finale MP4 video and poster thumbnail
└── src/
    ├── App.tsx                 # Root mode switcher (SetupWizard vs. Guest diary scenes)
    ├── main.tsx                # React mount & Web Animations keyframe guard
    ├── index.css               # Tailwind v4 setup, paper textures & botanical theme tokens
    ├── assets/
    │   ├── images/             # Default diary photography & dried flower artwork (imported by Vite)
    │   └── mascot/             # 10 default transparent Shin-chan PNGs & chat stickers
    ├── components/
    │   ├── PaperShell.tsx      # Outer paper shell, particle petals, audio mute & navigation
    │   ├── companion/          # GiftCompanion, MascotAvatar, MascotChatDrawer, ShinchanIntermissionOverlay
    │   ├── illustrations/      # Hand-drawn SVG florals, washi tape & animated birthday script
    │   ├── reactions/          # Live EmojiReactionOverlay (hearts, storm, confetti, message banner)
    │   ├── scenes/             # CountdownScreen, Scene0Lock, Scene1Ticket, Scene2Story, Scene10Finale + rooms/ & finale/
    │   ├── ui/                 # ChapterIntroBand, ErrorBoundary, SafeImage
    │   └── wizard/             # 10-step SetupWizard & Live creator dashboard panels
    ├── context/
    │   ├── DiaryContext.tsx    # Diary state, local persistence, audio controls & scene navigation
    │   └── LiveContext.tsx     # Creator auth, guest session bootstrap, Realtime sync & optimistic chat
    ├── data/sampleDiary.ts     # Default template diary data & Shin-chan moment defaults
    ├── hooks/                  # useTimeoutRegistry unmount-safe timer hook
    ├── services/               # liveApi.ts, supabaseClient.ts, diaryStorage.ts, configValidation.ts
    ├── types/                  # diary.ts and live.ts TypeScript interfaces
    └── utils/                  # audio.ts, audioUpload.ts, countdownTime.ts, imageCompress.ts, intermission.ts, liveActivity.ts, youtube.ts
```

---

## Prerequisites

- **Node.js** 20+ (or **Bun** for fast test/package operations)
- A **Supabase** project (required for cloud save/publish, creator auth, audio uploads, guest sessions, and Realtime chat/presence)
- A **Google Gemini API key** (optional — only needed for AI Shin-chan chat replies; creator-guest chat and all diary pages work without it)

---

## Environment Variables

Copy `.env.example` to `.env` (never commit `.env`):

```bash
cp .env.example .env
```

| Variable | Scope | Required | Description |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Server | For Live Mode | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | For Live Mode | Supabase `service_role` secret key (never expose to browser) |
| `SUPABASE_AUDIO_BUCKET` | Server | Optional | Storage bucket name for uploaded audio (`diary-audio` by default) |
| `SESSION_SECRET` | Server | **Yes in Prod** | Persistent secret (`>= 16` chars) used for HMAC hashes of guest sessions, invite tokens, resume codes, and Realtime channels |
| `GEMINI_API_KEY` | Server | Optional | Google Gemini API key for Shin-chan AI replies |
| `APP_URL` | Server | Optional | Public origin URL used when generating share links (`https://your-domain.com`) |
| `VITE_SUPABASE_URL` | Client | For Live Mode | Same Supabase project URL exposed to Vite browser auth/Realtime |
| `VITE_SUPABASE_ANON_KEY` | Client | For Live Mode | Supabase public `anon` key for creator Auth & Realtime WebSocket connections |

> **Important**: Never put `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `SESSION_SECRET` in `VITE_*` variables or frontend code.

---

## Supabase Setup

1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** and run the entire [`supabase.schema.sql`](./supabase.schema.sql) script. It is idempotent and creates:
   - `public.diaries` (ownership, slug, status, scrypt PIN hash, HMAC invite hash)
   - `public.diary_configs` (separated `draft_data` and sanitized `published_data`)
   - `public.diary_runtime_controls` (live chat/AI mode toggles)
   - `public.diary_guest_sessions` (hashed guest session & recovery code state)
   - `public.diary_messages` (guest, creator, and AI chat messages with idempotency index)
   - `public.diary_mascot_events` (live mascot reaction triggers)
   - Strict Row Level Security policies (`anon` revoked on all tables; `authenticated` limited to `auth.uid()` owned diaries; `service_role` granted explicit privileges).
   - `supabase_realtime` publication registrations for `diary_messages`, `diary_runtime_controls`, `diary_mascot_events`, and `diary_guest_sessions`.
3. Enable **Email/Password Auth** in Supabase Authentication settings so creators can sign up and sign in on the Live tab.
4. Ensure **Realtime** is enabled in your Supabase project (used for instant REST Broadcast delivery, Presence tracking, and Postgres Changes).
5. Audio uploads automatically create the public `diary-audio` Storage bucket on first upload via the server (`ensureAudioBucket`), or you can pre-create a public bucket named `diary-audio` (12 MB max file size).

---

## Gemini AI Integration (Optional)

- Implemented server-side in `server.ts` (`generateShinchanReply`) and `server/promptBuilder.ts` using `@google/genai` (`ai.interactions.create` with `gemini-helium` and structured JSON output for `reply` + `expression`).
- Used in three places:
  1. Automatic replies to guest chat when `ai_enabled` is true and `chat_mode` is `ai` or `hybrid` (`POST /api/guest/messages`).
  2. On-demand creator trigger (`POST /api/creator/diaries/:id/ai-reply`).
  3. Creator Live Preview sandbox test chat (`POST /api/ai/chat`).
- If `GEMINI_API_KEY` is omitted, creator-to-guest real-time chat continues working normally without AI responses.

---

## Media & Assets

- `src/assets/images/`: Default couple photo, dried flower corner artwork, wax envelope image, and Polaroid samples bundled via Vite (plus copied to `dist/src/assets/` by `vite.config.ts`).
- `src/assets/mascot/`: 10 pre-cropped transparent PNGs for all 8 Shin-chan expressions (`idle`, `happy`, `thinking`, `confused`, `surprised`, `sleeping`, `crying`, `celebrating`) and chat stickers (`chat_love.png`, `chat_thumbs.png`).
- `public/assets/aistudio/`: Built-in birthday finale video (`.mp4`) and poster (`.jpg`).

---

## Running Locally

Install dependencies:

```bash
npm install
```

Start the Express + Vite development server on port `3000`:

```bash
npm run dev
```

Type-check and run unit tests:

```bash
npm run lint
bun test src/utils/intermission.test.ts src/utils/liveActivity.test.ts
```

Build for production and start the Node server:

```bash
npm run build
npm start
```

---

## Production & Security Notes

- Always set a strong, persistent **`SESSION_SECRET`** in production. If unset, `server/security.ts` generates a random secret per boot, which will invalidate existing invite links, guest sessions, and resume codes on server restart.
- Set **`APP_URL`** to your deployed HTTPS URL so published share links point to the right host.
- Guest PINs are hashed with salted `crypto.scryptSync` and verified in constant time (`crypto.timingSafeEqual`). Plaintext `pin` and `creatorNotes` are stripped from guest snapshots (`sanitizePublishedDiary` & `buildLockOnlySnapshot`).
- Guest sessions use `HttpOnly; Secure; SameSite=None; Partitioned` cookies plus optional bearer token fallback for cross-origin/iframe previews, backed by origin verification and per-route rate limiting.
