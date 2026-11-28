import type { ReactNode } from 'react';

/**
 * Parses bold, italic, and inline code tokens safely into React nodes without HTML injection.
 */
export function formatInlineCopilotMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-ink-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={i} className="font-semibold text-ink-100">
          {part.slice(1, -1)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <span
          key={i}
          className="font-mono text-[11px] px-1 py-0.5 rounded bg-ink-850 text-accent border border-ink-100/[0.08]"
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    return part;
  });
}

/**
 * Formats markdown headings, bullets, and paragraphs for Copilot chat bubbles.
 */
export function renderCopilotMessage(text: string): ReactNode {
  if (!text) return null;
  const lines = text.split('\n');

  return (
    <div className="space-y-2 font-sans text-xs leading-relaxed text-ink-200">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        if (trimmed.startsWith('###') || /^(?:\d+\.\s*)?\*\*[^*]+(?::\*\*|\*\*)/.test(trimmed)) {
          const cleanHeading = trimmed.replace(/^###\s*/, '').replace(/^\d+\.\s*/, '');
          return (
            <div
              key={idx}
              className="font-semibold text-ink-100 text-xs tracking-tight text-accent pt-1.5 border-t border-ink-100/[0.06] first:border-0 first:pt-0"
            >
              {formatInlineCopilotMarkdown(cleanHeading)}
            </div>
          );
        }

        if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('* ')) {
          const content = trimmed.replace(/^[•\-*]\s*/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-accent mt-1.5 flex-shrink-0" />
              <div className="flex-1">{formatInlineCopilotMarkdown(content)}</div>
            </div>
          );
        }

        return <div key={idx}>{formatInlineCopilotMarkdown(trimmed)}</div>;
      })}
    </div>
  );
}
