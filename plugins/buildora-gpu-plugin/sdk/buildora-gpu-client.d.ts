export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface BuildoraGpuClientOptions {
  baseUrl?: string;
  apiKey: string;
  model?: string;
}

export interface BuildoraGpuClient {
  listModels(): Promise<{ object: string; data: Array<{ id: string }> }>;
  chat(opts: {
    messages: ChatMessage[];
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<string>;
  generateWebsite(prompt: string, model?: string): Promise<string>;
}

export declare function createBuildoraGpuClient(
  opts: BuildoraGpuClientOptions
): BuildoraGpuClient;
