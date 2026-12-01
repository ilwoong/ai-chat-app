"use client";

import { useEffect, useSyncExternalStore } from "react";

import { storageErrorMessage } from "@/lib/supabase/errors";
import { createFlushController } from "@/lib/supabase/flush";

type RemoteStoreOptions<T> = {
  channel: string;
  empty: T;
  load: () => Promise<{ value: T; corruptLocal: boolean }>;
  persist: (base: T, target: T) => Promise<void>;
  acceptPeer: (value: unknown) => value is T;
  corruptMessage: string;
};

export function createRemoteStore<T>(options: RemoteStoreOptions<T>) {
  let snapshot = options.empty;
  let acked = options.empty;
  let ready = false;
  let storageError: string | null = null;
  let hydration: Promise<void> | null = null;
  let generation = 0;
  let peer: BroadcastChannel | null = null;
  let pagehideBound = false;

  const queue = createFlushController({
    write: persistSnapshot,
    onError: (error) => setStorageError(storageErrorMessage(error)),
    onSuccess: () => setStorageError(null),
  });

  function emitChange() {
    window.dispatchEvent(new Event(options.channel));
  }

  function setStorageError(message: string | null) {
    if (storageError === message) return;
    storageError = message;
    emitChange();
  }

  function subscribe(callback: () => void) {
    window.addEventListener(options.channel, callback);
    return () => window.removeEventListener(options.channel, callback);
  }

  async function persistSnapshot() {
    if (!ready || sameValue(acked, snapshot)) return;
    const target = snapshot;
    await options.persist(acked, target);
    if (snapshot !== target) return;
    acked = structuredClone(target);
    try {
      const channel = new BroadcastChannel(options.channel);
      channel.postMessage(target);
      channel.close();
    } catch {
      // 다른 탭 알림이 실패해도 저장은 유지한다.
    }
  }

  function commit(value: T, immediate = false) {
    snapshot = value;
    emitChange();
    if (immediate) queue.flush();
    else queue.schedule();
  }

  function ensureHydrated() {
    if (!hydration) {
      const current = generation;
      hydration = hydrate().catch((error: unknown) => {
        if (current === generation) hydration = null;
        throw error;
      });
    }
    return hydration;
  }

  function reset() {
    generation += 1;
    peer?.close();
    peer = null;
    snapshot = options.empty;
    acked = structuredClone(options.empty);
    ready = false;
    storageError = null;
    hydration = null;
    emitChange();
  }

  async function hydrate() {
    const current = generation;
    const loaded = await options.load();
    if (current !== generation) return;
    snapshot = loaded.value;
    acked = structuredClone(loaded.value);
    ready = true;
    if (loaded.corruptLocal) setStorageError(options.corruptMessage);
    emitChange();
    peer?.close();
    try {
      peer = new BroadcastChannel(options.channel);
      peer.onmessage = (event: MessageEvent<unknown>) => {
        if (!options.acceptPeer(event.data)) return;
        snapshot = event.data;
        acked = structuredClone(event.data);
        emitChange();
      };
    } catch {
      peer = null;
    }
    if (!pagehideBound) {
      pagehideBound = true;
      window.addEventListener("pagehide", () => queue.flush());
    }
  }

  function useSnapshot() {
    useEffect(() => {
      void ensureHydrated().catch((error: unknown) => setStorageError(storageErrorMessage(error)));
    }, []);
    return useSyncExternalStore(subscribe, () => snapshot, () => options.empty);
  }

  function useReady() {
    return useSyncExternalStore(subscribe, () => ready, () => false);
  }

  function useStorageError() {
    return useSyncExternalStore(subscribe, () => storageError, () => null);
  }

  return {
    commit,
    flush: () => queue.flush(),
    getSnapshot: () => snapshot,
    reset,
    useSnapshot,
    useReady,
    useStorageError,
  };
}

function sameValue<T>(left: T, right: T) {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
