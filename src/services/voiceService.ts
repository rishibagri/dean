// Web Speech API types
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionResult {
  readonly length: number;
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: ((event: Event) => void) | null;
  onstart: ((event: Event) => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

export function isSpeechRecognitionSupported(): boolean {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function createSpeechRecognition(): SpeechRecognition | null {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return null;
  const recognition = new SpeechRec();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
  return recognition;
}

export interface VoiceCallback {
  onInterimResult: (text: string) => void;
  onFinalResult: (text: string) => void;
  onError: (error: string) => void;
  onStart: () => void;
  onEnd: () => void;
}

let activeRecognition: SpeechRecognition | null = null;

export function startListening(callbacks: VoiceCallback): void {
  if (activeRecognition) {
    activeRecognition.abort();
    activeRecognition = null;
  }

  const recognition = createSpeechRecognition();
  if (!recognition) {
    callbacks.onError('Speech recognition not supported in this browser. Please use Chrome.');
    return;
  }

  activeRecognition = recognition;

  recognition.onstart = () => callbacks.onStart();

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    let interimText = '';
    let finalText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) {
        finalText += result[0].transcript;
      } else {
        interimText += result[0].transcript;
      }
    }

    if (interimText) callbacks.onInterimResult(interimText);
    if (finalText) callbacks.onFinalResult(finalText);
  };

  recognition.onerror = (event: Event) => {
    const err = (event as ErrorEvent).message ?? 'Speech recognition error';
    callbacks.onError(err);
    activeRecognition = null;
  };

  recognition.onend = () => {
    callbacks.onEnd();
    activeRecognition = null;
  };

  recognition.start();
}

export function stopListening(): void {
  if (activeRecognition) {
    activeRecognition.stop();
    activeRecognition = null;
  }
}

// Voice output via SpeechSynthesis

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.name.includes('Daniel')) ??
    voices.find((v) => v.name.includes('Alex')) ??
    voices.find((v) => v.name.includes('Google UK English Male')) ??
    voices.find((v) => v.name.includes('Microsoft David')) ??
    voices.find((v) => v.lang.startsWith('en') && !v.name.toLowerCase().includes('female')) ??
    voices[0] ??
    null
  );
}

function doSpeak(text: string, onStart?: () => void, onEnd?: () => void): void {
  const cleanText = text
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/#{1,6}\s/g, '')
    .replace(/`/g, '')
    .replace(/\n\n/g, '. ')
    .replace(/\n/g, ' ')
    .trim();

  if (!cleanText) { onEnd?.(); return; }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.rate = 1.0;
  utterance.pitch = 0.9;
  utterance.volume = 1.0;

  const voice = pickVoice();
  if (voice) utterance.voice = voice;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = (e) => {
    // 'interrupted' fires when cancel() is called deliberately — not a real error
    if ((e as SpeechSynthesisErrorEvent).error !== 'interrupted') onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
}

export function speak(
  text: string,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (!window.speechSynthesis) { onEnd?.(); return; }

  // Always cancel any in-flight speech first
  window.speechSynthesis.cancel();

  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    // Voices already loaded — small delay to let cancel() settle in Chrome
    setTimeout(() => doSpeak(text, onStart, onEnd), 100);
  } else {
    // Voices not yet loaded — wait for the voiceschanged event
    window.speechSynthesis.addEventListener(
      'voiceschanged',
      () => setTimeout(() => doSpeak(text, onStart, onEnd), 100),
      { once: true }
    );
  }
}

export function stopSpeaking(): void {
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export function isSpeaking(): boolean {
  return window.speechSynthesis?.speaking ?? false;
}

// Parse voice commands
export interface ParsedCommand {
  type:
    | 'brief_me'
    | 'whats_due'
    | 'grade_report'
    | 'read_emails'
    | 'reply_to'
    | 'skip_risk'
    | 'plan_week'
    | 'what_if'
    | 'unknown';
  rawText: string;
  course?: string;
  person?: string;
  score?: number;
  assignment?: string;
}

export function parseVoiceCommand(transcript: string): ParsedCommand {
  const text = transcript.toLowerCase().trim();

  // "dean, brief me" / "brief me"
  if (text.includes('brief me') || text.includes('morning briefing') || text.includes('good morning')) {
    return { type: 'brief_me', rawText: transcript };
  }

  // "what's due this week" / "deadlines"
  if (text.includes("what's due") || text.includes('whats due') || text.includes('deadline') || text.includes('due this week')) {
    return { type: 'whats_due', rawText: transcript };
  }

  // "how am i doing in CS 251" / "my grade in math"
  if (text.includes('how am i doing') || text.includes('my grade') || text.includes('grades in')) {
    const courseMatch = text.match(/\b(cs|math|phys|physics)\s*\d+/i);
    return { type: 'grade_report', rawText: transcript, course: courseMatch?.[0] };
  }

  // "read my emails" / "check my emails"
  if (text.includes('email') && (text.includes('read') || text.includes('check') || text.includes('emails'))) {
    return { type: 'read_emails', rawText: transcript };
  }

  // "reply to professor kim" / "reply to prof smith"
  if (text.includes('reply to') || text.includes('respond to')) {
    const personMatch = text.match(/(?:reply to|respond to)\s+(?:prof(?:essor)?\s+)?(.+)/i);
    return { type: 'reply_to', rawText: transcript, person: personMatch?.[1]?.trim() };
  }

  // "can I skip CS 251 today"
  if (text.includes('skip')) {
    const courseMatch = text.match(/\b(cs|math|phys|physics)\s*\d+/i);
    return { type: 'skip_risk', rawText: transcript, course: courseMatch?.[0] };
  }

  // "plan my week"
  if (text.includes('plan') && text.includes('week')) {
    return { type: 'plan_week', rawText: transcript };
  }

  // "what if I get 80 on the midterm"
  if (text.includes('what if') || text.includes('if i get')) {
    const scoreMatch = text.match(/\b(\d+)\b/);
    const courseMatch = text.match(/\b(cs|math|phys|physics)\s*\d+/i);
    const assignmentMatch = text.match(/(?:on|in)\s+(?:the\s+)?(.+?)(?:\s+in|\s+for|$)/i);
    return {
      type: 'what_if',
      rawText: transcript,
      score: scoreMatch ? parseInt(scoreMatch[1]) : undefined,
      course: courseMatch?.[0],
      assignment: assignmentMatch?.[1],
    };
  }

  return { type: 'unknown', rawText: transcript };
}

export function commandToMessage(cmd: ParsedCommand): string {
  switch (cmd.type) {
    case 'brief_me':
      return 'Give me my full morning briefing. Use the tools to get weather, today\'s schedule, upcoming deadlines, grade alerts, and email summary. Deliver it as DEAN would — direct, honest, actionable.';
    case 'whats_due':
      return 'What assignments are due this week? Get the deadlines and give me a quick summary sorted by urgency.';
    case 'grade_report':
      return cmd.course
        ? `How am I doing in ${cmd.course}? Get my current grade, trend, and what I need to hit my target.`
        : 'Give me a summary of all my grades. Flag any courses where I\'m drifting or in the danger zone.';
    case 'read_emails':
      return 'Read my unread emails and summarize them. Highlight anything action-required with deadlines.';
    case 'reply_to':
      return `Draft a reply to the email from ${cmd.person ?? 'them'}. Find the most relevant email and write a professional but natural college-student response.`;
    case 'skip_risk':
      return cmd.course
        ? `Should I skip ${cmd.course} today? Calculate the skip risk and give me a recommendation.`
        : 'Should I skip any of my classes today? Calculate skip risk for each class I have today.';
    case 'plan_week':
      return 'Help me plan my week. Look at my deadlines and suggest when I should work on each assignment based on urgency and estimated hours.';
    case 'what_if':
      return cmd.score !== undefined
        ? `What if I get a ${cmd.score} on ${cmd.assignment ?? 'my next assignment'}${cmd.course ? ` in ${cmd.course}` : ''}? Calculate what my final grade would be.`
        : cmd.rawText;
    default:
      return cmd.rawText;
  }
}
