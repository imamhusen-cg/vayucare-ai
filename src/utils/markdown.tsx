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

function renderFormattedLines(text: string, variant: 'copilot' | 'whatsapp'): ReactNode {
  if (!text) return null;
  const lines = text.split('\n');
  const isWhatsApp = variant === 'whatsapp';

  return (
    <div
      className={
        isWhatsApp
          ? 'space-y-2 font-sans text-xs sm:text-[13px] leading-relaxed text-ink-200'
          : 'space-y-2 font-sans text-xs leading-relaxed text-ink-200'
      }
    >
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
                className="font-semibold text-accent text-xs sm:text-sm tracking-tight pt-1 pb-0.5 border-b border-ink-100/[0.06] first:pt-0"
              >
                {trimmed.slice(1, -1)}
              </div>
            );
          }

          if (trimmed.startsWith('—') || trimmed.startsWith('--')) {
            return (
              <div
                key={idx}
                className="text-[11px] text-ink-400 italic pt-2 border-t border-ink-100/[0.08]"
              >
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
              className="font-semibold text-ink-100 text-xs tracking-tight text-accent pt-1.5 border-t border-ink-100/[0.06] first:border-0 first:pt-0"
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
            <div
              key={idx}
              className={`flex items-start gap-2 ${isWhatsApp ? 'pl-0.5 text-ink-200' : 'pl-1'}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${isWhatsApp ? 'bg-emerald-400' : 'bg-accent'}`}
              />
              <div className="flex-1">{formatInlineCopilotMarkdown(content)}</div>
            </div>
          );
        }

        return <div key={idx}>{formatInlineCopilotMarkdown(trimmed)}</div>;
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
