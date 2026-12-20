-- TURN CHESS RPG: 서버 권한 구조. 모든 쓰기는 Edge Function(service role)만 수행한다.
create table if not exists public.tcr_characters (
  player_id uuid primary key,
  secret_hash text not null,
  nickname text not null unique check (char_length(nickname) between 2 and 12),
  data jsonb not null,
  is_admin boolean not null default false,
  banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tcr_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  is_private boolean not null default true,
  state jsonb not null,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tcr_rooms_updated_idx on public.tcr_rooms (updated_at desc);

create table if not exists public.tcr_battle_logs (
  id bigserial primary key,
  room_id uuid references public.tcr_rooms(id) on delete cascade,
  monster text, result text, log jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tcr_reports (
  id bigserial primary key,
  reporter uuid, target_nickname text, reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.tcr_announcements (
  id bigserial primary key, text text not null, created_at timestamptz not null default now()
);

alter table public.tcr_characters enable row level security;
alter table public.tcr_rooms enable row level security;
alter table public.tcr_battle_logs enable row level security;
alter table public.tcr_reports enable row level security;
alter table public.tcr_announcements enable row level security;

-- 방 상태(비밀 없음)는 실시간 구독을 위해 읽기만 허용. 쓰기 정책 없음 => 클라이언트 쓰기 불가
create policy tcr_rooms_read on public.tcr_rooms for select to anon, authenticated using (true);
create policy tcr_ann_read on public.tcr_announcements for select to anon, authenticated using (true);
-- characters / battle_logs / reports: 정책 없음 => anon 접근 불가 (service role 전용)

alter publication supabase_realtime add table public.tcr_rooms;
