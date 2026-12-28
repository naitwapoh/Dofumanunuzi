do $$ begin
if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='dofu_pickups') then
alter publication supabase_realtime add table public.dofu_pickups;
end if;
end $$;
