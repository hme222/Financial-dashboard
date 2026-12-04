-- Financial dashboard: first schema.
-- Rule: store facts, derive everything else. There is no total, balance,
-- growth or margin column anywhere; those are computed in code from rows.
--
-- This database is shared with other apps, so everything here lives in its
-- own schema, `findash`, and the app connects as `findash_app`, a user that
-- can touch this schema and nothing else.
--
-- Before this file: run supabase/setup/00_create_app_user.sql once.
-- Read this file before applying it, then check the four tables in the
-- Supabase Table Editor (choose the `findash` schema).

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'findash_app') then
    raise exception 'Run supabase/setup/00_create_app_user.sql first: the findash_app user does not exist.';
  end if;
end $$;

create schema findash;

create table findash.accounts (
  id          bigint generated always as identity primary key,
  name        text        not null check (length(trim(name)) > 0),
  -- The type is logic, not a label: it decides which side of every total a row lands on.
  type        text        not null check (type in ('asset', 'liability', 'income', 'expense', 'equity')),
  code        text        not null unique check (length(trim(code)) > 0),
  created_at  timestamptz not null default now()
);

create table findash.statements (
  id           bigint generated always as identity primary key,
  name         text        not null check (length(trim(name)) > 0),
  period       text        not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),  -- YYYY-MM
  source       text        not null,
  uploaded_at  timestamptz not null default now()
);

create table findash.transactions (
  id            bigint generated always as identity primary key,
  date          date           not null,
  description   text           not null check (length(trim(description)) > 0),
  -- Always positive. Direction comes from `type`, never from the sign.
  amount        numeric(14, 2) not null check (amount > 0),
  -- Nullable on purpose: "uncategorized" is a real state the app shows, not an error.
  account_id    bigint references findash.accounts (id) on delete restrict,
  type          text           not null check (type in ('income', 'expense')),
  -- Stored because it records a human decision; it cannot be derived.
  reconciled    boolean        not null default false,
  statement_id  bigint references findash.statements (id) on delete set null,
  created_at    timestamptz    not null default now()
);

create index transactions_date_idx       on findash.transactions (date);
create index transactions_account_idx    on findash.transactions (account_id);
create index transactions_statement_idx  on findash.transactions (statement_id);

create table findash.reports (
  id          bigint generated always as identity primary key,
  period      text        not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- Generated prose is stored because regenerating it costs money.
  -- The numbers it describes are never stored here; they are recomputed.
  commentary  text,
  summary     text,
  created_at  timestamptz not null default now()
);

-- Row-level security is on for every table. The only policy lets the app's own
-- user in, so the public browser key and every other database user read nothing.
alter table findash.accounts     enable row level security;
alter table findash.statements   enable row level security;
alter table findash.transactions enable row level security;
alter table findash.reports      enable row level security;

create policy app_all on findash.accounts     for all to findash_app using (true) with check (true);
create policy app_all on findash.statements   for all to findash_app using (true) with check (true);
create policy app_all on findash.transactions for all to findash_app using (true) with check (true);
create policy app_all on findash.reports      for all to findash_app using (true) with check (true);

-- What the app's user may do: read and write rows in this schema. It cannot
-- create, alter or drop tables, here or anywhere else.
grant usage on schema findash to findash_app;
grant select, insert, update, delete on all tables in schema findash to findash_app;
grant usage, select on all sequences in schema findash to findash_app;
