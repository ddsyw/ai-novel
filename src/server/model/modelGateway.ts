import type { GenerateRequest, GenerateResult, ModelGatewayConfig, PriceTable } from './types';

const RETRYABLE_ERROR_PATTERNS = [
  /rate.?limit/i,
  /429/,
  /timeout|timed[- ]?out/i,
  /503|service unavailable|temporarily unavailable/i,
  /econnreset|socket hang up|fetch failed/i
];

function isRetryable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return RETRYABLE_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

function estimateStringTokens(text: string): number {
  let cjk = 0;
  let other = 0;
  for (const char of text) {
    if (/[一-鿿　-〿＀-￯]/.test(char)) cjk += 1;
    else other += 1;
  }
  return Math.ceil(cjk * 1.5 + other / 4);
}

function estimateRequestTokens(request: GenerateRequest): number {
  const inputText = request.messages.map((message) => message.content).join('\n');
  return estimateStringTokens(inputText) + request.params.maxTokens;
}

function estimateCostCents(
  provider: string,
  model: string,
  usage: { tokensIn: number; tokensOut: number },
  prices: Record<string, PriceTable>
): number {
  const price = prices[`${provider}/${model}`] ?? prices[provider] ?? { inCentsPer1k: 0, outCentsPer1k: 0 };
  return Math.ceil((usage.tokensIn / 1000) * price.inCentsPer1k + (usage.tokensOut / 1000) * price.outCentsPer1k);
}

export function createModelGateway(config: ModelGatewayConfig) {
  let usedTokens = 0;
  let usedCostCents = 0;
  const prices = config.prices ?? {};
  const zeroUsage = { tokensIn: 0, tokensOut: 0, estimatedCostCents: 0, durationMs: 0 };

  async function generate(request: GenerateRequest): Promise<GenerateResult> {
    const projectedTokens = usedTokens + estimateRequestTokens(request);
    if (projectedTokens > config.budget.maxTokensPerRun) {
      throw new Error(`Model call blocked by token budget: ${projectedTokens}/${config.budget.maxTokensPerRun}`);
    }
    if (usedCostCents >= config.budget.maxCostCentsPerRun) {
      throw new Error(`Model call blocked by cost budget: ${usedCostCents}/${config.budget.maxCostCentsPerRun}`);
    }

    const adapter = config.adapters[request.provider];
    if (!adapter) throw new Error(`Unknown model provider: ${request.provider}`);

    let attempt = 0;
    let lastError: unknown;
    while (attempt <= config.budget.maxRetriesPerStep) {
      try {
        const started = Date.now();
        const result = await adapter.generate(request);
        const reportedCost = result.usage.estimatedCostCents;
        const usage = {
          tokensIn: result.usage.tokensIn,
          tokensOut: result.usage.tokensOut,
          estimatedCostCents: reportedCost > 0 ? reportedCost : estimateCostCents(request.provider, request.model, result.usage, prices),
          durationMs: result.usage.durationMs || Date.now() - started
        };
        usedTokens += usage.tokensIn + usage.tokensOut;
        usedCostCents += usage.estimatedCostCents;
        config.logger?.record({ request, usage, errorType: null });
        return { ...result, usage };
      } catch (error) {
        lastError = error;
        if (attempt < config.budget.maxRetriesPerStep && isRetryable(error)) {
          attempt += 1;
          config.logger?.record({ request, usage: zeroUsage, errorType: `retry_attempt_${attempt}` });
          await new Promise((resolve) => setTimeout(resolve, Math.min(25, 5 * 2 ** attempt)));
          continue;
        }
        config.logger?.record({
          request,
          usage: zeroUsage,
          errorType: error instanceof Error ? error.message : 'unknown_error'
        });
        throw error;
      }
    }
    throw lastError;
  }

  return {
    generate,
    getBudgetUsage: () => ({ usedTokens, usedCostCents })
  };
}
