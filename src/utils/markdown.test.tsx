import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatInlineCopilotMarkdown, renderCopilotMessage } from './markdown';

describe('markdown utilities', () => {
  it('renders inline bold, italic, and code spans safely', () => {
    render(<div>{formatInlineCopilotMarkdown('Wear **N95** when *PM2.5* exceeds `120`')}</div>);
    expect(screen.getByText('N95').tagName).toBe('STRONG');
    expect(screen.getByText('PM2.5').tagName).toBe('STRONG');
    expect(screen.getByText('120').tagName).toBe('SPAN');
  });

  it('returns null for empty message text and renders headings, bullets, and blank spacers', () => {
    expect(renderCopilotMessage('')).toBeNull();

    const sample = [
      '### Key Guidance',
      '',
      '• Seal windows early',
      '- Run HEPA on Auto',
      '* Keep inhalers ready',
      'Plain summary line.',
    ].join('\n');

    render(<div>{renderCopilotMessage(sample)}</div>);
    expect(screen.getByText('Key Guidance')).toBeTruthy();
    expect(screen.getByText('Seal windows early')).toBeTruthy();
    expect(screen.getByText('Run HEPA on Auto')).toBeTruthy();
    expect(screen.getByText('Keep inhalers ready')).toBeTruthy();
    expect(screen.getByText('Plain summary line.')).toBeTruthy();
  });
});
