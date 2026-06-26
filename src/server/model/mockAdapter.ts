import type { GenerateRequest, GenerateResult, ModelAdapter } from './types';

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function createMockAdapter(): ModelAdapter {
  return {
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const joined = request.messages.map((message) => message.content).join('\n');
      const text = request.promptTemplateVersion.startsWith('chapter-writer')
        ? `# 第 ${request.promptTemplateVersion.slice(-1)} 章\n\n林川在青云宗还是杂役弟子。地点：青云宗。${joined}\n\n突然，残卷系统提示响起，林川抓住机会反手破局。`.repeat(90)
        : `[${request.model}] mock response for ${request.promptTemplateVersion}\n${joined.slice(0, 160)}`;
      return {
        text,
        usage: {
          tokensIn: estimateTokens(joined),
          tokensOut: estimateTokens(text),
          estimatedCostCents: 0,
          durationMs: 1
        },
        rawSummary: 'mock adapter deterministic response'
      };
    }
  };
}
