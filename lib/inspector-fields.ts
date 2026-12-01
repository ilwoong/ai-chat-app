import type {
  InspectorField,
  JsonSchemaProperty,
  PromptDefinition,
  ToolDefinition,
} from "@/lib/inspector-types";

type PayloadResult =
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; errors: Record<string, string> };

export function fieldsFromTool(tool: ToolDefinition): InspectorField[] {
  const properties = tool.inputSchema?.properties;
  if (!properties) return [];
  const required = new Set(tool.inputSchema?.required ?? []);
  return Object.entries(properties).map(([name, property]) => ({
    name,
    label: name,
    description: property.description,
    required: required.has(name),
    ...kindOf(property),
  }));
}

export function fieldsFromPrompt(prompt: PromptDefinition): InspectorField[] {
  return (prompt.arguments ?? []).map((argument) => ({
    name: argument.name,
    label: argument.name,
    description: argument.description,
    required: argument.required === true,
    kind: "text" as const,
  }));
}

export function collectPayload(fields: InspectorField[], values: Record<string, string>): PayloadResult {
  const payload: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const field of fields) {
    if (field.kind === "boolean") {
      payload[field.name] = values[field.name] === "true";
      continue;
    }

    const raw = values[field.name]?.trim() ?? "";
    if (!raw) {
      if (field.required) errors[field.name] = "값을 입력하세요.";
      continue;
    }

    if (field.kind === "number") {
      const numeric = Number(raw);
      if (!Number.isFinite(numeric)) errors[field.name] = "숫자를 입력하세요.";
      else payload[field.name] = numeric;
      continue;
    }

    if (field.kind === "json") {
      try {
        payload[field.name] = JSON.parse(raw) as unknown;
      } catch {
        errors[field.name] = "올바른 JSON을 입력하세요.";
      }
      continue;
    }

    if (field.kind === "enum" && field.options && !field.options.includes(raw)) {
      errors[field.name] = "목록에서 선택하세요.";
      continue;
    }

    payload[field.name] = raw;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, payload };
}

export function templateParams(uriTemplate: string) {
  const names: string[] = [];
  for (const match of uriTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1]?.trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

export function fillTemplate(uriTemplate: string, values: Record<string, string>) {
  return uriTemplate.replace(/\{([^}]+)\}/g, (_, name: string) => values[name.trim()] ?? "");
}

function kindOf(property: JsonSchemaProperty): Pick<InspectorField, "kind" | "options"> {
  if (property.enum && property.enum.length > 0) return { kind: "enum", options: property.enum };
  if (property.type === "number" || property.type === "integer") return { kind: "number" };
  if (property.type === "boolean") return { kind: "boolean" };
  if (property.type === "object" || property.type === "array") return { kind: "json" };
  return { kind: "string" };
}
