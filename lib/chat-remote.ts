"use client";

import { CHAT_STORAGE_KEY, isChatMessage, readLocalChat } from "@/lib/chat-record";
import type { ChatMessage, ChatRoom, ChatStore } from "@/lib/chat-types";
import { getSupabase } from "@/lib/supabase/browser";
import { ensureUserId } from "@/lib/supabase/session";

type RoomRow = {
  id: string;
  title: string;
  custom_title: boolean;
  created_at: string;
  updated_at: string;
};

type MessageRow = {
  id: string;
  room_id: string;
  role: string;
  content: string;
  tool_calls: unknown;
  created_at: string;
  position: number;
};

export async function loadChatStore() {
  const remote = await fetchRemote();
  const local = readLocalChat();
  if (local === "corrupt") return { store: remote, corruptLocal: remote.rooms.length === 0 };
  if (!local) return { store: remote, corruptLocal: false };

  const known = new Set(remote.rooms.map((room) => room.id));
  const extra = local.rooms.filter((room) => !known.has(room.id));
  const imported = remote.rooms.length === 0 ? local : { activeId: remote.activeId, rooms: [...remote.rooms, ...extra] };
  const shouldWrite = remote.rooms.length === 0 ? local.rooms.length > 0 : extra.length > 0;
  const store = shouldWrite ? withActiveRoom(imported) : remote;
  if (shouldWrite) await syncChatStore(remote, store);
  localStorage.removeItem(CHAT_STORAGE_KEY);
  return { store, corruptLocal: false };
}

export async function syncChatStore(previous: ChatStore, next: ChatStore) {
  const supabase = getSupabase();
  const userId = await ensureUserId();
  const previousRooms = new Map(previous.rooms.map((room) => [room.id, room]));
  const nextIds = new Set(next.rooms.map((room) => room.id));

  const roomRows = next.rooms
    .filter((room) => {
      const prior = previousRooms.get(room.id);
      return !prior || roomMetaChanged(prior, room);
    })
    .map((room) => toRoomRow(userId, room));
  if (roomRows.length > 0) {
    const { error } = await supabase.from("chat_rooms").upsert(roomRows);
    if (error) throw error;
  }

  if (next.activeId && nextIds.has(next.activeId)) {
    const { error } = await supabase.from("chat_preferences").upsert({
      user_id: userId,
      active_room_id: next.activeId,
    });
    if (error) throw error;
  }

  const removed = previous.rooms.filter((room) => !nextIds.has(room.id)).map((room) => room.id);
  if (removed.length > 0) {
    const { error } = await supabase.from("chat_rooms").delete().in("id", removed);
    if (error) throw error;
  }

  for (const room of next.rooms) {
    await syncMessages(userId, previousRooms.get(room.id), room);
  }
}

async function fetchRemote(): Promise<ChatStore> {
  const supabase = getSupabase();
  const userId = await ensureUserId();
  const [roomsResult, messagesResult, preferenceResult] = await Promise.all([
    supabase
      .from("chat_rooms")
      .select("id, title, custom_title, created_at, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("chat_messages")
      .select("id, room_id, role, content, tool_calls, created_at, position")
      .eq("user_id", userId)
      .order("position", { ascending: true }),
    supabase.from("chat_preferences").select("active_room_id").eq("user_id", userId).maybeSingle(),
  ]);
  if (roomsResult.error) throw roomsResult.error;
  if (messagesResult.error) throw messagesResult.error;
  if (preferenceResult.error) throw preferenceResult.error;

  const messages = new Map<string, ChatMessage[]>();
  for (const row of (messagesResult.data ?? []) as MessageRow[]) {
    const message = toMessage(row);
    if (!message) continue;
    const list = messages.get(row.room_id) ?? [];
    list.push(message);
    messages.set(row.room_id, list);
  }

  const rooms = ((roomsResult.data ?? []) as RoomRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    customTitle: row.custom_title === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages: messages.get(row.id) ?? [],
  }));
  const activeRoomId = preferenceResult.data?.active_room_id;
  const activeId = rooms.some((room) => room.id === activeRoomId) ? String(activeRoomId) : (rooms[0]?.id ?? "");
  return { activeId, rooms };
}

async function syncMessages(userId: string, previous: ChatRoom | undefined, room: ChatRoom) {
  const supabase = getSupabase();
  const prior = previous?.messages ?? [];
  const shapeChanged =
    prior.length !== room.messages.length || prior.some((message, index) => message.id !== room.messages[index]?.id);

  if (shapeChanged) {
    const deleted = await supabase.from("chat_messages").delete().eq("room_id", room.id);
    if (deleted.error) throw deleted.error;
    if (room.messages.length === 0) return;
    const inserted = await supabase.from("chat_messages").insert(room.messages.map((message, position) => toMessageRow(userId, room.id, message, position)));
    if (inserted.error) throw inserted.error;
    return;
  }

  const changed = room.messages.flatMap((message, position) =>
    messageChanged(prior[position], message) ? [toMessageRow(userId, room.id, message, position)] : [],
  );
  if (changed.length === 0) return;
  const saved = await supabase.from("chat_messages").upsert(changed);
  if (saved.error) throw saved.error;
}

function toRoomRow(userId: string, room: ChatRoom) {
  return {
    id: room.id,
    user_id: userId,
    title: room.title,
    custom_title: room.customTitle,
    created_at: room.createdAt,
    updated_at: room.updatedAt,
  };
}

function toMessageRow(userId: string, roomId: string, message: ChatMessage, position: number) {
  return {
    id: message.id,
    room_id: roomId,
    user_id: userId,
    role: message.role,
    content: message.content,
    tool_calls: message.toolCalls ?? [],
    created_at: message.createdAt,
    position,
  };
}

function toMessage(row: MessageRow): ChatMessage | null {
  const toolCalls = Array.isArray(row.tool_calls) && row.tool_calls.length > 0 ? row.tool_calls : undefined;
  const message = {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at,
    ...(toolCalls ? { toolCalls } : {}),
  };
  return isChatMessage(message) ? message : null;
}

function roomMetaChanged(previous: ChatRoom, next: ChatRoom) {
  return (
    previous.title !== next.title ||
    previous.customTitle !== next.customTitle ||
    previous.createdAt !== next.createdAt ||
    previous.updatedAt !== next.updatedAt
  );
}

function messageChanged(previous: ChatMessage | undefined, next: ChatMessage) {
  if (!previous) return true;
  return (
    previous.role !== next.role ||
    previous.content !== next.content ||
    previous.createdAt !== next.createdAt ||
    JSON.stringify(previous.toolCalls ?? []) !== JSON.stringify(next.toolCalls ?? [])
  );
}

function withActiveRoom(store: ChatStore): ChatStore {
  if (store.rooms.length === 0) return { activeId: "", rooms: [] };
  const activeId = store.rooms.some((room) => room.id === store.activeId) ? store.activeId : store.rooms[0].id;
  return { activeId, rooms: store.rooms };
}
