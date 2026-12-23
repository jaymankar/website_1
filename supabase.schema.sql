-- ============================================================================
-- Pressed-Flower Diary — Supabase PostgreSQL Schema & RLS Policies
-- File: supabase.schema.sql
--
-- Safety notes:
--   * Strictly non-destructive and idempotent (no DROP TABLE, TRUNCATE, DELETE).
--   * Safe to review and run in the Supabase SQL Editor on a fresh project.
--   * Enables Row Level Security (RLS) on every table.
--   * Zero direct `anon` access to private drafts, PIN hashes, sessions, or chat.
--   * Creators access only their own diaries via Supabase Auth (`auth.uid()`).
--   * Guest access flows strictly through verified server-side endpoints using
--     the Supabase service-role key AFTER validating hashed invite/session tokens.
--   * Future Personal Memory System (`agent.md`, `memory.md`, skill files) is
--     intentionally excluded from this migration and reserved for a separate
--     additive migration later.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared trigger helper: keep updated_at current on row updates
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. public.diaries
--    Core diary record, ownership link, publication state, and hashed secrets.
--    Note: PIN and invite tokens are stored ONLY as salted scrypt hashes.
-- ----------------------------------------------------------------------------
create table if not exists public.diaries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null,
  status text not null default 'draft',
  pin_length smallint not null default 4,
  pin_hash text,
  share_token_hash text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint diaries_slug_unique unique (slug),
  constraint diaries_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,62}[a-z0-9])$'),
  constraint diaries_status_check check (status in ('draft', 'published')),
  constraint diaries_pin_length_check check (pin_length in (4, 6)),
  constraint diaries_published_requires_secrets check (
    status <> 'published'
    or (pin_hash is not null and share_token_hash is not null)
  )
);

comment on table public.diaries is
  'Top-level birthday diary owned by a Supabase Auth creator. Never exposes plaintext PINs or invite tokens.';

create index if not exists idx_diaries_owner_id
  on public.diaries (owner_id, updated_at desc);

create unique index if not exists idx_diaries_share_token_hash
  on public.diaries (share_token_hash)
  where share_token_hash is not null;

drop trigger if exists trg_diaries_updated_at on public.diaries;
create trigger trg_diaries_updated_at
  before update on public.diaries
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. public.diary_configs
--    Separates mutable creator draft data from the sanitized guest snapshot.
--    Server publish flow strips `pin` and private creator fields from published_data.
-- ----------------------------------------------------------------------------
create table if not exists public.diary_configs (
  diary_id uuid primary key references public.diaries (id) on delete cascade,
  draft_data jsonb not null default '{}'::jsonb,
  published_data jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint diary_configs_draft_is_object check (jsonb_typeof(draft_data) = 'object'),
  constraint diary_configs_published_is_object check (
    published_data is null or jsonb_typeof(published_data) = 'object'
  ),
  constraint diary_configs_version_positive check (version >= 1)
);

comment on table public.diary_configs is
  'Stores creator draft configuration separately from the sanitized guest-facing published snapshot.';

drop trigger if exists trg_diary_configs_updated_at on public.diary_configs;
create trigger trg_diary_configs_updated_at
  before update on public.diary_configs
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. public.diary_runtime_controls
--    Live creator controls synchronized in real time to the guest experience.
-- ----------------------------------------------------------------------------
create table if not exists public.diary_runtime_controls (
  diary_id uuid primary key references public.diaries (id) on delete cascade,
  chat_enabled boolean not null default true,
  ai_enabled boolean not null default true,
  chat_mode text not null default 'hybrid',
  auto_react_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint diary_runtime_controls_mode_check check (
    chat_mode in ('ai', 'creator', 'hybrid')
  )
);

comment on table public.diary_runtime_controls is
  'Per-diary live flags controlling chat availability, AI participation, mode, and auto-reactions.';

drop trigger if exists trg_diary_runtime_controls_updated_at on public.diary_runtime_controls;
create trigger trg_diary_runtime_controls_updated_at
  before update on public.diary_runtime_controls
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. public.diary_guest_sessions
--    Server-issued opaque guest sessions for progress persistence, presence,
--    and cross-device recovery (only hashed tokens/resume codes are persisted).
-- ----------------------------------------------------------------------------
create table if not exists public.diary_guest_sessions (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries (id) on delete cascade,
  session_token_hash text not null,
  resume_code_hash text,
  resume_code_expires_at timestamptz,
  device_label text,
  pin_verified boolean not null default false,
  failed_pin_attempts smallint not null default 0,
  locked_until timestamptz,
  current_scene smallint not null default 0,
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint guest_sessions_token_hash_unique unique (session_token_hash),
  constraint guest_sessions_scene_range check (current_scene between 0 and 10),
  constraint guest_sessions_failed_attempts_nonneg check (failed_pin_attempts >= 0),
  constraint guest_sessions_device_label_len check (
    device_label is null or char_length(device_label) <= 120
  ),
  constraint guest_sessions_expiry_after_create check (expires_at > created_at)
);

comment on table public.diary_guest_sessions is
  'Authenticated guest session records with hashed tokens, PIN lock state, scene progress, and revocation.';

create index if not exists idx_guest_sessions_diary_last_seen
  on public.diary_guest_sessions (diary_id, last_seen_at desc);

create unique index if not exists idx_guest_sessions_resume_code_hash
  on public.diary_guest_sessions (resume_code_hash)
  where resume_code_hash is not null and revoked_at is null;

drop trigger if exists trg_diary_guest_sessions_updated_at on public.diary_guest_sessions;
create trigger trg_diary_guest_sessions_updated_at
  before update on public.diary_guest_sessions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. public.diary_messages
--    Persistent conversation history across guest, creator, and AI Shin-chan.
--    Includes client_message_id for idempotency and reply_to_id / ai_handled_at
--    to prevent conflicting duplicate AI/creator replies in hybrid mode.
-- ----------------------------------------------------------------------------
create table if not exists public.diary_messages (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries (id) on delete cascade,
  session_id uuid references public.diary_guest_sessions (id) on delete set null,
  client_message_id text,
  reply_to_id uuid references public.diary_messages (id) on delete set null,
  sender_role text not null,
  content text not null,
  expression text,
  scene_index smallint,
  ai_handled_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),

  constraint diary_messages_role_check check (
    sender_role in ('guest', 'creator', 'ai')
  ),
  constraint diary_messages_content_len check (
    char_length(btrim(content)) between 1 and 2000
  ),
  constraint diary_messages_client_id_len check (
    client_message_id is null or char_length(client_message_id) between 1 and 128
  ),
  constraint diary_messages_expression_check check (
    expression is null or expression in (
      'idle', 'happy', 'thinking', 'confused',
      'surprised', 'sleeping', 'crying', 'celebrating'
    )
  ),
  constraint diary_messages_scene_range check (
    scene_index is null or scene_index between 0 and 10
  ),
  constraint diary_messages_metadata_is_object check (jsonb_typeof(metadata) = 'object')
);

comment on table public.diary_messages is
  'Persistent chat history for guest, creator, and AI Shin-chan messages with idempotent deduplication.';

create index if not exists idx_diary_messages_diary_created
  on public.diary_messages (diary_id, created_at desc);

create index if not exists idx_diary_messages_session_created
  on public.diary_messages (session_id, created_at desc)
  where session_id is not null;

create unique index if not exists idx_diary_messages_client_idempotency
  on public.diary_messages (diary_id, client_message_id)
  where client_message_id is not null;

-- ----------------------------------------------------------------------------
-- 6. public.diary_mascot_events
--    Live and recent mascot reaction triggers sent by creator, AI, or guest events.
-- ----------------------------------------------------------------------------
create table if not exists public.diary_mascot_events (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries (id) on delete cascade,
  session_id uuid references public.diary_guest_sessions (id) on delete set null,
  triggered_by text not null,
  expression text not null,
  message text,
  pop_cracker boolean not null default false,
  created_at timestamptz not null default now(),

  constraint diary_mascot_events_trigger_check check (
    triggered_by in ('creator', 'ai', 'guest_event')
  ),
  constraint diary_mascot_events_expression_check check (
    expression in (
      'idle', 'happy', 'thinking', 'confused',
      'surprised', 'sleeping', 'crying', 'celebrating'
    )
  ),
  constraint diary_mascot_events_message_len check (
    message is null or char_length(message) <= 300
  )
);

comment on table public.diary_mascot_events is
  'Audit trail and live trigger feed for Shin-chan expressions, bubbles, and party cracker effects.';

create index if not exists idx_diary_mascot_events_diary_created
  on public.diary_mascot_events (diary_id, created_at desc);

-- ============================================================================
-- Helper function for RLS ownership checks (SECURITY DEFINER avoided so RLS
-- stays transparent; uses invoker privileges safely via EXISTS on diaries).
-- ============================================================================
create or replace function public.is_diary_owner(target_diary_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.diaries d
    where d.id = target_diary_id
      and d.owner_id = auth.uid()
  );
$$;

-- ============================================================================
-- Row Level Security (RLS) & Privilege Hardening
--
-- Policy summary:
--   * `anon` role: revoked from ALL tables; zero direct policies.
--   * `authenticated` role (creators): strict owner-only access matching
--     `auth.uid() = owner_id` (both USING and WITH CHECK enforced).
--   * `service_role` (Express server / Edge Function only): bypasses RLS to
--     execute verified guest flows, publish snapshots, and store AI replies.
-- ============================================================================

-- Revoke all direct privileges from unauthenticated `anon` callers
revoke all on table public.diaries from anon;
revoke all on table public.diary_configs from anon;
revoke all on table public.diary_runtime_controls from anon;
revoke all on table public.diary_guest_sessions from anon;
revoke all on table public.diary_messages from anon;
revoke all on table public.diary_mascot_events from anon;

-- Grant server-side service_role explicit table & sequence privileges
-- (PostgreSQL still checks GRANTs even when the role has BYPASSRLS)
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.diaries to service_role;
grant select, insert, update, delete on table public.diary_configs to service_role;
grant select, insert, update, delete on table public.diary_runtime_controls to service_role;
grant select, insert, update, delete on table public.diary_guest_sessions to service_role;
grant select, insert, update, delete on table public.diary_messages to service_role;
grant select, insert, update, delete on table public.diary_mascot_events to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.is_diary_owner(uuid) to authenticated, service_role;

-- Grant authenticated creators minimum table access (enforced per-row by RLS)
grant select, insert, update, delete on table public.diaries to authenticated;
grant select, insert, update, delete on table public.diary_configs to authenticated;
grant select, insert, update, delete on table public.diary_runtime_controls to authenticated;
grant select, update, delete on table public.diary_guest_sessions to authenticated;
grant select, insert, update, delete on table public.diary_messages to authenticated;
grant select, insert, delete on table public.diary_mascot_events to authenticated;

-- Enable RLS on every table
alter table public.diaries enable row level security;
alter table public.diary_configs enable row level security;
alter table public.diary_runtime_controls enable row level security;
alter table public.diary_guest_sessions enable row level security;
alter table public.diary_messages enable row level security;
alter table public.diary_mascot_events enable row level security;

-- ---- public.diaries policies ----
drop policy if exists diaries_owner_select on public.diaries;
create policy diaries_owner_select
  on public.diaries for select
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists diaries_owner_insert on public.diaries;
create policy diaries_owner_insert
  on public.diaries for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists diaries_owner_update on public.diaries;
create policy diaries_owner_update
  on public.diaries for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists diaries_owner_delete on public.diaries;
create policy diaries_owner_delete
  on public.diaries for delete
  to authenticated
  using (owner_id = auth.uid());

-- ---- public.diary_configs policies ----
drop policy if exists diary_configs_owner_select on public.diary_configs;
create policy diary_configs_owner_select
  on public.diary_configs for select
  to authenticated
  using (public.is_diary_owner(diary_id));

drop policy if exists diary_configs_owner_insert on public.diary_configs;
create policy diary_configs_owner_insert
  on public.diary_configs for insert
  to authenticated
  with check (public.is_diary_owner(diary_id));

drop policy if exists diary_configs_owner_update on public.diary_configs;
create policy diary_configs_owner_update
  on public.diary_configs for update
  to authenticated
  using (public.is_diary_owner(diary_id))
  with check (public.is_diary_owner(diary_id));

drop policy if exists diary_configs_owner_delete on public.diary_configs;
create policy diary_configs_owner_delete
  on public.diary_configs for delete
  to authenticated
  using (public.is_diary_owner(diary_id));

-- ---- public.diary_runtime_controls policies ----
drop policy if exists runtime_controls_owner_select on public.diary_runtime_controls;
create policy runtime_controls_owner_select
  on public.diary_runtime_controls for select
  to authenticated
  using (public.is_diary_owner(diary_id));

drop policy if exists runtime_controls_owner_insert on public.diary_runtime_controls;
create policy runtime_controls_owner_insert
  on public.diary_runtime_controls for insert
  to authenticated
  with check (public.is_diary_owner(diary_id));

drop policy if exists runtime_controls_owner_update on public.diary_runtime_controls;
create policy runtime_controls_owner_update
  on public.diary_runtime_controls for update
  to authenticated
  using (public.is_diary_owner(diary_id))
  with check (public.is_diary_owner(diary_id));

drop policy if exists runtime_controls_owner_delete on public.diary_runtime_controls;
create policy runtime_controls_owner_delete
  on public.diary_runtime_controls for delete
  to authenticated
  using (public.is_diary_owner(diary_id));

-- ---- public.diary_guest_sessions policies ----
-- Note: Creators can view, update (e.g. revoke), and delete sessions for their
-- own diaries. Session creation happens strictly server-side via service_role.
drop policy if exists guest_sessions_owner_select on public.diary_guest_sessions;
create policy guest_sessions_owner_select
  on public.diary_guest_sessions for select
  to authenticated
  using (public.is_diary_owner(diary_id));

drop policy if exists guest_sessions_owner_update on public.diary_guest_sessions;
create policy guest_sessions_owner_update
  on public.diary_guest_sessions for update
  to authenticated
  using (public.is_diary_owner(diary_id))
  with check (public.is_diary_owner(diary_id));

drop policy if exists guest_sessions_owner_delete on public.diary_guest_sessions;
create policy guest_sessions_owner_delete
  on public.diary_guest_sessions for delete
  to authenticated
  using (public.is_diary_owner(diary_id));

-- ---- public.diary_messages policies ----
-- Creators can read, send (`sender_role = 'creator'`), update handled flags,
-- and delete messages belonging only to their own diaries.
drop policy if exists diary_messages_owner_select on public.diary_messages;
create policy diary_messages_owner_select
  on public.diary_messages for select
  to authenticated
  using (public.is_diary_owner(diary_id));

drop policy if exists diary_messages_owner_insert on public.diary_messages;
create policy diary_messages_owner_insert
  on public.diary_messages for insert
  to authenticated
  with check (
    public.is_diary_owner(diary_id)
    and sender_role = 'creator'
  );

drop policy if exists diary_messages_owner_update on public.diary_messages;
create policy diary_messages_owner_update
  on public.diary_messages for update
  to authenticated
  using (public.is_diary_owner(diary_id))
  with check (public.is_diary_owner(diary_id));

drop policy if exists diary_messages_owner_delete on public.diary_messages;
create policy diary_messages_owner_delete
  on public.diary_messages for delete
  to authenticated
  using (public.is_diary_owner(diary_id));

-- ---- public.diary_mascot_events policies ----
-- Creators can inspect, trigger (`triggered_by = 'creator'`), and prune events
-- only for their own diaries.
drop policy if exists mascot_events_owner_select on public.diary_mascot_events;
create policy mascot_events_owner_select
  on public.diary_mascot_events for select
  to authenticated
  using (public.is_diary_owner(diary_id));

drop policy if exists mascot_events_owner_insert on public.diary_mascot_events;
create policy mascot_events_owner_insert
  on public.diary_mascot_events for insert
  to authenticated
  with check (
    public.is_diary_owner(diary_id)
    and triggered_by = 'creator'
  );

drop policy if exists mascot_events_owner_delete on public.diary_mascot_events;
create policy mascot_events_owner_delete
  on public.diary_mascot_events for delete
  to authenticated
  using (public.is_diary_owner(diary_id));

-- ============================================================================
-- Supabase Realtime Publication (idempotent)
-- Only adds tables if the supabase_realtime publication exists and the table
-- is not already registered. Postgres Changes still obey RLS for creators.
-- ============================================================================
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'diary_messages'
    ) then
      alter publication supabase_realtime add table public.diary_messages;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'diary_runtime_controls'
    ) then
      alter publication supabase_realtime add table public.diary_runtime_controls;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'diary_mascot_events'
    ) then
      alter publication supabase_realtime add table public.diary_mascot_events;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'diary_guest_sessions'
    ) then
      alter publication supabase_realtime add table public.diary_guest_sessions;
    end if;
  end if;
end;
$$;

-- Refresh PostgREST schema cache immediately after creating/altering tables
notify pgrst, 'reload schema';
