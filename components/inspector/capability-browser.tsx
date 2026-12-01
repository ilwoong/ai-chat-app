"use client";

import { useState } from "react";

import { PromptsPanel } from "@/components/inspector/prompts-panel";
import { ResourcesPanel } from "@/components/inspector/resources-panel";
import { ToolsPanel } from "@/components/inspector/tools-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { serverSummary, transportLabel } from "@/lib/inspector-config";
import type { CapabilityCatalog, McpServerConfig } from "@/lib/inspector-types";

type CapabilityTab = "tools" | "resources" | "prompts";

type CapabilityBrowserProps = {
  server: McpServerConfig;
  catalog: CapabilityCatalog;
  sessionId: string;
  serverVersion?: string;
  instructions?: string;
  onDisconnect: () => void;
  onEdit: () => void;
  onCatalog: (catalog: CapabilityCatalog) => void;
  onSessionLost: (message: string) => void;
};

export function CapabilityBrowser({
  server,
  catalog,
  sessionId,
  serverVersion,
  instructions,
  onDisconnect,
  onEdit,
  onCatalog,
  onSessionLost,
}: CapabilityBrowserProps) {
  const [tab, setTab] = useState<CapabilityTab>("tools");
  const resourceCount = catalog.resources.length + catalog.resourceTemplates.length;

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold">{server.name.trim() || "이름 없음"}</h2>
            <Badge variant="secondary">연결됨</Badge>
            <Badge variant="outline">{transportLabel(server.transport)}</Badge>
          </div>
          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{serverSummary(server)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            설정 편집
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onDisconnect}>
            연결 해제
          </Button>
        </div>
      </div>
      <div className="border-b px-4 py-2 text-xs text-muted-foreground">
        <p>{serverVersion ? `서버 ${serverVersion}` : "서버가 버전을 알려주지 않았습니다."}</p>
        {instructions ? <p className="mt-1 whitespace-pre-wrap text-foreground">{instructions}</p> : null}
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (value === "tools" || value === "resources" || value === "prompts") setTab(value);
        }}
        className="min-h-0 flex-1 gap-0"
      >
        <div className="border-b px-4 py-2">
          <TabsList>
            <TabsTrigger value="tools">
              도구
              <Count value={catalog.tools.length} />
            </TabsTrigger>
            <TabsTrigger value="resources">
              리소스
              <Count value={resourceCount} />
            </TabsTrigger>
            <TabsTrigger value="prompts">
              프롬프트
              <Count value={catalog.prompts.length} />
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="tools" keepMounted className="flex min-h-0 flex-col">
          <ToolsPanel tools={catalog.tools} sessionId={sessionId} onCatalog={onCatalog} onSessionLost={onSessionLost} />
        </TabsContent>
        <TabsContent value="resources" keepMounted className="flex min-h-0 flex-col">
          <ResourcesPanel
            resources={catalog.resources}
            templates={catalog.resourceTemplates}
            sessionId={sessionId}
            onCatalog={onCatalog}
            onSessionLost={onSessionLost}
          />
        </TabsContent>
        <TabsContent value="prompts" keepMounted className="flex min-h-0 flex-col">
          <PromptsPanel prompts={catalog.prompts} sessionId={sessionId} onCatalog={onCatalog} onSessionLost={onSessionLost} />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function Count({ value }: { value: number }) {
  return <span className="rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">{value}</span>;
}
