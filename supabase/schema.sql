-- =====================================================================
-- Flatmate Finder — Supabase Database Schema & Security (RLS)
-- =====================================================================
-- Paste this ENTIRE script into:
--   Supabase Dashboard → SQL Editor → New Query → Run
--
-- Security notes:
-- - Email stays inside Supabase's private auth.users table (NEVER here).
-- - Phone is not stored in public profiles.
-- - Row Level Security (RLS) is ENABLED on every table.
-- - Matches can only be created by the database trigger when an
--   interest is accepted (never directly from the browser).
-- =====================================================================

-- Needed for gen_random_uuid()
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  age int not null check (age >= 18 and age <= 100),
  gender text not null check (gender in ('male', 'female', 'non_binary', 'prefer_not_to_say')),
  city text not null check (char_length(trim(city)) >= 2),
  locality text default '',
  budget int not null check (budget > 0 and budget <= 500000),
  occupation text default '',
  photo_path text default '',
  food_habit text not null check (food_habit in ('veg', 'non_veg', 'eggetarian', 'vegan')),
  smoking text not null check (smoking in ('no', 'occasionally', 'yes')),
  sleep_time text not null check (sleep_time in ('early_bird', 'night_owl', 'flexible')),
  cleanliness text not null check (cleanliness in ('very_clean', 'moderate', 'relaxed')),
  about_me text default '' check (char_length(about_me) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.interests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint interests_no_self check (sender_id <> receiver_id),
  constraint interests_unique_pair unique (sender_id, receiver_id)
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user1_id uuid not null references public.profiles(id) on delete cascade,
  user2_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint matches_ordered_pair check (user1_id < user2_id),
  constraint matches_unique_pair unique (user1_id, user2_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) >= 1 and char_length(content) <= 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint blocks_no_self check (blocker_id <> blocked_id),
  constraint blocks_unique_pair unique (blocker_id, blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam', 'fake_profile', 'harassment', 'inappropriate_content', 'other')),
  details text default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  created_at timestamptz not null default now(),
  constraint reports_no_self check (reporter_id <> reported_id)
);

-- ---------------------------------------------------------------------
-- 2. INDEXES (keeps browse & chat fast)
-- ---------------------------------------------------------------------

create index if not exists idx_profiles_city_budget on public.profiles (city, budget);
create index if not exists idx_interests_receiver_status on public.interests (receiver_id, status);
create index if not exists idx_interests_sender on public.interests (sender_id);
create index if not exists idx_matches_user1 on public.matches (user1_id);
create index if not exists idx_matches_user2 on public.matches (user2_id);
create index if not exists idx_messages_match_created on public.messages (match_id, created_at);
create index if not exists idx_blocks_blocker on public.blocks (blocker_id);
create index if not exists idx_blocks_blocked on public.blocks (blocked_id);

-- ---------------------------------------------------------------------
-- 3. HELPER FUNCTIONS & TRIGGERS
-- ---------------------------------------------------------------------

-- Keep updated_at current automatically
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Check if either user has blocked the other (without exposing the blocks table)
create or replace function public.is_blocked(user_a uuid, user_b uuid)
returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if auth.uid() is null then
    return true;
  end if;

  -- Prevent users from probing blocks between two other people
  if auth.uid() <> user_a and auth.uid() <> user_b then
    return true;
  end if;

  return exists (
    select 1
    from public.blocks b
    where (b.blocker_id = user_a and b.blocked_id = user_b)
       or (b.blocker_id = user_b and b.blocked_id = user_a)
  );
end;
$$;

revoke all on function public.is_blocked(uuid, uuid) from public;
grant execute on function public.is_blocked(uuid, uuid) to authenticated;

-- Protect interests from tampering (only pending -> accepted|rejected)
create or replace function public.enforce_interest_update()
returns trigger
language plpgsql
as $$
begin
  if new.sender_id <> old.sender_id or new.receiver_id <> old.receiver_id then
    raise exception 'Cannot change interest participants';
  end if;

  if old.status <> 'pending' then
    raise exception 'This interest has already been responded to';
  end if;

  if new.status not in ('accepted', 'rejected') then
    raise exception 'Invalid interest status update';
  end if;

  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_interests_enforce_update on public.interests;
create trigger trg_interests_enforce_update
  before update on public.interests
  for each row execute function public.enforce_interest_update();

-- Automatically create a mutual match when an interest is accepted
create or replace function public.handle_interest_accepted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'pending' and new.status = 'accepted' then
    insert into public.matches (user1_id, user2_id)
    values (
      least(new.sender_id, new.receiver_id),
      greatest(new.sender_id, new.receiver_id)
    )
    on conflict (user1_id, user2_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_interests_create_match on public.interests;
create trigger trg_interests_create_match
  after update on public.interests
  for each row execute function public.handle_interest_accepted();

-- ---------------------------------------------------------------------
-- 4. ENABLE ROW LEVEL SECURITY (RLS) ON EVERY TABLE
-- ---------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.interests enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

-- ---------------------------------------------------------------------
-- 5. RLS POLICIES
-- ---------------------------------------------------------------------

-- PROFILES
drop policy if exists "Authenticated users can view non-blocked profiles" on public.profiles;
create policy "Authenticated users can view non-blocked profiles"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or not public.is_blocked(auth.uid(), id));

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "Users can delete their own profile" on public.profiles;
create policy "Users can delete their own profile"
  on public.profiles for delete
  to authenticated
  using (id = auth.uid());

-- INTERESTS
drop policy if exists "Users can view their own interests" on public.interests;
create policy "Users can view their own interests"
  on public.interests for select
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Users can send pending interests" on public.interests;
create policy "Users can send pending interests"
  on public.interests for insert
  to authenticated
  with check (
    auth.uid() = sender_id
    and sender_id <> receiver_id
    and status = 'pending'
    and not public.is_blocked(sender_id, receiver_id)
  );

drop policy if exists "Receivers can accept or reject pending interests" on public.interests;
create policy "Receivers can accept or reject pending interests"
  on public.interests for update
  to authenticated
  using (
    auth.uid() = receiver_id
    and status = 'pending'
    and not public.is_blocked(sender_id, receiver_id)
  )
  with check (
    auth.uid() = receiver_id
    and status in ('accepted', 'rejected')
  );

drop policy if exists "Senders can withdraw pending interests" on public.interests;
create policy "Senders can withdraw pending interests"
  on public.interests for delete
  to authenticated
  using (auth.uid() = sender_id and status = 'pending');

-- MATCHES (read-only from browser; created only by database trigger)
drop policy if exists "Users can view their non-blocked matches" on public.matches;
create policy "Users can view their non-blocked matches"
  on public.matches for select
  to authenticated
  using (
    (auth.uid() = user1_id or auth.uid() = user2_id)
    and not public.is_blocked(user1_id, user2_id)
  );

-- MESSAGES (only matched, non-blocked participants)
drop policy if exists "Matched users can read messages" on public.messages;
create policy "Matched users can read messages"
  on public.messages for select
  to authenticated
  using (
    exists (
      select 1
      from public.matches m
      where m.id = messages.match_id
        and (m.user1_id = auth.uid() or m.user2_id = auth.uid())
        and not public.is_blocked(m.user1_id, m.user2_id)
    )
  );

drop policy if exists "Matched users can send messages" on public.messages;
create policy "Matched users can send messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1
      from public.matches m
      where m.id = messages.match_id
        and (m.user1_id = auth.uid() or m.user2_id = auth.uid())
        and not public.is_blocked(m.user1_id, m.user2_id)
    )
  );

-- BLOCKS
drop policy if exists "Users can view their own blocks" on public.blocks;
create policy "Users can view their own blocks"
  on public.blocks for select
  to authenticated
  using (auth.uid() = blocker_id);

drop policy if exists "Users can block someone" on public.blocks;
create policy "Users can block someone"
  on public.blocks for insert
  to authenticated
  with check (auth.uid() = blocker_id and blocker_id <> blocked_id);

drop policy if exists "Users can unblock someone" on public.blocks;
create policy "Users can unblock someone"
  on public.blocks for delete
  to authenticated
  using (auth.uid() = blocker_id);

-- REPORTS
drop policy if exists "Users can view their own submitted reports" on public.reports;
create policy "Users can view their own submitted reports"
  on public.reports for select
  to authenticated
  using (auth.uid() = reporter_id);

drop policy if exists "Users can submit reports" on public.reports;
create policy "Users can submit reports"
  on public.reports for insert
  to authenticated
  with check (auth.uid() = reporter_id and reporter_id <> reported_id);

-- ---------------------------------------------------------------------
-- 6. STORAGE BUCKET FOR PROFILE PHOTOS (private, images only, max 2 MB)
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-photos',
  'profile-photos',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated users can view profile photos" on storage.objects;
create policy "Authenticated users can view profile photos"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'profile-photos');

drop policy if exists "Users can upload their own profile photo" on storage.objects;
create policy "Users can upload their own profile photo"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update their own profile photo" on storage.objects;
create policy "Users can update their own profile photo"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their own profile photo" on storage.objects;
create policy "Users can delete their own profile photo"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------
-- 7. ENABLE REALTIME FOR CHAT MESSAGES
-- ---------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
