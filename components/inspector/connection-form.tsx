"use client";

import { FieldError, FieldLabel, KeyValueEditor, StringListEditor } from "@/components/inspector/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { transportLabel } from "@/lib/inspector-config";
import type { McpServerConfig, McpTransport } from "@/lib/inspector-types";

const transportItems: { value: McpTransport; label: string }[] = [
  { value: "stdio", label: "STDIO" },
  { value: "streamable-http", label: "Streamable HTTP" },
];

type ConnectionFormProps = {
  server: McpServerConfig;
  errors: Record<string, string>;
  pending?: boolean;
  connectError?: string | null;
  onChange: (patch: Partial<McpServerConfig>) => void;
  onConnect: () => void;
  onDelete: () => void;
};

export function ConnectionForm({
  server,
  errors,
  pending = false,
  connectError,
  onChange,
  onConnect,
  onDelete,
}: ConnectionFormProps) {
  const stdio = server.transport === "stdio";

  return (
    <form
      className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6"
      noValidate
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        onConnect();
      }}
    >
      <fieldset disabled={pending} className="flex flex-col gap-5 border-0 p-0 disabled:opacity-70">
      <div>
        <h2 className="text-base font-semibold">연결 설정</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          전송 방식을 고르고 서버 정보를 입력한 뒤 연결합니다.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor="mcp-server-name" required>
          이름
        </FieldLabel>
        <Input
          id="mcp-server-name"
          value={server.name}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "mcp-server-name-error" : undefined}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        <FieldError id="mcp-server-name-error" message={errors.name} />
      </div>

      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor="mcp-transport">전송 방식</FieldLabel>
        <Select
          items={transportItems}
          value={server.transport}
          onValueChange={(value) => {
            if (value === "stdio" || value === "streamable-http") onChange({ transport: value });
          }}
        >
          <SelectTrigger id="mcp-transport" className="w-full">
            <SelectValue>{(value) => transportLabel(value ?? server.transport)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {transportItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {stdio ? "이 컴퓨터에서 명령을 실행해 서버와 통신합니다." : "HTTP로 MCP 엔드포인트에 연결합니다."}
        </p>
      </div>

      {stdio ? (
        <>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="mcp-command" required>
              명령
            </FieldLabel>
            <Input
              id="mcp-command"
              value={server.command}
              placeholder="npx"
              spellCheck={false}
              aria-invalid={Boolean(errors.command)}
              aria-describedby={errors.command ? "mcp-command-error" : undefined}
              onChange={(event) => onChange({ command: event.target.value })}
            />
            <FieldError id="mcp-command-error" message={errors.command} />
          </div>
          <StringListEditor
            label="인수"
            description="한 칸에 인수 하나를 넣습니다. 공백이 있는 경로도 나눌 필요가 없습니다."
            values={server.args}
            itemLabel="인수"
            addLabel="인수 추가"
            onChange={(args) => onChange({ args })}
          />
          <KeyValueEditor
            label="환경 변수"
            description="이 브라우저의 익명 계정으로 Supabase에 저장됩니다."
            pairs={server.env}
            keyLabel="이름"
            valueLabel="값"
            addLabel="변수 추가"
            onChange={(env) => onChange({ env })}
          />
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="mcp-url" required>
              URL
            </FieldLabel>
            <Input
              id="mcp-url"
              type="url"
              value={server.url}
              placeholder="http://localhost:3001/mcp"
              spellCheck={false}
              aria-invalid={Boolean(errors.url)}
              aria-describedby={errors.url ? "mcp-url-error" : undefined}
              onChange={(event) => onChange({ url: event.target.value })}
            />
            <FieldError id="mcp-url-error" message={errors.url} />
          </div>
          <KeyValueEditor
            label="요청 헤더"
            description="인증 헤더를 넣을 수 있습니다. 이 브라우저의 익명 계정으로 Supabase에 저장됩니다."
            pairs={server.headers}
            keyLabel="헤더"
            valueLabel="값"
            addLabel="헤더 추가"
            onChange={(headers) => onChange({ headers })}
          />
        </>
      )}

      {connectError ? <FieldError message={connectError} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="destructive" onClick={onDelete}>
          서버 삭제
        </Button>
        <Button type="submit">{pending ? "연결 중..." : "연결"}</Button>
      </div>
      </fieldset>
    </form>
  );
}
