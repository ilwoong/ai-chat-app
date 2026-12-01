"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";

import { CapabilityButton, DetailEmpty, EmptyCatalog, InspectorSplit } from "@/components/inspector/capability-list";
import { ResourceOutput } from "@/components/inspector/content-blocks";
import { ResultView } from "@/components/inspector/result-view";
import { SchemaFields } from "@/components/inspector/schema-fields";
import { RefreshStatus } from "@/components/inspector/tools-panel";
import { useCatalogRefresh, useInspectorCall } from "@/components/inspector/use-inspector-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { readInspectorResource } from "@/lib/inspector-api";
import { collectPayload, fillTemplate, templateParams } from "@/lib/inspector-fields";
import type {
  CapabilityCatalog,
  InspectorField,
  ResourceDefinition,
  ResourceReadResult,
  ResourceTemplateDefinition,
} from "@/lib/inspector-types";
import { cn } from "@/lib/utils";

type Selection = { kind: "resource"; uri: string } | { kind: "template"; uriTemplate: string } | null;

type ResourcesPanelProps = {
  resources: ResourceDefinition[];
  templates: ResourceTemplateDefinition[];
  sessionId: string;
  onCatalog: (catalog: CapabilityCatalog) => void;
  onSessionLost: (message: string) => void;
};

export function ResourcesPanel({ resources, templates, sessionId, onCatalog, onSessionLost }: ResourcesPanelProps) {
  const [selection, setSelection] = useState<Selection>(null);
  const refresh = useCatalogRefresh(sessionId, onCatalog, onSessionLost);
  const resource = resources.find((item) => selection?.kind === "resource" && item.uri === selection.uri) ?? null;
  const template =
    templates.find((item) => selection?.kind === "template" && item.uriTemplate === selection.uriTemplate) ?? null;
  const empty = resources.length === 0 && templates.length === 0;

  return (
    <InspectorSplit
      list={
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">리소스</h3>
            <Button type="button" variant="outline" size="sm" disabled={refresh.pending} onClick={() => void refresh.refresh()}>
              <RefreshCw className={cn(refresh.pending && "animate-spin")} />
              목록 조회
            </Button>
          </div>
          <RefreshStatus note={refresh.note} error={refresh.error} pending={refresh.pending} />
          {empty ? (
            <EmptyCatalog>조회된 리소스가 없습니다.</EmptyCatalog>
          ) : (
            <>
              <section className="flex flex-col gap-1">
                <h4 className="px-1 text-xs font-medium text-muted-foreground">리소스</h4>
                {resources.length === 0 ? (
                  <p className="px-1 text-xs text-muted-foreground">리소스가 없습니다.</p>
                ) : (
                  <ul className="flex flex-col gap-1" aria-label="리소스 목록">
                    {resources.map((item) => (
                      <li key={item.uri}>
                        <CapabilityButton
                          selected={resource?.uri === item.uri}
                          title={item.name}
                          meta={item.uri}
                          description={item.description}
                          onClick={() => setSelection({ kind: "resource", uri: item.uri })}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="flex flex-col gap-1">
                <h4 className="px-1 text-xs font-medium text-muted-foreground">템플릿</h4>
                {templates.length === 0 ? (
                  <p className="px-1 text-xs text-muted-foreground">템플릿이 없습니다.</p>
                ) : (
                  <ul className="flex flex-col gap-1" aria-label="리소스 템플릿 목록">
                    {templates.map((item) => (
                      <li key={item.uriTemplate}>
                        <CapabilityButton
                          selected={template?.uriTemplate === item.uriTemplate}
                          title={item.name}
                          meta={item.uriTemplate}
                          description={item.description}
                          onClick={() => setSelection({ kind: "template", uriTemplate: item.uriTemplate })}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      }
      detail={
        resource ? (
          <ResourceTester key={resource.uri} uri={resource.uri} resource={resource} sessionId={sessionId} onSessionLost={onSessionLost} />
        ) : template ? (
          <TemplateTester key={template.uriTemplate} template={template} sessionId={sessionId} onSessionLost={onSessionLost} />
        ) : (
          <DetailEmpty>리소스를 선택하면 내용을 읽을 수 있습니다.</DetailEmpty>
        )
      }
    />
  );
}

function ResourceTester({
  uri,
  resource,
  sessionId,
  onSessionLost,
}: {
  uri: string;
  resource: ResourceDefinition;
  sessionId: string;
  onSessionLost: (message: string) => void;
}) {
  const [result, setResult] = useState<ResourceReadResult | null>(null);
  const call = useInspectorCall();

  function read() {
    setResult(null);
    void call.run((signal) => readInspectorResource(sessionId, uri, signal), setResult, onSessionLost);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <ResourceHeading title={resource.name} description={resource.description} mimeType={resource.mimeType} />
      <p className="font-mono text-xs break-all text-muted-foreground">{uri}</p>
      <div>
        <Button type="button" disabled={call.pending} onClick={read}>
          리소스 읽기
        </Button>
      </div>
      <ResultView
        result={result ? <ResourceOutput result={result} /> : null}
        error={call.error}
        pending={call.pending}
        empty="읽은 내용이 여기에 표시됩니다."
      />
    </div>
  );
}

function TemplateTester({
  template,
  sessionId,
  onSessionLost,
}: {
  template: ResourceTemplateDefinition;
  sessionId: string;
  onSessionLost: (message: string) => void;
}) {
  const fields: InspectorField[] = templateParams(template.uriTemplate).map((name) => ({
    name,
    label: name,
    required: true,
    kind: "string",
  }));
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ResourceReadResult | null>(null);
  const call = useInspectorCall();
  const resolved = fillTemplate(template.uriTemplate, values);

  function read() {
    const collected = collectPayload(fields, values);
    if (!collected.ok) {
      setErrors(collected.errors);
      setResult(null);
      return;
    }
    setErrors({});
    setResult(null);
    const uri = fillTemplate(template.uriTemplate, values);
    void call.run((signal) => readInspectorResource(sessionId, uri, signal), setResult, onSessionLost);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <ResourceHeading title={template.name} description={template.description} mimeType={template.mimeType} />
      <p className="font-mono text-xs break-all text-muted-foreground">{template.uriTemplate}</p>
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
      <p className="text-xs text-muted-foreground">
        요청 URI <span className="font-mono break-all text-foreground">{resolved || template.uriTemplate}</span>
      </p>
      <div>
        <Button type="button" disabled={call.pending} onClick={read}>
          리소스 읽기
        </Button>
      </div>
      <ResultView
        result={result ? <ResourceOutput result={result} /> : null}
        error={call.error}
        pending={call.pending}
        empty="읽은 내용이 여기에 표시됩니다."
      />
    </div>
  );
}

function ResourceHeading({
  title,
  description,
  mimeType,
}: {
  title: string;
  description?: string;
  mimeType?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {mimeType ? <Badge variant="outline">{mimeType}</Badge> : null}
      </div>
      {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
    </div>
  );
}
