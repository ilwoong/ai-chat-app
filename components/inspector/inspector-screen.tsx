"use client";

import { Cable, PanelLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AccountMenu } from "@/components/auth/account-menu";
import { CapabilityBrowser } from "@/components/inspector/capability-browser";
import { ConfigDialog } from "@/components/inspector/config-dialog";
import { ConnectionForm } from "@/components/inspector/connection-form";
import { ServerSidebar } from "@/components/inspector/server-sidebar";
import { StorageAlert } from "@/components/storage-alert";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InspectorRequestError,
  connectInspector,
  isInspectorAbort,
  loadLiveInspectorSessions,
  releaseInspectorSession,
} from "@/lib/inspector-api";
import { parseServers, serializeServers, validateServer } from "@/lib/inspector-config";
import { setInspectorServers, useInspectorServers, useInspectorStorageError } from "@/lib/inspector-storage";
import type { CapabilityCatalog, McpServerConfig } from "@/lib/inspector-types";

type Runtime = {
  sessionId: string;
  serverVersion?: string;
  instructions?: string;
  catalog: CapabilityCatalog;
};

function createServer(servers: McpServerConfig[]): McpServerConfig {
  const names = new Set(servers.map((server) => server.name));
  let name = "새 서버";
  let index = 2;
  while (names.has(name)) {
    name = `새 서버 ${index}`;
    index += 1;
  }
  return {
    id: crypto.randomUUID(),
    name,
    transport: "stdio",
    command: "",
    args: [],
    env: [],
    url: "",
    headers: [],
  };
}

export function InspectorScreen() {
  const { servers, ready } = useInspectorServers();
  const storageError = useInspectorStorageError();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [runtime, setRuntime] = useState<Record<string, Runtime>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [connectError, setConnectError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [configMode, setConfigMode] = useState<"import" | "export" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const connectAbort = useRef<AbortController | null>(null);
  const runtimeRef = useRef(runtime);
  const releasedRef = useRef(new Set<string>());

  function commitRuntime(update: (current: Record<string, Runtime>) => Record<string, Runtime>) {
    setRuntime((current) => {
      const next = update(current);
      runtimeRef.current = next;
      return next;
    });
  }

  const selected = servers.find((server) => server.id === selectedId) ?? (ready ? (servers[0] ?? null) : null);
  const activeRuntime = selected ? runtime[selected.id] : undefined;

  useEffect(() => {
    return () => {
      connectAbort.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const known = new Set(servers.map((server) => server.id));
    const controller = new AbortController();
    void loadLiveInspectorSessions(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        const sessions = result.servers.filter(
          (session) => known.has(session.serverId) && !releasedRef.current.has(session.serverId),
        );
        if (sessions.length === 0) return;
        commitRuntime((current) => {
          const next = { ...current };
          for (const session of sessions) {
            if (next[session.serverId] || releasedRef.current.has(session.serverId)) continue;
            next[session.serverId] = {
              sessionId: session.sessionId,
              serverVersion: session.serverVersion,
              instructions: session.instructions,
              catalog: session.catalog,
            };
          }
          return next;
        });
        setSelectedId((current) => current ?? sessions[0]?.serverId ?? null);
      })
      .catch((error: unknown) => {
        if (isInspectorAbort(error) || controller.signal.aborted) return;
      });
    return () => controller.abort();
    // Restore once when saved servers are ready. Later form edits should not reconnect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  function requestDelete(id: string) {
    const server = servers.find((item) => item.id === id);
    if (!server) return;
    setDeleteTarget({ id: server.id, name: server.name.trim() || "이름 없음" });
    setDeleteOpen(true);
  }

  function selectServer(id: string) {
    connectAbort.current?.abort();
    connectAbort.current = null;
    setPending(false);
    setSelectedId(id);
    setErrors({});
    setConnectError(null);
    setSidebarOpen(false);
  }

  function addServer() {
    const server = createServer(servers);
    setInspectorServers([...servers, server]);
    setSelectedId(server.id);
    setErrors({});
    setConnectError(null);
    setSidebarOpen(false);
  }

  function updateServer(patch: Partial<McpServerConfig>) {
    if (!selected) return;
    setInspectorServers(servers.map((server) => (server.id === selected.id ? { ...server, ...patch } : server)));
    setErrors({});
    setConnectError(null);
  }

  function dropRuntime(id: string) {
    releasedRef.current.add(id);
    const sessionId = runtimeRef.current[id]?.sessionId;
    commitRuntime((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
    if (sessionId) void releaseInspectorSession(sessionId);
  }

  function deleteServer() {
    if (!deleteTarget) return;
    const remaining = servers.filter((server) => server.id !== deleteTarget.id);
    setInspectorServers(remaining);
    dropRuntime(deleteTarget.id);
    if (selected?.id === deleteTarget.id) setSelectedId(remaining[0]?.id ?? null);
    setErrors({});
    setConnectError(null);
    setDeleteOpen(false);
  }

  async function connect() {
    if (!selected || pending) return;
    const server = selected;
    const nextErrors = validateServer(server, servers);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    releasedRef.current.delete(server.id);
    connectAbort.current?.abort();
    const controller = new AbortController();
    connectAbort.current = controller;
    setPending(true);
    setConnectError(null);
    try {
      const snapshot = await connectInspector(server, controller.signal);
      if (controller.signal.aborted) {
        void releaseInspectorSession(snapshot.sessionId);
        return;
      }
      commitRuntime((current) => ({
        ...current,
        [server.id]: {
          sessionId: snapshot.sessionId,
          serverVersion: snapshot.serverVersion,
          instructions: snapshot.instructions,
          catalog: snapshot.catalog,
        },
      }));
    } catch (error) {
      if (isInspectorAbort(error) || controller.signal.aborted) return;
      setConnectError(error instanceof InspectorRequestError ? error.message : "MCP 서버에 연결하지 못했습니다.");
    } finally {
      if (connectAbort.current === controller) {
        connectAbort.current = null;
        setPending(false);
      }
    }
  }

  function disconnect(id: string) {
    dropRuntime(id);
  }

  function replaceCatalog(catalog: CapabilityCatalog) {
    if (!selected) return;
    const id = selected.id;
    commitRuntime((current) => {
      const existing = current[id];
      if (!existing) return current;
      return { ...current, [id]: { ...existing, catalog } };
    });
  }

  function loseSession(message: string) {
    if (!selected) return;
    dropRuntime(selected.id);
    setConnectError(message);
  }

  function importConfig(text: string) {
    const parsed = parseServers(text);
    if (!parsed.ok) return parsed.error;
    for (const server of servers) releasedRef.current.add(server.id);
    connectAbort.current?.abort();
    connectAbort.current = null;
    setPending(false);
    for (const session of Object.values(runtimeRef.current)) {
      void releaseInspectorSession(session.sessionId);
    }
    setInspectorServers(parsed.value);
    commitRuntime(() => ({}));
    setErrors({});
    setConnectError(null);
    setSelectedId(parsed.value[0]?.id ?? null);
    setSidebarOpen(false);
    return null;
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="서버 목록"
          onClick={() => setSidebarOpen(true)}
        >
          <PanelLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-base font-semibold">
            <Cable className="size-4" aria-hidden="true" />
            MCP 인스펙터
          </h1>
          <p className="truncate text-xs text-muted-foreground">서버를 연결하고 도구, 리소스, 프롬프트를 확인합니다.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <AccountMenu />
          <ThemeToggle />
          <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
            채팅
          </Link>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <ServerSidebar
          servers={servers}
          selectedId={selected?.id ?? null}
          connectedIds={Object.keys(runtime)}
          ready={ready}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onSelect={selectServer}
          onAdd={addServer}
          onDelete={requestDelete}
          onImport={() => setConfigMode("import")}
          onExport={() => setConfigMode("export")}
        />
        <main className="flex min-w-0 flex-1 flex-col">
          {ready && storageError ? <StorageAlert message={storageError} className="px-4 pt-4" /> : null}
          {!ready ? (
            storageError ? (
              <StorageAlert message={storageError} className="px-4 py-6" />
            ) : (
              <p className="px-4 py-6 text-sm text-muted-foreground">설정을 불러오는 중...</p>
            )
          ) : !selected ? (
            <EmptyInspector onAdd={addServer} />
          ) : activeRuntime ? (
            <CapabilityBrowser
              key={selected.id}
              server={selected}
              catalog={activeRuntime.catalog}
              sessionId={activeRuntime.sessionId}
              serverVersion={activeRuntime.serverVersion}
              instructions={activeRuntime.instructions}
              onDisconnect={() => disconnect(selected.id)}
              onEdit={() => disconnect(selected.id)}
              onCatalog={replaceCatalog}
              onSessionLost={loseSession}
            />
          ) : (
            <div className="min-h-0 flex-1 overflow-auto">
              <ConnectionForm
                key={selected.id}
                server={selected}
                errors={errors}
                pending={pending}
                connectError={connectError}
                onChange={updateServer}
                onConnect={() => void connect()}
                onDelete={() => requestDelete(selected.id)}
              />
            </div>
          )}
        </main>
      </div>
      <ConfigDialog
        mode={configMode}
        json={serializeServers(servers)}
        onOpenChange={(open) => {
          if (!open) setConfigMode(null);
        }}
        onImport={importConfig}
      />
      <Dialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onOpenChangeComplete={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>서버 삭제</DialogTitle>
            <DialogDescription>{`"${deleteTarget?.name ?? "서버"}" 설정을 이 브라우저에서 삭제합니다.`}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
              취소
            </Button>
            <Button type="button" variant="destructive" onClick={deleteServer}>
              삭제
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptyInspector({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <Cable className="size-8 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-base font-semibold">등록된 MCP 서버가 없습니다</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        서버를 추가하면 STDIO 또는 Streamable HTTP로 연결하고, 도구·리소스·프롬프트를 실행할 수 있습니다.
      </p>
      <Button type="button" onClick={onAdd}>
        서버 추가
      </Button>
    </div>
  );
}
