drop policy if exists chat_rooms_owner on public.chat_rooms;
drop policy if exists chat_messages_owner on public.chat_messages;
drop policy if exists chat_preferences_owner on public.chat_preferences;
drop policy if exists mcp_servers_owner on public.mcp_servers;

create policy chat_rooms_owner on public.chat_rooms
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

create policy chat_messages_owner on public.chat_messages
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

create policy chat_preferences_owner on public.chat_preferences
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

create policy mcp_servers_owner on public.mcp_servers
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

alter table public.chat_preferences
  drop constraint chat_preferences_active_room_fkey;

alter table public.chat_preferences
  add constraint chat_preferences_active_room_fkey
  foreign key (active_room_id, user_id)
  references public.chat_rooms (id, user_id)
  on delete set null (active_room_id);

create or replace function public.replace_mcp_servers(servers jsonb)
returns void
language plpgsql
set search_path to ''
as $function$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null or coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if jsonb_typeof(servers) is distinct from 'array' then
    raise exception 'servers must be an array' using errcode = '22023';
  end if;

  delete from public.mcp_servers where user_id = uid;

  insert into public.mcp_servers (
    id, user_id, name, transport, command, args, env, url, headers, position
  )
  select
    (entry.item->>'id')::uuid,
    uid,
    entry.item->>'name',
    entry.item->>'transport',
    coalesce(entry.item->>'command', ''),
    coalesce(entry.item->'args', '[]'::jsonb),
    coalesce(entry.item->'env', '[]'::jsonb),
    coalesce(entry.item->>'url', ''),
    coalesce(entry.item->'headers', '[]'::jsonb),
    entry.ordinality::integer - 1
  from jsonb_array_elements(servers) with ordinality as entry(item, ordinality);
end;
$function$;

delete from auth.users where is_anonymous is true;
