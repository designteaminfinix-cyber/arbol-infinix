-- ============================================================
-- Infinix Enciende la Esperanza - base de datos
-- Pega TODO en Supabase > SQL Editor > Run.
-- OJO: borra y vuelve a crear las tablas (también los registros de prueba).
-- Úsalo ANTES del lanzamiento. Con gente real registrada NO lo vuelvas a ejecutar.
-- ============================================================
drop view if exists v_participantes;
drop function if exists register_user(text, text);
drop function if exists register_user(text, text, text, text, date);
drop function if exists register_user(text, text, text, text, text, date);
drop function if exists decorate_tree(text, text, real, real, real, real);
drop table if exists participants, deck, config;

create table config (
  id int primary key default 1 check (id = 1),
  total int not null default 2000,
  paused boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  min_dist real not null default 0.09,
  message text not null default 'Mensaje de prueba: aquí irá el texto que quieras mostrar a los participantes. Lo cambias desde el panel de control.',
  prize_from date not null default '2026-12-01',
  ig text not null default '',
  tiktok text not null default '',
  wa text not null default '',
  hashtags text not null default '#Infinix #InfinixVenezuela'
);
insert into config default values;

create table participants (
  id bigint generated always as identity primary key,
  name text not null,
  phone text not null,
  email text not null,
  model text,
  imei text,
  purchase_date date,
  created_at timestamptz not null default now(),
  turn int unique,
  deco_type text, x real, y real, z real, ry real,
  card_idx int,
  decorated_at timestamptz,
  contacted boolean not null default false,
  winner boolean not null default false
);
create unique index participants_email_key on participants (lower(email));
create unique index participants_imei_key on participants (imei) where imei is not null;

-- Mazo barajado una sola vez: la persona del turno N recibe la carta deck[N]
create table deck (pos int primary key, card_idx int not null);
insert into deck select row_number() over (order by random()), g from generate_series(1, 2000) g;

alter table config enable row level security;
alter table participants enable row level security;
alter table deck enable row level security;

create or replace function register_user(p_name text, p_phone text, p_email text, p_model text, p_imei text, p_date date)
returns participants language plpgsql as $$
declare c config; r participants; n int;
begin
  perform pg_advisory_xact_lock(1);
  select * into r from participants where lower(email) = lower(p_email);
  if found then
    if r.model is null and p_model is not null and p_imei is not null and p_date is not null then
      if exists (select 1 from participants where imei = p_imei) then raise exception 'IMEI_DUP'; end if;
      update participants set model = p_model, imei = p_imei, purchase_date = p_date where id = r.id returning * into r;
    end if;
    return r;
  end if;
  if p_imei is not null and exists (select 1 from participants where imei = p_imei) then raise exception 'IMEI_DUP'; end if;
  select * into c from config;
  if c.paused or now() < coalesce(c.starts_at, '-infinity') or now() > coalesce(c.ends_at, 'infinity')
    then raise exception 'CLOSED'; end if;
  select count(*) into n from participants;
  if n >= c.total then raise exception 'FULL'; end if;
  insert into participants (name, phone, email, model, imei, purchase_date)
    values (p_name, p_phone, p_email, p_model, p_imei, p_date) returning * into r;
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

-- Vista cómoda para ver los datos en Supabase > Table Editor (v_participantes)
create view v_participantes with (security_invoker = true) as
select p.turn as turno, p.name as nombre, p.phone as telefono, p.email,
       p.model as modelo, p.imei, p.purchase_date as fecha_compra,
       (p.model is not null and p.imei is not null and p.purchase_date >= c.prize_from) as elegible_premio_grande,
       p.winner as ganador, p.contacted as contactado, p.card_idx as carta, p.created_at as registrado
from participants p cross join config c order by p.created_at;

revoke all on function register_user(text, text, text, text, text, date), decorate_tree(text, text, real, real, real, real) from public, anon, authenticated;
revoke all on v_participantes from anon, authenticated;

-- Permisos para la clave secreta del servidor
grant usage on schema public to service_role;
grant all on config, participants, deck to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function register_user(text, text, text, text, text, date), decorate_tree(text, text, real, real, real, real) to service_role;
