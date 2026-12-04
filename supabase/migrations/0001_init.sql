-- Financial dashboard: first schema.
-- Rule: store facts, derive everything else. There is no total, balance,
-- growth or margin column anywhere; those are computed in code from rows.
-- Read this file before applying it, then check the four tables in the
-- Supabase Table Editor.

create table accounts (
  id          bigint generated always as identity primary key,
  name        text        not null check (length(trim(name)) > 0),
  -- The type is logic, not a label: it decides which side of every total a row lands on.
  type        text        not null check (type in ('asset', 'liability', 'income', 'expense', 'equity')),
  code        text        not null unique check (length(trim(code)) > 0),
  created_at  timestamptz not null default now()
);

create table statements (
  id           bigint generated always as identity primary key,
  name         text        not null check (length(trim(name)) > 0),
  period       text        not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),  -- YYYY-MM
  source       text        not null,
  uploaded_at  timestamptz not null default now()
);

create table transactions (
  id            bigint generated always as identity primary key,
  date          date           not null,
  description   text           not null check (length(trim(description)) > 0),
  -- Always positive. Direction comes from `type`, never from the sign.
  amount        numeric(14, 2) not null check (amount > 0),
  -- Nullable on purpose: "uncategorized" is a real state the app shows, not an error.
  account_id    bigint references accounts (id) on delete restrict,
  type          text           not null check (type in ('income', 'expense')),
  -- Stored because it records a human decision; it cannot be derived.
  reconciled    boolean        not null default false,
  statement_id  bigint references statements (id) on delete set null,
  created_at    timestamptz    not null default now()
);

create index transactions_date_idx       on transactions (date);
create index transactions_account_idx    on transactions (account_id);
create index transactions_statement_idx  on transactions (statement_id);

create table reports (
  id          bigint generated always as identity primary key,
  period      text        not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- Generated prose is stored because regenerating it costs money.
  -- The numbers it describes are never stored here; they are recomputed.
  commentary  text,
  summary     text,
  created_at  timestamptz not null default now()
);

-- The app reads and writes through its own server-side connection.
-- Row-level security is on with no policies, so the public browser key can read nothing.
alter table accounts     enable row level security;
alter table statements   enable row level security;
alter table transactions enable row level security;
alter table reports      enable row level security;
