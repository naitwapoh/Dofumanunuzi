begin;
create function public.dofu_quantity(p_token uuid,p_index integer,p_qty numeric) returns jsonb language plpgsql security definer set search_path='' as $$
declare requested numeric;
begin
 select (items->p_index->>'qty')::numeric into requested from public.dofu_pickups where token=p_token and not revoked and expires>now() and p_index>=0 for update;
 if requested is null then return null; end if;
 if p_qty is null or p_qty<0 or p_qty>requested or round(p_qty,3)<>p_qty then raise exception 'Quantity outside requested range'; end if;
 update public.dofu_pickups set items=jsonb_set(items,array[p_index::text],(items->p_index)||jsonb_build_object('bought',p_qty,'done',p_qty=requested)) where token=p_token;
 return public.dofu_check(p_token);
end; $$;
revoke all on function public.dofu_quantity(uuid,integer,numeric) from public;
grant execute on function public.dofu_quantity(uuid,integer,numeric) to anon,authenticated;
create or replace function public.dofu_check(p_token uuid,p_index integer default null,p_done boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_index is not null and p_done is not null then
 update public.dofu_pickups set items=jsonb_set(items #- array[p_index::text,'bought'],array[p_index::text,'done'],to_jsonb(p_done)) where token=p_token and not revoked and expires>now() and p_index>=0 and p_index<jsonb_array_length(items);
 end if;
 select jsonb_build_object('items',items,'expires',expires) into result from public.dofu_pickups where token=p_token and not revoked and expires>now();
 return result;
end; $$;

commit;
