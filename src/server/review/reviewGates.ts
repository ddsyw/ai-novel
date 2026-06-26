import type { ReviewIssue, ReviewReport } from '../../shared/schemas';

interface ReviewInput {
  chapterNumber: number;
  draft: string;
  tabooItems: string[];
  memoryConflicts: string[];
}

export function reviewChapterDraft(input: ReviewInput): ReviewReport {
  const issues: ReviewIssue[] = [];
  const normalized = input.draft.trim();

  if (normalized.length < 2400) {
    issues.push({
      severity: 'blocking',
      code: 'chapter.too_short',
      message: '章节正文低于 2400 个中文字符。',
      suggestion: '按章节小纲补足冲突、转折和章末钩子。'
    });
  }

  if (/cannot|无法|不能写|拒绝/i.test(normalized)) {
    issues.push({
      severity: 'blocking',
      code: 'model.refusal',
      message: '模型输出包含拒答或无法写作内容。',
      suggestion: '重新生成章节正文，并保留题材和安全约束。'
    });
  }

  for (const taboo of input.tabooItems) {
    if (taboo && normalized.includes(taboo)) {
      issues.push({
        severity: 'blocking',
        code: 'risk.taboo_item',
        message: `章节包含禁写项：${taboo}`,
        suggestion: '删除禁写内容并改写相关桥段。'
      });
    }
  }

  for (const conflict of input.memoryConflicts) {
    issues.push({
      severity: 'blocking',
      code: 'memory.conflict',
      message: conflict,
      suggestion: '按 Memory Ledger 中已采纳事实改写。'
    });
  }

  if (!/(突然|就在这时|没想到|反手|震惊|机会|危机|突破|系统)/.test(normalized)) {
    issues.push({
      severity: 'warning',
      code: 'pace.weak_hook',
      message: '章节缺少明显冲突升级或爽点钩子。',
      suggestion: '增加主角目标、外部压力、反转或章末悬念。'
    });
  }

  if (!/(视觉|听觉|气味|疼痛|汗|风|光|血)/.test(normalized)) {
    issues.push({
      severity: 'info',
      code: 'style.low_sensory_detail',
      message: '章节可补充更多感官细节以增强画面感。',
      suggestion: '在关键冲突处加入动作、环境或身体反应描写。'
    });
  }

  return {
    chapterNumber: input.chapterNumber,
    issues,
    accepted: issues.every((issue) => issue.severity !== 'blocking')
  };
}
