create extension if not exists pgcrypto;

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create table if not exists routes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text,
  is_published boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (username = lower(trim(username))),
  check (char_length(username) between 3 and 40)
);


create table if not exists checkpoints (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  lat double precision not null,
  lng double precision not null,
  arrival_radius_m integer not null default 25 check (arrival_radius_m > 0),
  updated_at timestamptz not null default now()
);

create table if not exists route_checkpoints (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references routes(id) on delete cascade,
  checkpoint_id uuid not null references checkpoints(id) on delete restrict,
  sequence_no integer not null check (sequence_no > 0),
  updated_at timestamptz not null default now(),
  unique (route_id, sequence_no),
  unique (route_id, checkpoint_id)
);

create table if not exists checkpoint_content_blocks (
  id uuid primary key default gen_random_uuid(),
  checkpoint_id uuid not null references checkpoints(id) on delete cascade,
  sort_order integer not null check (sort_order > 0),
  block_type text not null check (block_type in ('text', 'image', 'audio', 'video')),
  text_content text,
  media_url text,
  caption text,
  updated_at timestamptz not null default now(),
  unique (checkpoint_id, sort_order),
  check (
    (
      block_type = 'text'
      and text_content is not null
      and media_url is null
    )
    or
    (
      block_type in ('image', 'audio', 'video')
      and media_url is not null
      and text_content is null
    )
  )
);

drop trigger if exists routes_set_updated_at on routes;
create trigger routes_set_updated_at
before update on routes
for each row
execute function set_updated_at();

drop trigger if exists admin_users_set_updated_at on admin_users;
create trigger admin_users_set_updated_at
before update on admin_users
for each row
execute function set_updated_at();

drop trigger if exists checkpoints_set_updated_at on checkpoints;
create trigger checkpoints_set_updated_at
before update on checkpoints
for each row
execute function set_updated_at();

drop trigger if exists route_checkpoints_set_updated_at on route_checkpoints;
create trigger route_checkpoints_set_updated_at
before update on route_checkpoints
for each row
execute function set_updated_at();

drop trigger if exists checkpoint_content_blocks_set_updated_at on checkpoint_content_blocks;
create trigger checkpoint_content_blocks_set_updated_at
before update on checkpoint_content_blocks
for each row
execute function set_updated_at();

CREATE VIEW users AS SELECT id, username, password_hash as password FROM admin_users;
CREATE VIEW admin AS SELECT id, username, password_hash as password FROM admin_users;
CREATE VIEW admins AS SELECT id, username, password_hash as password FROM admin_users;
