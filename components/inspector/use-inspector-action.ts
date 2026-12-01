"use client";

import { useEffect, useRef, useState } from "react";

import { InspectorRequestError, isInspectorAbort, refreshInspectorCatalog } from "@/lib/inspector-api";
import type { CapabilityCatalog } from "@/lib/inspector-types";

export function useCatalogRefresh(
  sessionId: string,
  onCatalog: (catalog: CapabilityCatalog) => void,
  onSessionLost: (message: string) => void,
) {
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function refresh() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPending(true);
    setError(null);
    try {
      const catalog = await refreshInspectorCatalog(sessionId, controller.signal);
      if (controller.signal.aborted) return;
      onCatalog(catalog);
      setNote("목록을 다시 불러왔습니다.");
    } catch (caught) {
      if (isInspectorAbort(caught) || controller.signal.aborted) return;
      if (caught instanceof InspectorRequestError && caught.status === 404) {
        onSessionLost(caught.message);
        return;
      }
      setError(caught instanceof InspectorRequestError ? caught.message : "목록을 불러오지 못했습니다.");
    } finally {
      if (abortRef.current === controller) setPending(false);
    }
  }

  return { note, error, pending, refresh };
}

export function useInspectorCall() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function run<T>(
    task: (signal: AbortSignal) => Promise<T>,
    onSuccess: (value: T) => void,
    onSessionLost: (message: string) => void,
  ) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPending(true);
    setError(null);
    try {
      const value = await task(controller.signal);
      if (controller.signal.aborted) return;
      onSuccess(value);
    } catch (caught) {
      if (isInspectorAbort(caught) || controller.signal.aborted) return;
      if (caught instanceof InspectorRequestError && caught.status === 404) {
        onSessionLost(caught.message);
        return;
      }
      setError(caught instanceof InspectorRequestError ? caught.message : "요청을 처리하지 못했습니다.");
    } finally {
      if (abortRef.current === controller) setPending(false);
    }
  }

  return { pending, error, run };
}
