-- À exécuter dans Supabase > SQL Editor.
create table if not exists public.team_members (
  name text primary key check (name in ('Majid','Hafsa','Kawthar','Halima')),
  pin_hash text not null
);
create extension if not exists pgcrypto;
create or replace function public.verify_team_pin(p_name text, p_pin text)
returns boolean language sql security definer set search_path=public as $$
  select exists(select 1 from team_members where name=p_name and pin_hash=crypt(p_pin,pin_hash));
$$;
revoke all on function public.verify_team_pin(text,text) from public;
grant execute on function public.verify_team_pin(text,text) to anon, authenticated;

create table if not exists public.products (
  name text primary key,
  price numeric(8,2) not null,
  stock integer not null default 0 check(stock>=0),
  updated_by text,
  updated_at timestamptz not null default now()
);
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  snap_name text not null,
  product text not null references products(name),
  price numeric(8,2) not null,
  quantity integer not null check(quantity>0),
  delivery boolean not null default false,
  notes text default '',
  created_by text not null,
  updated_by text,
  status text not null default 'À préparer',
  created_at timestamptz not null default now()
);
create table if not exists public.activity (
  id bigint generated always as identity primary key,
  actor text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.settings (
  key text primary key,
  value text not null,
  updated_by text
);
insert into products(name,price,stock) values
 ('Cacahuète',7,0),('Noisette',7,0),('Pécan',8,0),
 ('Pistache',8,0),('Citron',6,0),('Framboise',6,0)
on conflict(name) do nothing;

-- Définir un PIN différent pour chaque personne. Remplacez les exemples immédiatement.
insert into team_members(name,pin_hash) values
 ('Majid',crypt('1357',gen_salt('bf'))),
 ('Hafsa',crypt('2468',gen_salt('bf'))),
 ('Kawthar',crypt('3579',gen_salt('bf'))),
 ('Halima',crypt('4680',gen_salt('bf')))
on conflict(name) do nothing;

-- L'accès aux tables doit passer par les fonctions et règles ci-dessous.
alter table products enable row level security;
alter table orders enable row level security;
alter table activity enable row level security;
alter table settings enable row level security;
-- Cette première version utilise la clé anon avec politiques ouvertes pour la démo.
-- Ne publiez pas l'application avant d'avoir durci les politiques et activé une vraie
-- authentification Supabase par utilisateur. Voir README.
create policy "demo products read" on products for select to anon, authenticated using (true);
create policy "demo products update" on products for update to anon, authenticated using (true) with check (true);
create policy "demo orders all" on orders for all to anon, authenticated using (true) with check (true);
create policy "demo activity all" on activity for all to anon, authenticated using (true) with check (true);
create policy "demo settings all" on settings for all to anon, authenticated using (true) with check (true);
grant select,update on products to anon,authenticated;
grant select,insert,update,delete on orders,activity,settings to anon,authenticated;
grant usage,select on all sequences in schema public to anon,authenticated;

alter publication supabase_realtime add table products;
alter publication supabase_realtime add table orders;
alter publication supabase_realtime add table activity;
alter publication supabase_realtime add table settings;
