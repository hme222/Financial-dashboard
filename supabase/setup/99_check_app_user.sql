-- Run in the Supabase SQL Editor AFTER the migration. Read-only.
--
-- Lists every table outside `findash` that the app's user could read or write.
-- Expected result: no rows. If rows appear, the app can reach another app's
-- data; stop and fix the grants before putting DATABASE_URL in .env.local.

select n.nspname as schema, c.relname as "table",
       has_table_privilege('findash_app', c.oid, 'select') as can_read,
       has_table_privilege('findash_app', c.oid, 'insert, update, delete') as can_write
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p', 'v', 'm')
  and n.nspname not in ('findash', 'pg_catalog', 'information_schema')
  and n.nspname not like 'pg\_%'
  and has_schema_privilege('findash_app', n.oid, 'usage')
  and (has_table_privilege('findash_app', c.oid, 'select') or has_table_privilege('findash_app', c.oid, 'insert, update, delete'))
order by 1, 2;
