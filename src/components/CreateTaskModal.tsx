import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, X } from 'lucide-react';
import { formatDuration } from '../core/time';
import { Task } from '../core/types';
import {
  isSpeechRecognitionSupported,
  SpeechState,
  startSpeechCapture,
} from '../services/speech';
import { DurationWheelPicker } from './DurationWheelPicker';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';

const PRESET_SECONDS = [5 * 60, 15 * 60, 25 * 60, 45 * 60, 60 * 60];

interface CreateTaskModalProps {
  isOpen: boolean;
  editingTask?: Task | null;
  hasOpenSessionOnEdit?: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description?: string;
    allocatedSeconds: number;
    repeatDaily?: boolean;
  }) => string | null; // returns error string if invalid, null on success
}

export function CreateTaskModal({
  isOpen,
  editingTask,
  hasOpenSessionOnEdit = false,
  onClose,
  onSubmit,
}: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [allocatedSeconds, setAllocatedSeconds] = useState<number>(25 * 60);
  const [repeatDaily, setRepeatDaily] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [speechState, setSpeechState] = useState<SpeechState>(() =>
    isSpeechRecognitionSupported() ? 'idle' : 'unsupported'
  );
  const [speechMessage, setSpeechMessage] = useState<string | null>(null);

  const stopSpeechRef = useRef<(() => void) | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopSpeechRef.current?.();
      stopSpeechRef.current = null;
      return;
    }

    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setAllocatedSeconds(Math.max(1, Math.min(8 * 3600, Math.floor(editingTask.allocatedSeconds))));
      setRepeatDaily(Boolean(editingTask.repeatDaily));
    } else {
      setTitle('');
      setDescription('');
      setAllocatedSeconds(25 * 60);
      setRepeatDaily(false);
    }
    setValidationError(null);
    setSpeechMessage(null);
    setSpeechState(isSpeechRecognitionSupported() ? 'idle' : 'unsupported');

    return () => {
      stopSpeechRef.current?.();
      stopSpeechRef.current = null;
    };
  }, [isOpen, editingTask]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const { shouldRender, isExiting } = useAnimatedPresence(isOpen, 330);

  if (!shouldRender) return null;

  const isDurationValid =
    Number.isFinite(allocatedSeconds) &&
    allocatedSeconds >= 1 &&
    allocatedSeconds <= 8 * 3600;

  const handleToggleVoice = () => {
    if (speechState === 'listening') {
      stopSpeechRef.current?.();
      stopSpeechRef.current = null;
      setSpeechState('idle');
      setSpeechMessage(null);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setSpeechState('unsupported');
      setSpeechMessage(
        'Voice input is not supported in this browser. Type your task title instead.'
      );
      return;
    }

    setSpeechMessage(null);
    setSpeechState('listening');
    const stop = startSpeechCapture({
      onListening: () => {
        setSpeechState('listening');
        setSpeechMessage('Listening… speak your task title.');
      },
      onTranscript: (text, isFinal) => {
        setTitle(text);
        setValidationError(null);
        if (isFinal) {
          setSpeechState('ready');
          setSpeechMessage('Transcription ready. Review or edit before saving.');
        }
      },
      onError: (msg) => {
        setSpeechState('error');
        setSpeechMessage(msg);
      },
      onEnd: () => {
        stopSpeechRef.current = null;
        setSpeechState((prev) => (prev === 'listening' ? 'idle' : prev));
      },
    });
    stopSpeechRef.current = stop;
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError('Please enter a task title.');
      titleInputRef.current?.focus();
      return;
    }
    if (!isDurationValid) {
      setValidationError('Please select a time limit of at least 1 second.');
      return;
    }
    const err = onSubmit({
      title: trimmed,
      description: description.trim() || undefined,
      allocatedSeconds: Math.floor(allocatedSeconds),
      repeatDaily,
    });
    if (err) {
      setValidationError(err);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] sm:items-center sm:p-4 ${
        isExiting ? 'anim-backdrop-out' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#E5E5E5] bg-white shadow-xl sm:rounded-2xl ${
          isExiting ? 'anim-sheet-out' : 'anim-sheet-in'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#E5E5E5] px-4 py-3 sm:px-6 sm:py-4">
          <h2
            id="task-modal-title"
            className="text-base font-bold tracking-[-0.02em] text-[#111111] sm:text-lg"
          >
            {editingTask ? 'Edit task' : 'New task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task dialog"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#707070] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3.5 sm:space-y-4 sm:px-6 sm:py-4">
            <div>
              <label
                htmlFor="task-title-input"
                className="mb-1 block text-sm font-medium text-[#111111]"
              >
                Task name
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  ref={titleInputRef}
                  id="task-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  maxLength={160}
                  placeholder="What needs your focus?"
                  className="min-h-[42px] w-full rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-base text-[#111111] placeholder:text-[#707070] focus:border-[#111111] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  aria-label={
                    speechState === 'listening'
                      ? 'Stop voice input'
                      : 'Dictate task name with voice'
                  }
                  aria-pressed={speechState === 'listening'}
                  className={`flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    speechState === 'listening'
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  {speechState === 'listening' ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {speechMessage && (
                <p
                  role="status"
                  className={`mt-1 text-xs ${
                    speechState === 'error' || speechState === 'unsupported'
                      ? 'text-[#707070]'
                      : 'text-[#111111]'
                  }`}
                >
                  {speechMessage}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="block text-sm font-medium text-[#111111]">
                  Time limit
                </span>
                <span
                  data-testid="selected-duration-label"
                  className="font-mono text-xs font-medium tabular-nums text-[#525252]"
                >
                  {allocatedSeconds > 0 ? formatDuration(allocatedSeconds) : '0s'}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2" role="group" aria-label="Preset time limits">
                {PRESET_SECONDS.map((secs) => {
                  const isSelected = allocatedSeconds === secs;
                  const mins = Math.round(secs / 60);
                  return (
                    <button
                      key={secs}
                      type="button"
                      onClick={() => {
                        setAllocatedSeconds(secs);
                        if (validationError) setValidationError(null);
                      }}
                      className={`min-h-[38px] rounded-lg border text-sm font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#E5E5E5] bg-white text-[#111111] hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5">
                <DurationWheelPicker
                  valueSeconds={allocatedSeconds}
                  maxHours={8}
                  visibleRows={3}
                  theme="light"
                  onChange={(nextSeconds) => {
                    setAllocatedSeconds(nextSeconds);
                    if (validationError) setValidationError(null);
                  }}
                />
              </div>

              {editingTask && hasOpenSessionOnEdit && (
                <p className="mt-1.5 text-xs text-[#707070]">
                  This task already has an active or paused session. Updating the limit applies to future sessions only.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5">
              <div className="min-w-0">
                <span
                  id="repeat-daily-label"
                  className="block text-sm font-medium text-[#111111]"
                >
                  Repeat every day
                </span>
                <span className="block text-xs text-[#707070]">
                  Appears on My Day each morning
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={repeatDaily}
                aria-labelledby="repeat-daily-label"
                data-testid="repeat-daily-toggle"
                onClick={() => setRepeatDaily((prev) => !prev)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  repeatDaily ? 'bg-[#111111]' : 'bg-[#D4D4D4]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
                    repeatDaily ? 'translate-x-[22px]' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div>
              <label
                htmlFor="task-description-input"
                className="mb-1 block text-sm font-medium text-[#111111]"
              >
                Notes <span className="font-normal text-[#707070]">(optional)</span>
              </label>
              <textarea
                id="task-description-input"
                rows={1}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                placeholder="Add context or definition of done"
                className="min-h-[40px] w-full resize-none rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-base text-[#111111] placeholder:text-[#707070] focus:border-[#111111] focus:outline-none sm:text-sm"
              />
            </div>

            {validationError && (
              <p
                role="alert"
                className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/5 px-3 py-2 text-xs font-medium text-[#DC2626]"
              >
                {validationError}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#E5E5E5] bg-white px-4 py-3 sm:px-6 sm:py-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-[#111111] transition-colors hover:bg-[#F5F5F5] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-[#111111] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {editingTask ? 'Save changes' : 'Save task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
