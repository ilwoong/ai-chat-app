drop policy if exists chat_rooms_owner on public.chat_rooms;
drop policy if exists chat_messages_owner on public.chat_messages;
drop policy if exists chat_preferences_owner on public.chat_preferences;
drop policy if exists mcp_servers_owner on public.mcp_servers;

create policy chat_rooms_owner on public.chat_rooms
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  );

create policy chat_messages_owner on public.chat_messages
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  );

create policy chat_preferences_owner on public.chat_preferences
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  );

create policy mcp_servers_owner on public.mcp_servers
  for all
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  )
  with check (
    (select auth.uid()) = user_id
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  );

create index chat_messages_room_user_idx on public.chat_messages (room_id, user_id);

drop index if exists public.chat_preferences_active_room_idx;

create index chat_preferences_active_room_user_idx on public.chat_preferences (active_room_id, user_id);
