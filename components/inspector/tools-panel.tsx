"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";

import { CapabilityButton, DetailEmpty, EmptyCatalog, InspectorSplit } from "@/components/inspector/capability-list";
import { ResultView } from "@/components/inspector/result-view";
import { SchemaFields } from "@/components/inspector/schema-fields";
import { useCatalogRefresh, useInspectorCall } from "@/components/inspector/use-inspector-action";
import { Button } from "@/components/ui/button";
import { callInspectorTool } from "@/lib/inspector-api";
import { collectPayload, fieldsFromTool } from "@/lib/inspector-fields";
import { describeTool } from "@/lib/inspector-result";
import type { CapabilityCatalog, ToolCallResult, ToolDefinition } from "@/lib/inspector-types";
import { cn } from "@/lib/utils";

type ToolsPanelProps = {
  tools: ToolDefinition[];
  sessionId: string;
  onCatalog: (catalog: CapabilityCatalog) => void;
  onSessionLost: (message: string) => void;
};

export function ToolsPanel({ tools, sessionId, onCatalog, onSessionLost }: ToolsPanelProps) {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const refresh = useCatalogRefresh(sessionId, onCatalog, onSessionLost);
  const selected = tools.find((tool) => tool.name === selectedName) ?? null;

  return (
    <InspectorSplit
      list={
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">도구</h3>
            <Button type="button" variant="outline" size="sm" disabled={refresh.pending} onClick={() => void refresh.refresh()}>
              <RefreshCw className={cn(refresh.pending && "animate-spin")} />
              목록 조회
            </Button>
          </div>
          <RefreshStatus note={refresh.note} error={refresh.error} pending={refresh.pending} />
          {tools.length === 0 ? (
            <EmptyCatalog>조회된 도구가 없습니다.</EmptyCatalog>
          ) : (
            <ul className="flex flex-col gap-1" aria-label="도구 목록">
              {tools.map((tool) => (
                <li key={tool.name}>
                  <CapabilityButton
                    selected={tool.name === selected?.name}
                    title={tool.name}
                    description={tool.description}
                    onClick={() => setSelectedName(tool.name)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      }
      detail={
        selected ? (
          <ToolTester key={selected.name} tool={selected} sessionId={sessionId} onSessionLost={onSessionLost} />
        ) : (
          <DetailEmpty>도구를 선택하면 인수를 입력하고 실행할 수 있습니다.</DetailEmpty>
        )
      }
    />
  );
}

function ToolTester({
  tool,
  sessionId,
  onSessionLost,
}: {
  tool: ToolDefinition;
  sessionId: string;
  onSessionLost: (message: string) => void;
}) {
  const fields = fieldsFromTool(tool);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ToolCallResult | null>(null);
  const call = useInspectorCall();
  const view = result ? describeTool(result) : null;

  function run() {
    const collected = collectPayload(fields, values);
    if (!collected.ok) {
      setErrors(collected.errors);
      setResult(null);
      return;
    }
    setErrors({});
    setResult(null);
    void call.run(
      (signal) => callInspectorTool(sessionId, tool.name, collected.payload, signal),
      setResult,
      onSessionLost,
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div>
        <h3 className="font-mono text-sm font-semibold">{tool.name}</h3>
        {tool.description ? <p className="mt-1 text-sm text-muted-foreground">{tool.description}</p> : null}
      </div>
      <SchemaFields
        fields={fields}
        values={values}
        errors={errors}
        onChange={(name, value) => {
          setValues((current) => ({ ...current, [name]: value }));
          setErrors((current) => {
            if (!current[name]) return current;
            const next = { ...current };
            delete next[name];
            return next;
          });
        }}
      />
      {tool.inputSchema ? (
        <details className="rounded-lg border px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">입력 스키마</summary>
          <pre className="mt-2 overflow-auto font-mono text-xs whitespace-pre-wrap break-all">
            {JSON.stringify(tool.inputSchema, null, 2)}
          </pre>
        </details>
      ) : null}
      <div>
        <Button type="button" disabled={call.pending} onClick={run}>
          도구 실행
        </Button>
      </div>
      <ResultView
        result={view?.result ?? null}
        error={call.error ?? view?.error}
        pending={call.pending}
        empty="실행 결과가 여기에 표시됩니다."
      />
    </div>
  );
}

export function RefreshStatus({
  note,
  error,
  pending,
}: {
  note: string | null;
  error: string | null;
  pending: boolean;
}) {
  if (pending) {
    return (
      <p className="text-xs text-muted-foreground" role="status">
        목록을 조회하는 중...
      </p>
    );
  }
  if (error) {
    return (
      <p className="text-xs text-destructive" role="alert">
        {error}
      </p>
    );
  }
  if (!note) return null;
  return <p className="text-xs text-muted-foreground">{note}</p>;
}
