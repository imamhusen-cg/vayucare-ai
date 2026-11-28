import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Copy, Check, Share2, RefreshCw } from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-950/80 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="advisory-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in w-full sm:max-w-lg bg-ink-900 border-t sm:border border-ink-700 rounded-t-2xl sm:rounded-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-ink-700 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="min-w-0">
            <h2 id="advisory-modal-title" className="text-body font-semibold text-ink-100 truncate">
              Community Advisory
            </h2>
            <p className="text-caption text-ink-400 truncate">
              {aqiData?.city} · AQI {aqiData?.aqi} (
              {aqiData ? getCPCBScaleCategory(aqiData.aqi) : 'CPCB'})
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <div
              role="group"
              aria-label="Bulletin language"
              className="inline-flex rounded-lg bg-ink-950 p-0.5"
            >
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => onLanguageSelect('en')}
                disabled={isLoading}
                className={`min-h-[38px] px-2.5 rounded-md text-caption font-medium transition-colors ${
                  language === 'en' ? 'bg-accent text-white' : 'text-ink-400 hover:text-ink-100'
                }`}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={language === 'hi'}
                onClick={() => onLanguageSelect('hi')}
                disabled={isLoading}
                className={`min-h-[38px] px-2.5 rounded-md text-caption font-medium transition-colors ${
                  language === 'hi' ? 'bg-accent text-white' : 'text-ink-400 hover:text-ink-100'
                }`}
              >
                हिन्दी
              </button>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] text-ink-400 hover:text-ink-100 rounded-lg flex items-center justify-center"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto overscroll-contain space-y-4">
          <AdvisoryAudienceBar
            audience={audience}
            disabled={isLoading}
            onSelect={onAudienceSelect}
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-caption font-medium text-ink-300">WhatsApp preview</span>
              <button
                type="button"
                aria-pressed={showRawMarkdown}
                onClick={() => setShowRawMarkdown(!showRawMarkdown)}
                className="min-h-[44px] px-2 text-caption text-accent-ink hover:underline"
              >
                {showRawMarkdown ? 'Formatted preview' : 'View raw markdown'}
              </button>
            </div>

            <div className="bg-ink-950 rounded-lg p-4 min-h-[160px] max-h-72 overflow-y-auto">
              {isLoading ? (
                <div
                  role="status"
                  className="space-y-2.5 py-2"
                  aria-label="Generating community bulletin"
                >
                  <div className="h-4 w-2/3 skeleton-bar" />
                  <div className="h-3.5 w-full skeleton-bar" />
                  <div className="h-3.5 w-5/6 skeleton-bar" />
                  <div className="h-3.5 w-3/4 skeleton-bar" />
                </div>
              ) : showRawMarkdown ? (
                <div className="text-caption text-ink-300 whitespace-pre-wrap leading-relaxed select-all">
                  {advisoryText}
                </div>
              ) : (
                renderWhatsAppPreview(advisoryText)
              )}
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-ink-700 flex flex-col sm:flex-row items-center justify-between gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => handleGenerate(audience, language)}
            disabled={isLoading}
            className="w-full sm:w-auto btn-secondary text-caption gap-1.5"
          >
            <RefreshCw className="w-4 h-4 text-ink-400" aria-hidden="true" />
            {advisoryText ? 'Refresh bulletin' : 'Generate bulletin'}
          </button>

          <div className="w-full sm:w-auto flex items-center gap-2">
            <button
              type="button"
              onClick={copyToClipboard}
              disabled={isLoading || !advisoryText}
              className="flex-1 sm:flex-none btn-secondary text-caption gap-1.5"
            >
              {copied ? (
                <Check className="w-4 h-4 text-accent-ink" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-ink-400" aria-hidden="true" />
              )}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={shareViaWhatsApp}
              disabled={isLoading || !advisoryText}
              className="flex-1 sm:flex-none btn-primary text-caption gap-1.5"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
