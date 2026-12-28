-- Gives the API a user that owns only its own database. Runs at every start and changes nothing when all is in place.
-- The administrator (naregua) can read files and run programs on the database server. The API never uses it.
\set ON_ERROR_STOP on
\getenv app_password NAREGUA_APP_DB_PASSWORD

select 'create role naregua_app' where not exists (select from pg_roles where rolname = 'naregua_app') \gexec
alter role naregua_app login nosuperuser nocreatedb nocreaterole noreplication password :'app_password';

revoke all on database naregua from public;
alter database naregua owner to naregua_app;
alter schema public owner to naregua_app;

-- Data created before this user existed.
select format('alter schema %I owner to naregua_app', nspname)
from pg_namespace where nspname in ('identity', 'shop', 'booking') \gexec
select format('alter table %I.%I owner to naregua_app', schemaname, tablename)
from pg_tables where schemaname in ('public', 'identity', 'shop', 'booking') \gexec
