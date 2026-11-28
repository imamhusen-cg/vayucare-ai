import { useState, useRef, useEffect } from 'react';
import { X, Send, Share2, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sendChatMessage } from '../services/geminiService';
import { AdvisoryModal } from './AdvisoryModal';
import { ChatContextStrip } from './chat/ChatContextStrip';
import { ChatMessageList } from './chat/ChatMessageList';
import { SMART_PROMPT_CHIPS } from './chat/chatPrompts';
import { buildClientCopilotFallback } from '../utils/copilotFallback';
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
  const chatAbortRef = useRef<AbortController | null>(null);
  const activeCityRef = useRef(aqiData?.city || profile.city);
  const msgCounterRef = useRef(0);

  useEffect(() => {
    const nextCity = aqiData?.city || profile.city;
    if (activeCityRef.current !== nextCity) {
      chatAbortRef.current?.abort();
      activeCityRef.current = nextCity;
    }
  }, [aqiData?.city, profile.city]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTyping]);

  useEffect(() => {
    if (!chatOpen) {
      document.body.style.overflow = '';
      chatAbortRef.current?.abort();
      return;
    }

    const previousFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);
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
      chatAbortRef.current?.abort();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || !aqiData || isTyping) return;

    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;
    const requestCity = aqiData.city;

    const userMsg: ChatMessage = {
      id: `user-${++msgCounterRef.current}`,
      role: 'user',
      text,
      timestamp: new Date(),
      cityContext: requestCity,
    };
    addChatMessage(userMsg);
    setInput('');
    setIsTyping(true);

    try {
      const historyTurns = chatMessages
        .filter((m) => !m.cityContext || m.cityContext === requestCity)
        .slice(-4)
        .map((m) => ({ role: m.role, text: m.text }));

      const { reply, followUps, source } = await sendChatMessage(
        text,
        profile,
        aqiData,
        controller.signal,
        historyTurns
      );

      if (controller.signal.aborted || activeCityRef.current !== requestCity) return;

      const defaultFollowUps = buildClientCopilotFallback(aqiData, profile).followUps;
      addChatMessage({
        id: `ai-${++msgCounterRef.current}`,
        role: 'assistant',
        text: reply,
        timestamp: new Date(),
        cityContext: requestCity,
        source,
        followUps: followUps && followUps.length > 0 ? followUps : defaultFollowUps,
      });
    } catch (err) {
      if (
        (err instanceof DOMException && err.name === 'AbortError') ||
        controller.signal.aborted ||
        activeCityRef.current !== requestCity
      ) {
        return;
      }
      const fallback = buildClientCopilotFallback(aqiData, profile);
      addChatMessage({
        id: `ai-${++msgCounterRef.current}`,
        role: 'assistant',
        text: fallback.text,
        timestamp: new Date(),
        cityContext: requestCity,
        source: 'Offline CPCB Rules',
        followUps: fallback.followUps,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsTyping(false);
      }
    }
  };

  const handleClearChat = () => {
    chatAbortRef.current?.abort();
    setIsTyping(false);
    clearChat();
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
        className="fixed inset-0 bg-ink-950/80 z-40"
        onClick={() => setChatOpen(false)}
        aria-hidden="true"
      />

      <aside
        className="animate-sheet-in fixed inset-x-0 bottom-0 top-auto sm:top-0 sm:right-0 sm:left-auto w-full sm:w-[420px] h-[88vh] sm:h-full bg-ink-950 border-t sm:border-t-0 sm:border-l border-ink-700 z-50 flex flex-col rounded-t-2xl sm:rounded-none overflow-hidden"
        role="dialog"
        aria-labelledby="copilot-drawer-title"
        aria-modal="true"
      >
        <div className="px-4 h-14 border-b border-ink-700 bg-ink-900 flex items-center justify-between flex-shrink-0">
          <h2 id="copilot-drawer-title" className="text-body font-semibold text-ink-100">
            VayuCare Copilot
          </h2>

          <div className="flex items-center gap-1">
            {chatMessages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="min-h-[44px] px-2.5 text-caption text-ink-400 hover:text-ink-100 rounded-lg inline-flex items-center gap-1"
                title="Clear chat history"
                aria-label="Clear chat"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsAdvisoryModalOpen(true)}
              className="min-h-[44px] min-w-[44px] text-ink-400 hover:text-ink-100 rounded-lg flex items-center justify-center"
              title="Generate WhatsApp bulletin"
              aria-label="Generate WhatsApp bulletin"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="min-h-[44px] min-w-[44px] text-ink-400 hover:text-ink-100 rounded-lg flex items-center justify-center"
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
          <div className="px-4 py-2 border-t border-ink-700 bg-ink-950 flex items-center gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
            {SMART_PROMPT_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => sendMessage(chip.query)}
                disabled={isTyping}
                className="whitespace-nowrap min-h-[44px] text-caption px-3 rounded-lg bg-ink-850 hover:bg-ink-750 border border-ink-700 text-ink-300 transition-colors disabled:opacity-50 flex-shrink-0"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        <div className="p-3 sm:p-4 border-t border-ink-700 bg-ink-900 flex-shrink-0 space-y-2">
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
              placeholder="Ask about exposure, windows, or commute..."
              disabled={isTyping || !aqiData}
              className="flex-1 min-h-[44px] bg-ink-850 border border-ink-700 rounded-lg px-3.5 py-2 text-body text-ink-100 placeholder-ink-500 focus:border-accent-ink disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping || !aqiData}
              className="btn-primary min-h-[44px] min-w-[44px] p-0 flex items-center justify-center flex-shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => setIsAdvisoryModalOpen(true)}
            className="w-full btn-secondary text-caption gap-2"
          >
            <Share2 className="w-4 h-4 text-ink-400" aria-hidden="true" />
            Share WhatsApp community bulletin
          </button>
        </div>
      </aside>

      <AdvisoryModal isOpen={isAdvisoryModalOpen} onClose={() => setIsAdvisoryModalOpen(false)} />
    </>
  );
}
