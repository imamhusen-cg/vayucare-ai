import type { RefObject } from 'react';
import { Copy, Check, Share2 } from 'lucide-react';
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
 * Renders scrollable Copilot messages, suggested prompts, follow-ups, and calm loading skeleton.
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
      className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
      aria-live="polite"
      aria-relevant="additions"
    >
      {messages.length === 0 && (
        <div className="surface-card space-y-3">
          <p className="text-body font-medium text-ink-100">
            Ask about air quality in {city || 'your city'}
          </p>
          <p className="text-caption text-ink-400">
            Answers are grounded in your active station telemetry and household profile.
          </p>

          <div className="pt-2 border-t border-ink-700 divide-y divide-ink-700">
            {SMART_PROMPT_CHIPS.map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => onSendMessage(chip.query)}
                  disabled={isTyping || !hasAqiData}
                  className="w-full min-h-[44px] text-left px-1 py-2.5 hover:text-accent-ink text-caption text-ink-200 flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-ink-400 flex-shrink-0" aria-hidden="true" />
                    <span>{chip.label}</span>
                  </span>
                  <span className="text-ink-400" aria-hidden="true">
                    →
                  </span>
                </button>
              );
            })}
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
              <div className="max-w-[85%] rounded-xl px-3.5 py-2.5 text-body bg-accent text-white">
                {msg.text}
              </div>
            ) : (
              <div className="w-full surface-card space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-ink-700 text-caption text-ink-400">
                  <span className="text-ink-200 font-medium">
                    VayuCare Copilot
                    {msg.cityContext && msg.cityContext !== city ? ` · ${msg.cityContext}` : ''}
                  </span>
                  <span>
                    {msg.source
                      ? msg.source.toLowerCase().includes('gemini')
                        ? 'Live AI'
                        : 'Local Rules'
                      : ''}
                  </span>
                </div>

                {renderCopilotMessage(msg.text)}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-ink-700">
                  <button
                    type="button"
                    onClick={() => onCopyMessage(msg.id, msg.text)}
                    className="min-h-[44px] px-3 rounded-lg bg-ink-850 hover:bg-ink-750 text-caption text-ink-200 flex items-center gap-1.5 transition-colors"
                    title="Copy message"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-ink-400" aria-hidden="true" />
                    )}
                    {copiedId === msg.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareMessage(msg.text)}
                    className="min-h-[44px] px-3 rounded-lg bg-ink-850 hover:bg-ink-750 text-caption text-ink-200 flex items-center gap-1.5 transition-colors"
                    title="Share on WhatsApp"
                  >
                    <Share2 className="w-3.5 h-3.5 text-ink-400" aria-hidden="true" />
                    WhatsApp
                  </button>
                </div>

                {msg.followUps && msg.followUps.length > 0 && (
                  <div className="pt-2 border-t border-ink-700 space-y-1.5">
                    <span className="text-caption text-ink-400 block">Follow-ups</span>
                    <div className="flex flex-col divide-y divide-ink-700">
                      {msg.followUps.slice(0, 3).map((chip, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSendMessage(chip)}
                          disabled={isTyping}
                          className="min-h-[44px] text-left text-caption px-1 py-2 hover:text-accent-ink text-ink-200 flex items-center justify-between gap-2 transition-colors"
                        >
                          <span className="truncate">{chip}</span>
                          <span className="text-accent-ink flex-shrink-0" aria-hidden="true">
                            →
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <span className="text-caption text-ink-400 px-1">
              {new Date(msg.timestamp).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        );
      })}

      {isTyping && (
        <div role="status" className="surface-card space-y-2 w-4/5" aria-label="Generating reply">
          <div className="h-3.5 w-full skeleton-bar" />
          <div className="h-3.5 w-2/3 skeleton-bar" />
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
