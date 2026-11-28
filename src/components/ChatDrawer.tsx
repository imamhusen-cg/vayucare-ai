import { useState, useRef, useEffect } from 'react';
import { X, Send, Share2, Bot, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sendChatMessage } from '../services/geminiService';
import { AdvisoryModal } from './AdvisoryModal';
import { ChatContextStrip } from './chat/ChatContextStrip';
import { ChatMessageList } from './chat/ChatMessageList';
import { SMART_PROMPT_CHIPS } from './chat/chatPrompts';
import { copyTextSafely, openWhatsAppShare } from '../utils/share';
import type { ChatMessage } from '../types';

export function ChatDrawer() {
  const { chatOpen, setChatOpen, chatMessages, addChatMessage, clearChat, profile, aqiData } =
    useApp();
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isAdvisoryModalOpen, setIsAdvisoryModalOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const msgCounterRef = useRef(0);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTyping]);

  useEffect(() => {
    if (!chatOpen) {
      document.body.style.overflow = '';
      return;
    }

    const previousFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 150);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isAdvisoryModalOpen) {
        setChatOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      previousFocused?.focus?.();
    };
  }, [chatOpen, isAdvisoryModalOpen, setChatOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || !aqiData || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${++msgCounterRef.current}`,
      role: 'user',
      text,
      timestamp: new Date(),
    };
    addChatMessage(userMsg);
    setInput('');
    setIsTyping(true);

    try {
      const historyTurns = chatMessages.slice(-4).map((m) => ({ role: m.role, text: m.text }));
      const { reply, followUps } = await sendChatMessage(
        text,
        profile,
        aqiData,
        undefined,
        historyTurns
      );
      if (reply && reply.trim()) {
        const defaultFollowUps = [
          profile.hasKids
            ? `Safest outdoor play hours for kids in ${aqiData.city}?`
            : `How to modify my ${profile.commuteMode} commute today?`,
          profile.hasAirPurifier
            ? `Optimal purifier fan schedule for bedrooms tonight?`
            : `Zero-cost ways to reduce indoor particulate dust?`,
          `Exact hours to open windows in ${aqiData.city} today?`,
        ];

        addChatMessage({
          id: `ai-${++msgCounterRef.current}`,
          role: 'assistant',
          text: reply.trim(),
          timestamp: new Date(),
          followUps: followUps && followUps.length > 0 ? followUps : defaultFollowUps,
        });
      }
    } catch {
      addChatMessage({
        id: `ai-${++msgCounterRef.current}`,
        role: 'assistant',
        text: 'Live connection delayed. Based on your current station reading, remember to wear an N95 mask outdoors and keep bedroom windows sealed during peak traffic hours.',
        timestamp: new Date(),
        followUps: [
          `When will air quality improve in ${aqiData.city}?`,
          `Best indoor exercises to replace outdoor runs?`,
          `How to check if my N95 mask has a proper airtight seal?`,
        ],
      });
    } finally {
      setIsTyping(false);
    }
  };

  const copyMessage = async (id: string, text: string) => {
    const ok = await copyTextSafely(text);
    if (!ok) return;
    setCopiedId(id);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedId(null), 2000);
  };

  const shareMessageOnWhatsApp = (text: string) => {
    const shareText = `*VayuCare Advisory for ${aqiData?.city || 'Our Area'}*\n\n${text}\n\n— via VayuCare Copilot`;
    openWhatsAppShare(shareText);
  };

  if (!chatOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-ink-950/80 backdrop-blur-sm z-40"
        onClick={() => setChatOpen(false)}
        aria-hidden="true"
      />

      <aside
        className="fixed inset-x-0 bottom-0 top-auto sm:top-0 sm:right-0 sm:left-auto w-full sm:w-[440px] h-[88vh] sm:h-full bg-ink-950 border-t sm:border-t-0 sm:border-l border-ink-100/[0.1] z-50 flex flex-col shadow-panel rounded-t-2xl sm:rounded-none overflow-hidden"
        role="dialog"
        aria-labelledby="copilot-drawer-title"
        aria-modal="true"
      >
        <div
          className="sm:hidden pt-2.5 pb-1 bg-ink-900/80 flex justify-center flex-shrink-0"
          aria-hidden="true"
        >
          <div className="w-10 h-1 bg-ink-600/70 rounded-full" />
        </div>

        <div className="px-4 sm:px-5 h-12 sm:h-14 border-b border-ink-100/[0.08] bg-ink-900/60 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-ink-850 border border-ink-100/[0.08] flex items-center justify-center text-accent">
              <Bot className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 id="copilot-drawer-title" className="text-sm font-medium text-ink-100">
                  VayuCare Copilot
                </h2>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 uppercase tracking-wider px-1.5 py-0.2 rounded font-medium">
                  Live Gemini
                </span>
              </div>
              <p className="text-[11px] text-ink-400 font-mono">
                CPCB sensor telemetry & risk profile
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {chatMessages.length > 0 && (
              <button
                type="button"
                onClick={clearChat}
                className="px-2 py-1 text-[11px] text-ink-400 hover:text-ink-100 hover:bg-ink-850 rounded-lg transition-colors inline-flex items-center gap-1"
                title="Clear chat history"
                aria-label="Clear chat"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden xs:inline">Clear chat</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsAdvisoryModalOpen(true)}
              className="p-1.5 text-ink-400 hover:text-ink-100 hover:bg-ink-850 rounded-lg transition-colors"
              title="Generate WhatsApp bulletin"
              aria-label="Generate WhatsApp bulletin"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="p-1.5 text-ink-400 hover:text-ink-100 hover:bg-ink-850 rounded-lg transition-colors"
              aria-label="Close copilot"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {aqiData && <ChatContextStrip aqiData={aqiData} profile={profile} />}

        <ChatMessageList
          messages={chatMessages}
          city={aqiData?.city}
          hasAqiData={Boolean(aqiData)}
          isTyping={isTyping}
          copiedId={copiedId}
          messagesEndRef={messagesEndRef}
          onSendMessage={sendMessage}
          onCopyMessage={copyMessage}
          onShareMessage={shareMessageOnWhatsApp}
        />

        {chatMessages.length > 0 && (
          <div className="px-4 py-2 border-t border-ink-100/[0.06] bg-ink-950 flex items-center gap-1.5 overflow-x-auto flex-shrink-0">
            {SMART_PROMPT_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => sendMessage(chip.query)}
                disabled={isTyping}
                className="whitespace-nowrap text-[11px] px-2.5 py-1 rounded-md bg-ink-900 hover:bg-ink-850 border border-ink-100/[0.06] text-ink-400 hover:text-ink-200 transition-colors disabled:opacity-50 flex-shrink-0"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        <div className="p-3 sm:p-4 border-t border-ink-100/[0.08] bg-ink-900/60 flex-shrink-0 space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="copilot-chat-input" className="sr-only">
              Ask VayuCare Copilot about air quality
            </label>
            <input
              id="copilot-chat-input"
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about exposure, ventilation, or commute..."
              disabled={isTyping || !aqiData}
              className="flex-1 bg-ink-850 border border-ink-100/[0.08] rounded-xl px-3.5 py-2 text-base sm:text-xs text-ink-100 placeholder-ink-500 focus:outline-none focus:ring-1 focus:ring-accent transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping || !aqiData}
              className="btn-primary p-2 rounded-xl disabled:opacity-50 flex-shrink-0 min-h-[38px] min-w-[38px] touch-manipulation flex items-center justify-center"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => setIsAdvisoryModalOpen(true)}
            className="w-full btn-secondary text-xs py-2 flex items-center justify-center gap-2 min-h-[38px] touch-manipulation"
          >
            <Share2 className="w-3.5 h-3.5 text-ink-400" aria-hidden="true" />
            Format community advisory bulletin
          </button>
        </div>
      </aside>

      <AdvisoryModal isOpen={isAdvisoryModalOpen} onClose={() => setIsAdvisoryModalOpen(false)} />
    </>
  );
}
