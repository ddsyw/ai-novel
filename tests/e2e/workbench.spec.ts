import { expect, test } from '@playwright/test';

test('creates, generates, previews, and exports a project', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AI Novel Workbench' })).toBeVisible();
  await page.getByLabel('作品标题').fill('逆天改命从杂役开始');
  await page.getByRole('button', { name: '创建项目' }).click();
  await expect(page.getByText('项目已创建')).toBeVisible();
  await page.getByRole('button', { name: '生成前三章' }).click();
  await expect(page.getByText('生成完成')).toBeVisible();
  await expect(page.getByLabel('产物内容')).toContainText('第 3 章');
  await page.getByRole('button', { name: '导出 Markdown' }).click();
  await expect(page.getByText('导出完成')).toBeVisible();
});
