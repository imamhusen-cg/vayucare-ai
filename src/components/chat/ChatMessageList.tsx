import type { RefObject } from 'react';
import { Sparkles, Copy, Check, Share2 } from 'lucide-react';
import { renderCopilotMessage } from '../../utils/markdown';
import { SMART_PROMPT_CHIPS } from './chatPrompts';
import type { ChatMessage } from '../../types';

interface ChatMessageListProps {
  messages: ChatMessage[];
  city?: string;
  hasAqiData: boolean;
  isTyping: boolean;
  copiedId: string | null;
  messagesEndRef: RefObject<HTMLDivElement>;
  onSendMessage: (query: string) => void;
  onCopyMessage: (id: string, text: string) => void;
  onShareMessage: (text: string) => void;
}

/**
 * Renders the scrollable Copilot conversation thread, initial prompt chips, follow-ups, and typing status.
 */
export function ChatMessageList({
  messages,
  city,
  hasAqiData,
  isTyping,
  copiedId,
  messagesEndRef,
  onSendMessage,
  onCopyMessage,
  onShareMessage,
}: ChatMessageListProps) {
  return (
    <div
      className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
      aria-live="polite"
      aria-relevant="additions"
    >
      {messages.length === 0 && (
        <div className="surface-subcard space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-200">
            <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>Live Atmospheric Intelligence Copilot</span>
          </div>
          <p className="text-xs text-ink-400 leading-relaxed">
            Ask about air quality mitigation, home ventilation hours, child and senior safeguards,
            or route modifications for{' '}
            <strong className="text-ink-200 font-medium">{city || 'your area'}</strong>.
          </p>

          <div className="pt-2 border-t border-ink-100/[0.06] space-y-1.5">
            <span className="text-[10px] text-ink-400 font-mono block">Suggested inquiries:</span>
            <div className="grid grid-cols-1 gap-1.5">
              {SMART_PROMPT_CHIPS.map((chip) => {
                const Icon = chip.icon;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => onSendMessage(chip.query)}
                    disabled={isTyping || !hasAqiData}
                    className="text-left px-3 py-2 rounded-lg bg-ink-800 hover:bg-ink-750 border border-ink-100/[0.06] text-xs text-ink-300 flex items-center justify-between transition-colors group"
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 text-ink-400" aria-hidden="true" />
                      <span>{chip.label}</span>
                    </span>
                    <span
                      className="text-ink-500 group-hover:text-ink-300 text-xs font-mono"
                      aria-hidden="true"
                    >
                      →
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1`}
          >
            {isUser ? (
              <div className="max-w-[85%] rounded-2xl rounded-br-xs px-4 py-2.5 text-xs bg-accent/12 border border-accent/25 text-ink-100 shadow-sm leading-relaxed">
                {msg.text}
              </div>
            ) : (
              <div className="max-w-[94%] rounded-2xl rounded-bl-xs p-3.5 text-xs bg-ink-900/90 backdrop-blur-md border border-ink-100/[0.09] text-ink-100 shadow-panel space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-ink-100/[0.06] text-[11px] text-ink-400">
                  <span className="flex items-center gap-1.5 text-ink-200 font-medium min-w-0">
                    <Sparkles className="w-3 h-3 text-accent flex-shrink-0" aria-hidden="true" />
                    <span>VayuCare Copilot</span>
                    {msg.cityContext && msg.cityContext !== city && (
                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-ink-850 text-ink-400 border border-ink-100/[0.08]">
                        {msg.cityContext}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[10px] text-ink-400 flex items-center gap-1.5 flex-shrink-0">
                    {msg.source && (
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded border ${
                          msg.source.toLowerCase().includes('gemini')
                            ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
                            : 'text-amber-300 bg-amber-500/10 border-amber-400/20'
                        }`}
                      >
                        {msg.source.toLowerCase().includes('gemini') ? 'Live AI' : 'Local Rules'}
                      </span>
                    )}
                    {new Date(msg.timestamp).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                {renderCopilotMessage(msg.text)}

                <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t border-ink-100/[0.06]">
                  <button
                    type="button"
                    onClick={() => onCopyMessage(msg.id, msg.text)}
                    className="text-[10px] font-mono text-ink-400 hover:text-ink-200 px-2 py-0.5 rounded bg-ink-850 hover:bg-ink-800 border border-ink-100/[0.06] flex items-center gap-1 transition-colors"
                    title="Copy message"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                    {copiedId === msg.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareMessage(msg.text)}
                    className="text-[10px] font-mono text-ink-400 hover:text-ink-200 px-2 py-0.5 rounded bg-ink-850 hover:bg-ink-800 border border-ink-100/[0.06] flex items-center gap-1 transition-colors"
                    title="Share on WhatsApp"
                  >
                    <Share2 className="w-3 h-3" aria-hidden="true" />
                    WhatsApp
                  </button>
                </div>

                {msg.followUps && msg.followUps.length > 0 && (
                  <div className="pt-2.5 mt-1 border-t border-ink-100/[0.08] space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-accent">
                      <Sparkles className="w-3 h-3 text-accent" aria-hidden="true" />
                      <span className="uppercase tracking-wider font-semibold">
                        Suggested Inquiries
                      </span>
                      <span className="text-ink-400">• {city}</span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {msg.followUps.slice(0, 3).map((chip, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSendMessage(chip)}
                          disabled={isTyping}
                          className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-ink-850/80 hover:bg-ink-800 border border-ink-100/[0.08] hover:border-accent/40 text-ink-300 hover:text-ink-100 flex items-center justify-between group transition-all"
                        >
                          <span className="truncate pr-2">{chip}</span>
                          <span className="text-ink-500 group-hover:text-accent font-mono text-[10px] flex-shrink-0">
                            Ask →
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <span className="text-[10px] font-mono text-ink-500 px-1">
              {new Date(msg.timestamp).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        );
      })}

      {isTyping && (
        <div
          role="status"
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-ink-900/90 border border-ink-100/[0.08] text-xs text-ink-300 w-fit shadow-subtle backdrop-blur-md"
        >
          <div className="flex items-center gap-1" aria-hidden="true">
            <span
              className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce"
              style={{ animationDelay: '0ms' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-accent/80 animate-bounce"
              style={{ animationDelay: '150ms' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-accent/60 animate-bounce"
              style={{ animationDelay: '300ms' }}
            />
          </div>
          <span className="text-[11px] text-ink-400 font-mono">
            Synthesizing station telemetry & profile...
          </span>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
