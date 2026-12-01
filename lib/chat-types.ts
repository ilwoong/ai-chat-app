export type ChatRole = "user" | "assistant";

export type ChatToolState = "running" | "completed" | "failed";

export type ChatToolImage = {
  mimeType: string;
  data: string;
};

export type ChatToolCall = {
  id: string;
  serverName: string;
  name: string;
  arguments: Record<string, unknown>;
  state: ChatToolState;
  output?: string;
  images?: ChatToolImage[];
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  toolCalls?: ChatToolCall[];
};

export type ChatRequestMessage = {
  role: ChatRole;
  content: string;
};

export type ChatRoom = {
  id: string;
  title: string;
  customTitle: boolean;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export type ChatStore = {
  activeId: string;
  rooms: ChatRoom[];
};
