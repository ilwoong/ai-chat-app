export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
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
