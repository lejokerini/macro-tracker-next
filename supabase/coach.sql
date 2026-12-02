-- V26 — espace coach (à coller une fois dans Supabase : SQL Editor > New query > Run).
-- Le client crée un code dans l'appli, le coach le saisit : un lien coach → client est créé.
-- Le client ou le coach peut supprimer le lien à tout moment. Seule l'empreinte (sha-256)
-- des codes est gardée. Aucune règle d'accès pour le navigateur : tout passe par les routes
-- /api/v1/coach/* avec la clé secrète (SUPABASE_SERVICE_ROLE_KEY), comme la liaison openGym.
create table if not exists public.coach_invites (
  code_hash text primary key,
  client_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.coach_links (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (coach_id, client_id)
);
create index if not exists coach_links_client on public.coach_links(client_id);

alter table public.coach_invites enable row level security;
alter table public.coach_links enable row level security;
