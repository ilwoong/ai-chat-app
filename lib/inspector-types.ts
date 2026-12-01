export type McpTransport = "stdio" | "streamable-http";

export type KeyValuePair = {
  id: string;
  key: string;
  value: string;
};

export type McpServerConfig = {
  id: string;
  name: string;
  transport: McpTransport;
  command: string;
  args: string[];
  env: KeyValuePair[];
  url: string;
  headers: KeyValuePair[];
};

export type JsonSchemaProperty = {
  type?: string;
  description?: string;
  enum?: string[];
};

export type ToolDefinition = {
  name: string;
  description?: string;
  inputSchema?: {
    type?: string;
    properties?: Record<string, JsonSchemaProperty>;
    required?: string[];
  };
};

export type ResourceDefinition = {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
};

export type ResourceTemplateDefinition = {
  uriTemplate: string;
  name: string;
  description?: string;
  mimeType?: string;
};

export type PromptArgument = {
  name: string;
  description?: string;
  required?: boolean;
};

export type PromptDefinition = {
  name: string;
  description?: string;
  arguments?: PromptArgument[];
};

export type CapabilityCatalog = {
  tools: ToolDefinition[];
  resources: ResourceDefinition[];
  resourceTemplates: ResourceTemplateDefinition[];
  prompts: PromptDefinition[];
};

export type InspectorContent = {
  type: string;
  text?: string;
  mimeType?: string;
  uri?: string;
  name?: string;
  data?: string;
  truncated?: boolean;
};

export type ToolCallResult = {
  isError: boolean;
  content: InspectorContent[];
  structuredContent?: unknown;
};

export type ResourceContent = {
  uri: string;
  mimeType?: string;
  text?: string;
  blob?: string;
  blobNote?: string;
};

export type ResourceReadResult = {
  contents: ResourceContent[];
};

export type PromptMessageResult = {
  role: "user" | "assistant";
  content: InspectorContent[];
};

export type PromptGetResult = {
  description?: string;
  messages: PromptMessageResult[];
};

export type SessionSnapshot = {
  sessionId: string;
  serverVersion?: string;
  instructions?: string;
  catalog: CapabilityCatalog;
};

export type InspectorFieldKind = "string" | "text" | "number" | "boolean" | "enum" | "json";

export type InspectorField = {
  name: string;
  label: string;
  description?: string;
  required: boolean;
  kind: InspectorFieldKind;
  options?: string[];
};
