-- =====================================================================
-- Le Plan B · espace propriétaire : mise en place Supabase
-- À coller une fois dans Supabase > SQL Editor, puis :
--   1. Authentication > Sign In / Providers : laisser « Email » activé,
--      désactiver « Allow new users to sign up ».
--   2. Authentication > Users > « Invite user » : inviter l'adresse du
--      propriétaire (et l'ajouter dans la table owners ci-dessous).
--   3. Authentication > URL Configuration : ajouter l'URL de l'admin
--      (ex. https://leplanb.fr/admin/) dans « Redirect URLs ».
--   4. Authentication > Sessions : durée de session longue (30 jours) si
--      besoin ; par défaut le jeton se renouvelle tant qu'on revient.
--   5. Renseigner supabaseUrl et supabaseAnonKey dans assets/content.js.
-- =====================================================================

-- Contenu du site : une seule ligne (id = 1) avec tout en JSON
create table if not exists public.site_content (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Adresses autorisées à modifier le site
create table if not exists public.owners (
  email text primary key
);
insert into public.owners (email) values ('proprietaire@leplanb.fr') -- ← remplacer
on conflict do nothing;

-- Vrai si l'utilisateur connecté est un propriétaire
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.owners where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

alter table public.site_content enable row level security;
alter table public.owners enable row level security; -- aucune politique : illisible depuis le site

drop policy if exists "site lisible par tous" on public.site_content;
create policy "site lisible par tous" on public.site_content
  for select using (true);

drop policy if exists "propriétaires : création" on public.site_content;
create policy "propriétaires : création" on public.site_content
  for insert to authenticated with check (public.is_owner());

drop policy if exists "propriétaires : modification" on public.site_content;
create policy "propriétaires : modification" on public.site_content
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- Photos des plats : bucket public en lecture, envoi réservé aux propriétaires
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "photos : envoi propriétaires" on storage.objects;
create policy "photos : envoi propriétaires" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and public.is_owner());

drop policy if exists "photos : suppression propriétaires" on storage.objects;
create policy "photos : suppression propriétaires" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and public.is_owner());

-- =====================================================================
-- Réservations : le site écrit (sans compte), le propriétaire lit et traite
-- =====================================================================
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  service text not null check (service in ('midi','soir')),
  covers int not null check (covers between 1 and 30),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (char_length(phone) between 6 and 30),
  status text not null default 'nouvelle' check (status in ('nouvelle','confirmee','refusee')),
  created_at timestamptz not null default now()
);
create index if not exists reservations_date_idx on public.reservations (date);

alter table public.reservations enable row level security;

-- Le site peut seulement créer une demande « nouvelle », pour aujourd'hui ou plus tard
drop policy if exists "site : nouvelle demande" on public.reservations;
create policy "site : nouvelle demande" on public.reservations
  for insert to anon, authenticated
  with check (status = 'nouvelle' and date >= current_date and date <= current_date + 120);

drop policy if exists "propriétaires : lecture" on public.reservations;
create policy "propriétaires : lecture" on public.reservations
  for select to authenticated using (public.is_owner());

drop policy if exists "propriétaires : traitement" on public.reservations;
create policy "propriétaires : traitement" on public.reservations
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- Pour être prévenu par e-mail à chaque demande : Database > Webhooks sur
-- l'insertion dans reservations (vers un service d'envoi d'e-mails), à brancher en production.
