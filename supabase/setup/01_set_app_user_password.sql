-- Run once in the Supabase SQL Editor. Only Hillary runs this.
--
-- The findash_app user already exists in the shared project (created on
-- 4 December 2026 with no password and no login). This gives it a password
-- and lets it sign in. Until this runs, the app cannot connect.
--
-- 1. Replace CHOOSE-A-LONG-PASSWORD with a new password from your password
--    manager. Letters and digits only keeps the connection string simple.
-- 2. Run it.
-- 3. Do not save this file, or a Supabase snippet, with the real password in it.

alter role findash_app with login password 'CHOOSE-A-LONG-PASSWORD';
