import type { InspectorContent, ResourceReadResult, ToolCallResult } from "@/lib/inspector-types";

export function describeTool(result: ToolCallResult) {
  const parts = [describeContent(result.content)];
  if (result.structuredContent !== undefined) parts.push(JSON.stringify(result.structuredContent, null, 2));
  const body = parts.filter(Boolean).join("\n\n");
  if (result.isError) return { error: body || "도구가 오류를 반환했습니다.", result: null as string | null };
  return { error: null as string | null, result: body || "결과가 비어 있습니다." };
}

export function describeResource(result: ResourceReadResult) {
  if (result.contents.length === 0) return "내용이 없습니다.";
  return result.contents
    .map((item) => {
      const lines = [`MIME: ${item.mimeType ?? "알 수 없음"}`, `URI: ${item.uri}`];
      if (item.text !== undefined) lines.push("", item.text);
      if (item.blobNote) lines.push("", item.blobNote);
      if (item.blob) lines.push(item.blob);
      return lines.join("\n");
    })
    .join("\n\n");
}

export function describeContent(blocks: InspectorContent[]) {
  return blocks.map(describeBlock).filter(Boolean).join("\n\n");
}

function describeBlock(block: InspectorContent) {
  const lines: string[] = [];
  if (block.text) lines.push(block.text);
  if (block.name) lines.push(block.name);
  if (block.uri) lines.push(`URI: ${block.uri}`);
  if (block.mimeType && block.type !== "text") lines.push(`MIME: ${block.mimeType}`);
  if (block.data) lines.push(block.data);
  if (lines.length === 0) lines.push(block.type);
  return lines.join("\n");
}
