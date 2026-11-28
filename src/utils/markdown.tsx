import type { ReactNode } from 'react';

/**
 * Parses bold (`**text**` or `*text*`) and inline code tokens safely into React nodes without HTML injection.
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
        <span key={i} className="text-caption px-1.5 py-0.5 rounded bg-ink-850 text-accent-ink">
          {part.slice(1, -1)}
        </span>
      );
    }
    return part;
  });
}

function renderFormattedLines(text: string, variant: 'copilot' | 'whatsapp'): ReactNode {
  if (!text) return null;
  const lines = text.split('\n');
  const isWhatsApp = variant === 'whatsapp';

  return (
    <div className="space-y-2 text-body text-ink-200">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        if (isWhatsApp) {
          const isHeader =
            trimmed.startsWith('*') && trimmed.endsWith('*') && !trimmed.slice(1, -1).includes('*');
          if (isHeader) {
            return (
              <div
                key={idx}
                className="font-semibold text-accent-ink text-body pt-1 pb-1 border-b border-ink-700 first:pt-0"
              >
                {trimmed.slice(1, -1)}
              </div>
            );
          }

          if (trimmed.startsWith('—') || trimmed.startsWith('--')) {
            return (
              <div key={idx} className="text-caption text-ink-400 pt-2 border-t border-ink-700">
                {formatInlineCopilotMarkdown(trimmed)}
              </div>
            );
          }
        } else if (
          trimmed.startsWith('###') ||
          /^(?:\d+\.\s*)?\*\*[^*]+(?::\*\*|\*\*)/.test(trimmed)
        ) {
          const cleanHeading = trimmed.replace(/^###\s*/, '').replace(/^\d+\.\s*/, '');
          return (
            <div
              key={idx}
              className="font-semibold text-ink-100 text-body pt-1.5 border-t border-ink-700 first:border-0 first:pt-0"
            >
              {formatInlineCopilotMarkdown(cleanHeading)}
            </div>
          );
        }

        const bulletPattern = isWhatsApp ? /^[•-]\s*/ : /^[•\-*]\s*/;
        const isBullet = isWhatsApp
          ? trimmed.startsWith('•') || trimmed.startsWith('-')
          : trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('* ');

        if (isBullet) {
          const content = trimmed.replace(bulletPattern, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1 text-caption text-ink-200">
              <span className="w-1.5 h-1.5 rounded-full bg-ink-400 mt-1.5 flex-shrink-0" />
              <div className="flex-1">{formatInlineCopilotMarkdown(content)}</div>
            </div>
          );
        }

        return (
          <div key={idx} className="text-caption text-ink-200">
            {formatInlineCopilotMarkdown(trimmed)}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Formats markdown headings, bullets, and paragraphs for Copilot chat bubbles.
 */
export function renderCopilotMessage(text: string): ReactNode {
  return renderFormattedLines(text, 'copilot');
}

/**
 * Formats WhatsApp `*bold*`, bullet, and sign-off markdown safely into React preview nodes.
 */
export function renderWhatsAppPreview(text: string): ReactNode {
  return renderFormattedLines(text, 'whatsapp');
}
