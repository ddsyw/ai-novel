import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/App';

describe('App', () => {
  afterEach(() => cleanup());

  it('renders the project creation workbench', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'AI Novel Workbench' })).toBeTruthy();
    expect(screen.getByLabelText('作品标题')).toBeTruthy();
    expect(screen.getByRole('button', { name: '创建项目' })).toBeTruthy();
  });

  it('renders controls for editing, reviewing, and task recovery', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '保存编辑' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '接受并继续' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '重试任务' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '取消任务' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '重跑审校' })).toBeTruthy();
  });
});
