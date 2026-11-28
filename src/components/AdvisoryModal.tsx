import { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Copy,
  Check,
  Share2,
  RefreshCw,
  MessageCircle,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { generateAdvisory } from '../services/geminiService';
import { getCPCBScaleCategory } from '../utils/aqi';
import { renderWhatsAppPreview } from '../utils/markdown';
import { copyTextSafely, openWhatsAppShare } from '../utils/share';
import { AdvisoryAudienceBar } from './chat/AdvisoryAudienceBar';
import {
  buildFallbackAdvisory,
  type AdvisoryAudience,
  type AdvisoryLanguage,
} from '../utils/advisories';

interface AdvisoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export type { AdvisoryAudience, AdvisoryLanguage };

export function AdvisoryModal({ isOpen, onClose }: AdvisoryModalProps) {
  const { profile, aqiData } = useApp();
  const [advisoryText, setAdvisoryText] = useState('');
  const [audience, setAudience] = useState<AdvisoryAudience>('rwa');
  const [language, setLanguage] = useState<AdvisoryLanguage>('en');
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showRawMarkdown, setShowRawMarkdown] = useState(false);

  const lastLoadedCityRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const handleGenerate = useCallback(
    async (targetAudience: AdvisoryAudience, targetLang: AdvisoryLanguage) => {
      if (!aqiData) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestIdRef.current;

      setIsLoading(true);
      try {
        const customProfile = { ...profile, targetAudience };
        const bulletin = await generateAdvisory(
          customProfile,
          aqiData,
          targetAudience,
          targetLang,
          controller.signal
        );
        if (reqId === requestIdRef.current) {
          setAdvisoryText(bulletin);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqId === requestIdRef.current) {
          setAdvisoryText(buildFallbackAdvisory(aqiData, targetAudience, targetLang));
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [aqiData, profile]
  );

  useEffect(() => {
    if (isOpen && aqiData) {
      const cityKey = `${aqiData.city}-${aqiData.aqi}`;
      if (!advisoryText || lastLoadedCityRef.current !== cityKey) {
        lastLoadedCityRef.current = cityKey;
        handleGenerate(audience, language);
      }
    }
  }, [isOpen, aqiData, advisoryText, audience, language, handleGenerate]);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocused?.focus?.();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const copyToClipboard = async () => {
    if (!advisoryText) return;
    const ok = await copyTextSafely(advisoryText);
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const shareViaWhatsApp = () => {
    if (!advisoryText) return;
    openWhatsAppShare(advisoryText);
  };

  const onAudienceSelect = (target: AdvisoryAudience) => {
    setAudience(target);
    handleGenerate(target, language);
  };

  const onLanguageSelect = (target: AdvisoryLanguage) => {
    setLanguage(target);
    handleGenerate(audience, target);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-ink-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="advisory-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-lg bg-ink-900 border-t sm:border border-ink-100/[0.1] rounded-t-2xl sm:rounded-2xl shadow-panel overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sm:hidden pt-2.5 pb-1 bg-ink-950/80 flex justify-center flex-shrink-0"
          aria-hidden="true"
        >
          <div className="w-10 h-1 bg-ink-600/70 rounded-full" />
        </div>

        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-ink-100/[0.08] flex items-center justify-between bg-ink-950/70 flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2
                  id="advisory-modal-title"
                  className="text-xs sm:text-sm font-semibold text-ink-100 truncate"
                >
                  Community Advisory
                </h2>
                <span className="text-[9px] sm:text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 font-medium whitespace-nowrap">
                  WhatsApp Ready
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-ink-400 font-mono truncate">
                {aqiData?.city} • AQI {aqiData?.aqi} (
                {aqiData ? getCPCBScaleCategory(aqiData.aqi) : 'CPCB'})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <div
              role="group"
              aria-label="Bulletin language"
              className="inline-flex rounded-lg bg-ink-850 p-0.5 border border-ink-100/[0.08] text-xs font-medium"
            >
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => onLanguageSelect('en')}
                disabled={isLoading}
                className={`px-2 py-1 rounded-md text-[11px] transition-colors touch-manipulation ${
                  language === 'en'
                    ? 'bg-accent text-ink-950 font-semibold shadow-sm'
                    : 'text-ink-400 hover:text-ink-200'
                }`}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={language === 'hi'}
                onClick={() => onLanguageSelect('hi')}
                disabled={isLoading}
                className={`px-2 py-1 rounded-md text-[11px] transition-colors touch-manipulation ${
                  language === 'hi'
                    ? 'bg-accent text-ink-950 font-semibold shadow-sm'
                    : 'text-ink-400 hover:text-ink-200'
                }`}
              >
                हिन्दी
              </button>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="p-1.5 text-ink-400 hover:text-ink-100 rounded-lg hover:bg-ink-800 transition-colors touch-manipulation"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-3.5 sm:p-5 overflow-y-auto overscroll-contain space-y-3.5 sm:space-y-4">
          <AdvisoryAudienceBar
            audience={audience}
            disabled={isLoading}
            onSelect={onAudienceSelect}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-300 flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"
                  aria-hidden="true"
                />
                WhatsApp Message Preview
              </span>
              <button
                type="button"
                aria-pressed={showRawMarkdown}
                onClick={() => setShowRawMarkdown(!showRawMarkdown)}
                className="text-[10px] font-mono text-ink-400 hover:text-ink-200 flex items-center gap-1 transition-colors"
              >
                {showRawMarkdown ? (
                  <CheckCircle2 className="w-3 h-3 text-accent" aria-hidden="true" />
                ) : (
                  <FileText className="w-3 h-3" aria-hidden="true" />
                )}
                {showRawMarkdown ? 'Formatted preview' : 'View raw markdown'}
              </button>
            </div>

            <div className="bg-ink-950/90 border border-ink-100/[0.09] rounded-xl p-4 shadow-subtle min-h-[180px] max-h-72 overflow-y-auto">
              {isLoading ? (
                <div
                  role="status"
                  className="py-10 flex flex-col items-center justify-center text-ink-400 space-y-3"
                >
                  <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-ink-300 font-mono">
                    Generating {audience.toUpperCase()} bulletin in{' '}
                    {language === 'hi' ? 'Hindi' : 'English'}...
                  </p>
                </div>
              ) : showRawMarkdown ? (
                <div className="font-mono text-xs text-ink-300 whitespace-pre-wrap leading-relaxed select-all">
                  {advisoryText}
                </div>
              ) : (
                <div className="bg-[#0b141a]/60 border border-[#25d366]/20 rounded-lg p-3.5 shadow-inner">
                  {renderWhatsAppPreview(advisoryText)}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-t border-ink-100/[0.08] bg-ink-950/70 flex flex-col sm:flex-row items-center justify-between gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => handleGenerate(audience, language)}
            disabled={isLoading}
            className="w-full sm:w-auto btn-secondary text-xs flex items-center justify-center gap-1.5 min-h-[40px] touch-manipulation"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-ink-400 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {advisoryText ? 'Refresh bulletin' : 'Generate bulletin'}
          </button>

          <div className="w-full sm:w-auto flex items-center gap-2">
            <button
              type="button"
              onClick={copyToClipboard}
              disabled={isLoading || !advisoryText}
              className="flex-1 sm:flex-none btn-secondary text-xs flex items-center justify-center gap-1.5 min-h-[40px] touch-manipulation"
              title="Copy WhatsApp text with *bold* markdown intact"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={shareViaWhatsApp}
              disabled={isLoading || !advisoryText}
              className="flex-1 sm:flex-none btn-primary text-xs flex items-center justify-center gap-1.5 min-h-[40px] touch-manipulation"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
