-- For a NEW database only. In the shared project this is already done: the user
-- exists, and you only need 01_set_app_user_password.sql.
--
-- Run once in the Supabase SQL Editor, BEFORE the first migration.
--
-- Creates the database user this app connects as. It starts with no access to
-- anything; the migration then grants it the `findash` schema only. The main
-- database password (the `postgres` user) is never given to this app.
--
-- 1. Replace CHOOSE-A-LONG-PASSWORD below with a new password from your
--    password manager. Letters and digits only keeps the connection string simple.
-- 2. Run it.
-- 3. Do not save this file with the real password in it.

create role findash_app with login password 'CHOOSE-A-LONG-PASSWORD' nosuperuser nocreatedb nocreaterole noinherit;
