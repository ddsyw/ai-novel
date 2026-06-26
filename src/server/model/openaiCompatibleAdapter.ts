import type { GenerateRequest, GenerateResult, ModelAdapter } from './types';

interface AdapterConfig {
  baseUrl: string;
  apiKey: string;
}

export function createOpenAICompatibleAdapter(config: AdapterConfig): ModelAdapter {
  return {
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const started = Date.now();
      const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${config.apiKey}`
        },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages,
          temperature: request.params.temperature,
          max_tokens: request.params.maxTokens
        })
      });

      if (!response.ok) {
        throw new Error(`Model provider error ${response.status}: ${await response.text()}`);
      }

      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = json.choices?.[0]?.message?.content ?? '';
      return {
        text,
        usage: {
          tokensIn: json.usage?.prompt_tokens ?? 0,
          tokensOut: json.usage?.completion_tokens ?? 0,
          estimatedCostCents: 0,
          durationMs: Date.now() - started
        },
        rawSummary: `choices=${json.choices?.length ?? 0}`
      };
    }
  };
}
