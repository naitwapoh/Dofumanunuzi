-- Run once in a new Supabase project. Already applied to the live project.
create table public.dofu_books (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  book jsonb not null
);
alter table public.dofu_books enable row level security;
revoke all on public.dofu_books from anon, authenticated;
grant select, insert, update on public.dofu_books to authenticated;
create policy own_book on public.dofu_books for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
alter publication supabase_realtime add table public.dofu_books;
