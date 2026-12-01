import { describeBlock, describeResourceItem } from "@/lib/inspector-result";
import { imageDataUrl } from "@/lib/inspector-image";
import type { InspectorContent, ResourceReadResult, ToolCallResult } from "@/lib/inspector-types";
import { cn } from "@/lib/utils";

export function ToolOutput({ result }: { result: ToolCallResult }) {
  const hasContent = result.content.length > 0;
  return (
    <div className="flex flex-col gap-3">
      {hasContent ? <ContentBlocks blocks={result.content} tone={result.isError ? "error" : "default"} /> : null}
      {!hasContent && result.isError ? (
        <p className="text-sm text-destructive" role="alert">
          도구가 오류를 반환했습니다.
        </p>
      ) : null}
      {result.structuredContent !== undefined ? (
        <pre className="overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-all">
          {JSON.stringify(result.structuredContent, null, 2)}
        </pre>
      ) : null}
      {!hasContent && !result.isError && result.structuredContent === undefined ? (
        <p className="text-sm text-muted-foreground">결과가 비어 있습니다.</p>
      ) : null}
    </div>
  );
}

export function ResourceOutput({ result }: { result: ResourceReadResult }) {
  if (result.contents.length === 0) return <p className="text-sm text-muted-foreground">내용이 없습니다.</p>;
  return (
    <div className="flex flex-col gap-3">
      {result.contents.map((item, index) => {
        const src = imageDataUrl(item.mimeType, item.blob);
        const text = describeResourceItem(item);
        return (
          <div key={`${item.uri}-${index}`} className="flex flex-col gap-2">
            {src ? <ResultImage src={src} alt={item.uri} caption={[item.mimeType, item.uri].filter(Boolean).join(" · ")} /> : null}
            {text ? <ResultText tone="default">{text}</ResultText> : null}
          </div>
        );
      })}
    </div>
  );
}

export function ContentBlocks({
  blocks,
  tone = "default",
}: {
  blocks: InspectorContent[];
  tone?: "default" | "error";
}) {
  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, index) => (
        <ContentBlockView key={`${block.type}-${index}`} block={block} tone={tone} />
      ))}
    </div>
  );
}

function ContentBlockView({ block, tone }: { block: InspectorContent; tone: "default" | "error" }) {
  const src = imageDataUrl(block.mimeType, block.data);
  const text = describeBlock(block);
  const caption = [block.mimeType, block.name, block.uri].filter(Boolean).join(" · ");
  return (
    <div className="flex flex-col gap-2">
      {src ? <ResultImage src={src} alt={block.name ?? block.uri ?? "반환된 이미지"} caption={caption} /> : null}
      {text ? <ResultText tone={tone}>{text}</ResultText> : null}
    </div>
  );
}

function ResultImage({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure className="flex flex-col gap-2">
      {/* MCP data URLs have unknown dimensions, so next/image cannot own them. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="max-h-96 w-auto max-w-full rounded-lg border bg-muted object-contain" />
      {caption ? <figcaption className="text-xs break-all text-muted-foreground">{caption}</figcaption> : null}
    </figure>
  );
}

function ResultText({ children, tone }: { children: string; tone: "default" | "error" }) {
  return (
    <pre
      className={cn(
        "overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-all",
        tone === "error" && "text-destructive",
      )}
      role={tone === "error" ? "alert" : undefined}
    >
      {children}
    </pre>
  );
}
