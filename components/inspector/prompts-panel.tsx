"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";

import { CapabilityButton, DetailEmpty, EmptyCatalog, InspectorSplit } from "@/components/inspector/capability-list";
import { ContentBlocks } from "@/components/inspector/content-blocks";
import { SchemaFields } from "@/components/inspector/schema-fields";
import { RefreshStatus } from "@/components/inspector/tools-panel";
import { useCatalogRefresh, useInspectorCall } from "@/components/inspector/use-inspector-action";
import { Button } from "@/components/ui/button";
import { getInspectorPrompt } from "@/lib/inspector-api";
import { collectPayload, fieldsFromPrompt } from "@/lib/inspector-fields";
import type { CapabilityCatalog, PromptDefinition, PromptGetResult } from "@/lib/inspector-types";
import { cn } from "@/lib/utils";

type PromptsPanelProps = {
  prompts: PromptDefinition[];
  sessionId: string;
  onCatalog: (catalog: CapabilityCatalog) => void;
  onSessionLost: (message: string) => void;
};

export function PromptsPanel({ prompts, sessionId, onCatalog, onSessionLost }: PromptsPanelProps) {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const refresh = useCatalogRefresh(sessionId, onCatalog, onSessionLost);
  const selected = prompts.find((prompt) => prompt.name === selectedName) ?? null;

  return (
    <InspectorSplit
      list={
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">프롬프트</h3>
            <Button type="button" variant="outline" size="sm" disabled={refresh.pending} onClick={() => void refresh.refresh()}>
              <RefreshCw className={cn(refresh.pending && "animate-spin")} />
              목록 조회
            </Button>
          </div>
          <RefreshStatus note={refresh.note} error={refresh.error} pending={refresh.pending} />
          {prompts.length === 0 ? (
            <EmptyCatalog>조회된 프롬프트가 없습니다.</EmptyCatalog>
          ) : (
            <ul className="flex flex-col gap-1" aria-label="프롬프트 목록">
              {prompts.map((prompt) => (
                <li key={prompt.name}>
                  <CapabilityButton
                    selected={prompt.name === selected?.name}
                    title={prompt.name}
                    description={prompt.description}
                    onClick={() => setSelectedName(prompt.name)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      }
      detail={
        selected ? (
          <PromptTester key={selected.name} prompt={selected} sessionId={sessionId} onSessionLost={onSessionLost} />
        ) : (
          <DetailEmpty>프롬프트를 선택하면 인수를 넣고 메시지를 볼 수 있습니다.</DetailEmpty>
        )
      }
    />
  );
}

function PromptTester({
  prompt,
  sessionId,
  onSessionLost,
}: {
  prompt: PromptDefinition;
  sessionId: string;
  onSessionLost: (message: string) => void;
}) {
  const fields = fieldsFromPrompt(prompt);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PromptGetResult | null>(null);
  const call = useInspectorCall();

  function run() {
    const collected = collectPayload(fields, values);
    if (!collected.ok) {
      setErrors(collected.errors);
      setResult(null);
      return;
    }
    setErrors({});
    setResult(null);
    const args: Record<string, string> = {};
    for (const [key, value] of Object.entries(collected.payload)) {
      args[key] = typeof value === "string" ? value : JSON.stringify(value);
    }
    void call.run((signal) => getInspectorPrompt(sessionId, prompt.name, args, signal), setResult, onSessionLost);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div>
        <h3 className="font-mono text-sm font-semibold">{prompt.name}</h3>
        {prompt.description ? <p className="mt-1 text-sm text-muted-foreground">{prompt.description}</p> : null}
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
      <div>
        <Button type="button" disabled={call.pending} onClick={run}>
          프롬프트 가져오기
        </Button>
      </div>
      {call.pending ? (
        <p className="text-sm text-muted-foreground" role="status">
          실행 중...
        </p>
      ) : null}
      {call.error ? (
        <p className="text-sm whitespace-pre-wrap text-destructive" role="alert">
          {call.error}
        </p>
      ) : null}
      {result ? (
        <div className="flex flex-col gap-3">
          {result.description ? <p className="text-sm text-muted-foreground">{result.description}</p> : null}
          {result.messages.map((message, index) => (
            <article key={`${message.role}-${index}`} className="rounded-lg border bg-muted/40 px-3 py-3">
              <p className="text-xs font-medium text-muted-foreground">{message.role}</p>
              <div className="mt-2">
                <ContentBlocks blocks={message.content} />
              </div>
            </article>
          ))}
        </div>
      ) : call.pending || call.error ? null : (
        <p className="text-sm text-muted-foreground">가져온 메시지가 여기에 표시됩니다.</p>
      )}
    </div>
  );
}
