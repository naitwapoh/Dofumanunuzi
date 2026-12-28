begin;
create table public.dofu_pickups (
 token uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created timestamptz not null default now(), expires timestamptz not null default now()+interval '48 hours',
 worker text not null, items jsonb not null check(jsonb_array_length(items)>0), revoked boolean not null default false);
alter table public.dofu_pickups enable row level security;
revoke all on public.dofu_pickups from anon, authenticated;
grant select,insert(worker,items),update(revoked) on public.dofu_pickups to authenticated;
create policy manage_pickups on public.dofu_pickups for all to authenticated using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
create function public.dofu_check(p_token uuid,p_index integer default null,p_done boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_index is not null and p_done is not null then
 update public.dofu_pickups set items=jsonb_set(items,array[p_index::text,'done'],to_jsonb(p_done)) where token=p_token and not revoked and expires>now() and p_index>=0 and p_index<jsonb_array_length(items);
 end if;
 select jsonb_build_object('items',items,'expires',expires) into result from public.dofu_pickups where token=p_token and not revoked and expires>now();
 return result;
end; $$;
revoke all on function public.dofu_check(uuid,integer,boolean) from public;
grant execute on function public.dofu_check(uuid,integer,boolean) to anon,authenticated;
commit;
