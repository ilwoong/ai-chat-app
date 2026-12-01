"use client";

import { resetChatStore } from "@/lib/chat-storage";
import { resetInspectorStore } from "@/lib/inspector-storage";

let boundUserId: string | null = null;

export function bindAccountStores(userId: string) {
  if (boundUserId === userId) return;
  boundUserId = userId;
  resetChatStore();
  resetInspectorStore();
}

export function releaseAccountStores() {
  if (boundUserId === null) return;
  boundUserId = null;
  resetChatStore();
  resetInspectorStore();
}
