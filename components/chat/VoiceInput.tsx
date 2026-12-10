'use client';

import { useEffect, useRef, useState } from 'react';
import { Globe, Mic, MicOff, Send, Square, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const VOICE_LANGUAGES = [
  { code: 'en-US', label: 'EN' },
  { code: 'ro-RO', label: 'RO' },
  { code: 'de-DE', label: 'DE' },
  { code: 'fr-FR', label: 'FR' },
  { code: 'es-ES', label: 'ES' },
  { code: 'ja-JP', label: 'JA' },
] as const;

export interface VoiceInputProps {
  onTranscriptReady: (text: string, autoSend: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function VoiceInput({
  onTranscriptReady,
  disabled = false,
  compact = false,
}: VoiceInputProps) {
  const [supported, setSupported] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [language, setLanguage] = useState<string>('en-US');
  const [autoSend, setAutoSend] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>('');
  const [interimText, setInterimText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalBufferRef = useRef<string>('');
  const autoSendRef = useRef(autoSend);
  autoSendRef.current = autoSend;

  useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const stopRecording = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    setIsRecording(false);
  };

  const startRecording = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      setShowPanel(true);
      setErrorMsg('Web Speech API is unavailable in this browser.');
      return;
    }

    setErrorMsg(null);
    setShowPanel(true);
    finalBufferRef.current = '';
    setTranscript('');
    setInterimText('');

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    recognition.onresult = (event) => {
      let interim = '';
      let addedFinal = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          addedFinal += `${text} `;
        } else {
          interim += text;
        }
      }

      if (addedFinal) {
        finalBufferRef.current = `${finalBufferRef.current}${addedFinal}`.trim();
        setTranscript(finalBufferRef.current);
      }
      setInterimText(interim.trim());
    };

    recognition.onerror = (event) => {
      if (event.error !== 'aborted') {
        setErrorMsg(
          event.error === 'not-allowed'
            ? 'Microphone permission denied.'
            : `Voice recognition error: ${event.error}`
        );
      }
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
      const combined = `${finalBufferRef.current} ${interimText}`.trim();
      if (combined && autoSendRef.current) {
        onTranscriptReady(combined, true);
        finalBufferRef.current = '';
        setTranscript('');
        setInterimText('');
        setShowPanel(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsRecording(true);
    } catch {
      setErrorMsg('Unable to start microphone capture.');
      setIsRecording(false);
    }
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const previewText = `${transcript} ${interimText}`.trim();

  const handleInsertOrSend = (sendNow: boolean) => {
    if (!previewText) return;
    stopRecording();
    onTranscriptReady(previewText, sendNow);
    finalBufferRef.current = '';
    setTranscript('');
    setInterimText('');
    setShowPanel(false);
  };

  return (
    <div className="relative flex items-center gap-1">
      <button
        type="button"
        disabled={disabled}
        onClick={toggleRecording}
        title={
          supported
            ? isRecording
              ? 'Stop voice input'
              : 'Start voice input'
            : 'Voice input unavailable in this browser'
        }
        aria-label={isRecording ? 'Stop voice recording' : 'Start voice recording'}
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
          isRecording
            ? 'border-red-500 bg-red-500/15 text-red-500'
            : 'border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] text-slate-500 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#D97706] dark:hover:text-[#FFD700]',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        {isRecording ? (
          <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
        ) : supported ? (
          <Mic className="h-4 w-4" aria-hidden="true" />
        ) : (
          <MicOff className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      {showPanel && (
        <div
          role="region"
          aria-label="Voice transcription controls"
          className={cn(
            'absolute bottom-full right-0 mb-2 z-30 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#141820] p-3 shadow-2xl space-y-2.5',
            compact ? 'w-72' : 'w-80 sm:w-96'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {/* Waveform Animation */}
              <div
                className="flex items-center gap-0.5 h-4"
                aria-hidden="true"
              >
                {[0.45, 0.9, 0.65, 1.0, 0.55].map((scale, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'w-0.5 h-3.5 rounded-full origin-center transition-transform',
                      isRecording
                        ? 'bg-[#FFD700] animate-pulse'
                        : 'bg-slate-300 dark:bg-slate-600'
                    )}
                    style={{
                      transform: isRecording ? `scaleY(${scale})` : 'scaleY(0.35)',
                      animationDelay: `${idx * 90}ms`,
                    }}
                  />
                ))}
              </div>
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {isRecording ? 'Listening...' : 'Voice Transcription'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <Globe className="h-3 w-3" aria-hidden="true" />
                <select
                  aria-label="Voice recognition language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {VOICE_LANGUAGES.map((lang) => (
                    <option
                      key={lang.code}
                      value={lang.code}
                      className="bg-white dark:bg-[#141820]"
                    >
                      {lang.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => {
                  stopRecording();
                  setShowPanel(false);
                }}
                aria-label="Close voice panel"
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {errorMsg ? (
            <p className="text-xs text-red-500">{errorMsg}</p>
          ) : (
            <div className="min-h-12 max-h-24 overflow-y-auto rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 text-xs text-slate-700 dark:text-slate-200">
              {previewText || (
                <span className="text-slate-400">
                  Speak clearly, e.g. &ldquo;Analyze XAUUSD 15m trend&rdquo;...
                </span>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSend}
                onChange={(e) => setAutoSend(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 accent-[#FFD700]"
              />
              <span>Auto-send on stop</span>
            </label>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!previewText}
                onClick={() => handleInsertOrSend(false)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] disabled:opacity-40"
              >
                Review
              </button>
              <button
                type="button"
                disabled={!previewText}
                onClick={() => handleInsertOrSend(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FFD700] text-[#090B0E] text-[11px] font-semibold hover:bg-[#FFC400] disabled:opacity-40"
              >
                <Send className="h-3 w-3" aria-hidden="true" />
                <span>Send</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
