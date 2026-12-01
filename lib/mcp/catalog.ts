import type { Client } from "@modelcontextprotocol/client";

import type {
  CapabilityCatalog,
  JsonSchemaProperty,
  PromptDefinition,
  ResourceDefinition,
  ResourceTemplateDefinition,
  ToolDefinition,
} from "@/lib/inspector-types";

export async function readCatalog(client: Client, signal: AbortSignal): Promise<CapabilityCatalog> {
  const options = { signal };
  const tools = await client.listTools(undefined, options);
  const resources = await client.listResources(undefined, options);
  const templates = await client.listResourceTemplates(undefined, options);
  const prompts = await client.listPrompts(undefined, options);
  return {
    tools: tools.tools.map(toolDefinition),
    resources: resources.resources.map(toResource),
    resourceTemplates: templates.resourceTemplates.map(toTemplate),
    prompts: prompts.prompts.map(toPrompt),
  };
}

export function toolDefinition(tool: { name: string; description?: string; inputSchema: unknown }): ToolDefinition {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: toInputSchema(tool.inputSchema),
  };
}

function toResource(resource: {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}): ResourceDefinition {
  return {
    uri: resource.uri,
    name: resource.name,
    description: resource.description,
    mimeType: resource.mimeType,
  };
}

function toTemplate(template: {
  uriTemplate: string;
  name: string;
  description?: string;
  mimeType?: string;
}): ResourceTemplateDefinition {
  return {
    uriTemplate: template.uriTemplate,
    name: template.name,
    description: template.description,
    mimeType: template.mimeType,
  };
}

function toPrompt(prompt: {
  name: string;
  description?: string;
  arguments?: { name: string; description?: string; required?: boolean }[];
}): PromptDefinition {
  return {
    name: prompt.name,
    description: prompt.description,
    arguments: prompt.arguments?.map((argument) => ({
      name: argument.name,
      description: argument.description,
      required: argument.required,
    })),
  };
}

function toInputSchema(schema: unknown): ToolDefinition["inputSchema"] {
  if (!isRecord(schema)) return { type: "object", properties: {} };
  const properties: Record<string, JsonSchemaProperty> = {};
  if (isRecord(schema.properties)) {
    for (const [name, property] of Object.entries(schema.properties)) {
      properties[name] = toSchemaProperty(property);
    }
  }
  return {
    type: typeof schema.type === "string" ? schema.type : "object",
    properties,
    required: Array.isArray(schema.required)
      ? schema.required.filter((item): item is string => typeof item === "string")
      : undefined,
  };
}

function toSchemaProperty(value: unknown): JsonSchemaProperty {
  if (!isRecord(value)) return {};
  const property: JsonSchemaProperty = {};
  if (typeof value.type === "string") property.type = value.type;
  if (typeof value.description === "string") property.description = value.description;
  if (Array.isArray(value.enum) && value.enum.every((item) => typeof item === "string")) {
    property.enum = value.enum;
  }
  return property;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
