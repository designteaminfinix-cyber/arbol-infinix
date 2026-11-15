-- Pega todo esto en Supabase > SQL Editor > Run
create table config (
  id int primary key default 1 check (id = 1),
  total int not null default 250,
  paused boolean not null default false,
  starts_at timestamptz,            -- opcional: fecha de inicio
  ends_at timestamptz,              -- opcional: fecha de cierre
  min_dist real not null default 0.45  -- distancia mínima entre decoraciones
);
insert into config default values;

create table participants (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null,
  created_at timestamptz not null default now(),
  turn int unique,
  deco_type text, x real, y real, z real, ry real,
  card_idx int,
  decorated_at timestamptz,
  gift_sent boolean not null default false
);
create unique index participants_email_key on participants (lower(email));

-- Mazo barajado una sola vez: la persona del turno N recibe la carta deck[N]
create table deck (pos int primary key, card_idx int not null);
insert into deck select row_number() over (order by random()), g from generate_series(1, 250) g;

alter table config enable row level security;
alter table participants enable row level security;
alter table deck enable row level security;

create or replace function register_user(p_name text, p_email text)
returns participants language plpgsql as $$
declare c config; r participants; n int;
begin
  perform pg_advisory_xact_lock(1);
  select * into r from participants where lower(email) = lower(p_email);
  if found then return r; end if;
  select * into c from config;
  if c.paused or now() < coalesce(c.starts_at, '-infinity') or now() > coalesce(c.ends_at, 'infinity')
    then raise exception 'CLOSED'; end if;
  select count(*) into n from participants;
  if n >= c.total then raise exception 'FULL'; end if;
  insert into participants (name, email) values (p_name, p_email) returning * into r;
  return r;
end $$;

create or replace function decorate_tree(p_email text, p_type text, p_x real, p_y real, p_z real, p_ry real)
returns participants language plpgsql as $$
declare c config; r participants; n int; k int;
begin
  perform pg_advisory_xact_lock(1);
  select * into c from config;
  select * into r from participants where lower(email) = lower(p_email);
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.turn is not null then raise exception 'ALREADY'; end if;
  if exists (select 1 from participants where turn is not null
      and (x - p_x)^2 + (y - p_y)^2 + (z - p_z)^2 < c.min_dist ^ 2) then raise exception 'OVERLAP'; end if;
  select coalesce(max(turn), 0) + 1 into n from participants;
  select card_idx into k from deck where pos = n;
  if k is null then raise exception 'FULL'; end if;
  update participants set turn = n, deco_type = p_type, x = p_x, y = p_y, z = p_z, ry = p_ry,
    card_idx = k, decorated_at = now() where id = r.id returning * into r;
  return r;
end $$;

revoke all on function register_user(text, text), decorate_tree(text, text, real, real, real, real) from public, anon, authenticated;

-- Permisos para la clave secreta del servidor (service_role)
grant usage on schema public to service_role;
grant all on config, participants, deck to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function register_user(text, text), decorate_tree(text, text, real, real, real, real) to service_role;
