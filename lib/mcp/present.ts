import type { CallToolResult, ContentBlock, GetPromptResult, ReadResourceResult } from "@modelcontextprotocol/client";

import { imageMime, prepareImage } from "@/lib/inspector-image";
import type {
  InspectorContent,
  PromptGetResult,
  ResourceContent,
  ResourceReadResult,
  ToolCallResult,
} from "@/lib/inspector-types";

const TEXT_LIMIT = 100_000;
const DATA_LIMIT = 8_000;

export function presentToolResult(result: CallToolResult): ToolCallResult {
  return {
    isError: result.isError === true,
    content: result.content.map(presentBlock),
    ...(result.structuredContent !== undefined ? { structuredContent: result.structuredContent } : {}),
  };
}

export function presentResourceResult(result: ReadResourceResult): ResourceReadResult {
  return {
    contents: result.contents.map(presentResource),
  };
}

export function presentPromptResult(result: GetPromptResult): PromptGetResult {
  return {
    description: result.description,
    messages: result.messages.map((message) => ({
      role: message.role,
      content: [presentBlock(message.content)],
    })),
  };
}

function presentResource(resource: ReadResourceResult["contents"][number]): ResourceContent {
  if ("text" in resource) {
    return { uri: resource.uri, mimeType: resource.mimeType, text: clipText(resource.text) };
  }
  const image = presentImage(resource.mimeType, resource.blob);
  if (image.data) return { uri: resource.uri, mimeType: image.mimeType, blob: image.data };
  if (imageMime(resource.mimeType)) return { uri: resource.uri, mimeType: resource.mimeType, blobNote: image.text };
  const clipped = clipData(resource.blob);
  return {
    uri: resource.uri,
    mimeType: resource.mimeType,
    blobNote: `바이너리 데이터입니다. base64 ${resource.blob.length}자${
      clipped.truncated ? ` 중 ${DATA_LIMIT}자만 표시합니다.` : "입니다."
    }`,
    blob: clipped.data,
  };
}

function presentBlock(block: ContentBlock): InspectorContent {
  switch (block.type) {
    case "text":
      return { type: "text", text: clipText(block.text) };
    case "image":
      return presentImage(block.mimeType, block.data);
    case "audio":
      return presentMedia("audio", "오디오", block.mimeType, block.data);
    case "resource_link":
      return {
        type: "resource_link",
        name: block.name,
        uri: block.uri,
        mimeType: block.mimeType,
        text: block.description,
      };
    case "resource":
      if ("text" in block.resource) {
        return {
          type: "resource",
          uri: block.resource.uri,
          mimeType: block.resource.mimeType,
          text: clipText(block.resource.text),
        };
      }
      if (imageMime(block.resource.mimeType)) {
        return presentImage(block.resource.mimeType, block.resource.blob, { uri: block.resource.uri });
      }
      return {
        type: "resource",
        uri: block.resource.uri,
        mimeType: block.resource.mimeType,
        text: `바이너리 데이터입니다. base64 ${block.resource.blob.length}자입니다.`,
        ...clipField(block.resource.blob),
      };
    default:
      return { type: "unknown", text: "표시할 수 없는 내용입니다." };
  }
}

function presentImage(
  mimeType: string | undefined,
  data: string,
  extra?: Pick<InspectorContent, "uri" | "name">,
): InspectorContent {
  const prepared = prepareImage(mimeType, data);
  if (prepared && prepared !== "too-large") {
    return { type: "image", mimeType: prepared.mime, data: prepared.data, ...extra };
  }
  const text =
    prepared === "too-large"
      ? `이미지가 너무 커서 표시하지 않습니다. base64 ${data.replace(/\s/g, "").length}자입니다.`
      : "이미지를 표시할 수 없습니다.";
  return { type: "image", mimeType, text, ...extra };
}

function presentMedia(type: string, label: string, mimeType: string, data: string): InspectorContent {
  const clipped = clipData(data);
  return {
    type,
    mimeType,
    text: `${label} (${mimeType}, base64 ${data.length}자)${clipped.truncated ? " 중 일부만 표시합니다." : ""}`,
    data: clipped.data,
    truncated: clipped.truncated || undefined,
  };
}

function clipField(data: string): Pick<InspectorContent, "data" | "truncated"> {
  const clipped = clipData(data);
  return { data: clipped.data, truncated: clipped.truncated || undefined };
}

function clipText(text: string) {
  if (text.length <= TEXT_LIMIT) return text;
  return `${text.slice(0, TEXT_LIMIT)}\n\n… ${text.length - TEXT_LIMIT}자를 생략했습니다.`;
}

function clipData(data: string) {
  if (data.length <= DATA_LIMIT) return { data, truncated: false };
  return { data: data.slice(0, DATA_LIMIT), truncated: true };
}
