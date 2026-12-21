export type SpeechState = 'idle' | 'listening' | 'processing' | 'ready' | 'error' | 'unsupported';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechConstructor() !== null;
}

export function startSpeechCapture(callbacks: {
  onListening: () => void;
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): (() => void) | null {
  const Ctor = getSpeechConstructor();
  if (!Ctor) {
    callbacks.onError('Voice input is not supported in this browser. You can type your task instead.');
    return null;
  }

  try {
    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';

    recognition.onstart = () => {
      callbacks.onListening();
    };

    recognition.onresult = (event) => {
      let combined = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result && result[0]) {
          combined += result[0].transcript;
        }
        if (result && result.isFinal) {
          isFinal = true;
        }
      }
      const cleaned = combined.trim();
      if (cleaned) {
        callbacks.onTranscript(cleaned, isFinal);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        callbacks.onError('Microphone permission was denied. Type your task title below.');
      } else if (event.error === 'no-speech') {
        callbacks.onError('No speech detected. Try again or type your task.');
      } else if (event.error === 'audio-capture') {
        callbacks.onError('No microphone detected. Type your task title below.');
      } else if (event.error !== 'aborted') {
        callbacks.onError('Voice recognition could not complete. Type your task title below.');
      }
    };

    recognition.onend = () => {
      callbacks.onEnd();
    };

    recognition.start();
    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if recognition already ended
      }
    };
  } catch {
    callbacks.onError('Could not start voice input. Type your task title below.');
    return null;
  }
}
