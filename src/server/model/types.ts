import type { Budget } from '../../shared/schemas';

export interface ModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ModelParams {
  temperature: number;
  maxTokens: number;
}

export interface GenerateRequest {
  provider: string;
  model: string;
  projectId: string;
  taskId: string | null;
  promptTemplateVersion: string;
  inputArtifactVersions: string[];
  messages: ModelMessage[];
  params: ModelParams;
}

export interface ModelUsage {
  tokensIn: number;
  tokensOut: number;
  estimatedCostCents: number;
  durationMs: number;
}

export interface GenerateResult {
  text: string;
  usage: ModelUsage;
  rawSummary: string;
}

export interface ModelAdapter {
  generate(request: GenerateRequest): Promise<GenerateResult>;
}

export interface PriceTable {
  inCentsPer1k: number;
  outCentsPer1k: number;
}

export interface ModelGatewayConfig {
  adapters: Record<string, ModelAdapter>;
  budget: Budget;
  logger?: ModelCallLogger;
  prices?: Record<string, PriceTable>;
}

export interface ModelCallLogEntry {
  request: GenerateRequest;
  usage: ModelUsage;
  errorType: string | null;
}

export interface ModelCallLogger {
  record(entry: ModelCallLogEntry): void;
}
