import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/ui/App';

describe('App', () => {
  it('renders the project creation workbench', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'AI Novel Workbench' })).toBeTruthy();
    expect(screen.getByLabelText('作品标题')).toBeTruthy();
    expect(screen.getByRole('button', { name: '创建项目' })).toBeTruthy();
  });
});
