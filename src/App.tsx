import { useState, useCallback, useRef } from 'react';
import type { Course, Assignment, Email, DeanState } from './types';
import { demoCourses, demoAssignments, demoEmails, demoWeather, demoPreferences } from './data/demoData';
import { getGradeInfo, getUrgencyColor, getUrgencyLabel, startByTime } from './services/gradeService';
import { sendToDean } from './services/claudeService';
import {
  startListening,
  stopListening,
  stopSpeaking,
  speak,
  parseVoiceCommand,
  commandToMessage,
  isSpeechRecognitionSupported,
} from './services/voiceService';

// ─── Deadline Radar Panel ─────────────────────────────────────────────────────

function DeadlinePanel({ assignments }: { assignments: Assignment[] }) {
  const sorted = [...assignments]
    .filter((a) => a.status !== 'completed')
    .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime());

  const formatDue = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true,
    });
  };

  return (
    <section aria-label="Deadline Radar">
      <h2 style={{ color: '#00b4d8', fontFamily: 'monospace', marginBottom: 12, fontSize: 14, letterSpacing: 2, textTransform: 'uppercase', margin: '0 0 12px' }}>
        Deadline Radar
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {sorted.length === 0 && (
          <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>No upcoming deadlines.</p>
        )}
        {sorted.map((a) => {
          const color = getUrgencyColor(a.due_date, a.status);
          const label = getUrgencyLabel(a.due_date, a.status);
          const startBy = startByTime(a.due_date, a.estimated_hours);
          const isOverdue = new Date(a.due_date) < new Date();
          return (
            <div
              key={a.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: 8,
                borderLeft: `3px solid ${color}`,
              }}
            >
              <span
                style={{
                  minWidth: 52,
                  fontFamily: 'monospace',
                  fontSize: 12,
                  fontWeight: 700,
                  color,
                  animation: isOverdue ? 'pulse 1s infinite' : undefined,
                }}
              >
                {label}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: '#e2e8f0' }}>{a.name}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  {a.course} &middot; {formatDue(a.due_date)}
                  {startBy && !isOverdue && (
                    <span style={{ color: '#94a3b8' }}> &middot; Start by: {startBy}</span>
                  )}
                </div>
                {a.notes && (
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 3, fontStyle: 'italic' }}>{a.notes}</div>
                )}
              </div>
              <div style={{ textAlign: 'right', fontSize: 11, color: '#475569' }}>
                <div>{a.type.replace('_', ' ')}</div>
                <div>{a.estimated_hours}h est.</div>
                <div style={{ color: a.weight >= 15 ? '#f97316' : '#64748b' }}>{a.weight}% of grade</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ─── Grade Panel ──────────────────────────────────────────────────────────────

function GradePanel({ courses }: { courses: Course[] }) {
  return (
    <section aria-label="Grades">
      <h2 style={{ color: '#00b4d8', fontFamily: 'monospace', fontSize: 14, letterSpacing: 2, textTransform: 'uppercase', margin: '0 0 12px' }}>
        Grade Tracker
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {courses.map((course) => {
          const info = getGradeInfo(course);
          const trendSymbol = info.trend === 'up' ? '↑' : info.trend === 'down' ? '↓↓' : '→';
          const trendColor = info.trend === 'up' ? '#22c55e' : info.trend === 'down' ? '#ef4444' : '#94a3b8';
          const gradeColor = info.currentGrade >= 90 ? '#22c55e' : info.currentGrade >= 80 ? '#00b4d8' : info.currentGrade >= 70 ? '#eab308' : '#ef4444';

          return (
            <div
              key={course.id}
              style={{
                padding: '12px 14px',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: 8,
                borderLeft: `3px solid ${info.isDrifting || info.isInDangerZone ? '#ef4444' : '#2e75b6'}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontWeight: 700, fontSize: 14, color: '#e2e8f0' }}>{course.code}</span>
                  <span style={{ color: '#64748b', fontSize: 12, marginLeft: 8 }}>{course.name}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 18, color: gradeColor }}>
                    {info.currentGrade.toFixed(1)}%
                  </span>
                  <span style={{ fontFamily: 'monospace', fontSize: 14, color: trendColor }}>{trendSymbol}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: 14, color: '#64748b' }}>{info.letterGrade}</span>
                </div>
              </div>

              <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {course.categories.map((cat) => {
                  const scores = cat.scores;
                  if (scores.length === 0) return (
                    <span key={cat.name} style={{ fontSize: 11, color: '#475569', padding: '2px 8px', background: 'rgba(255,255,255,0.03)', borderRadius: 4 }}>
                      {cat.name}: --
                    </span>
                  );
                  const avg = scores.reduce((s, r) => s + (r.score / r.max) * 100, 0) / scores.length;
                  return (
                    <span key={cat.name} style={{ fontSize: 11, color: '#94a3b8', padding: '2px 8px', background: 'rgba(255,255,255,0.03)', borderRadius: 4 }}>
                      {cat.name}: {avg.toFixed(0)}%
                    </span>
                  );
                })}
              </div>

              {info.isDrifting && (
                <div style={{ marginTop: 6, fontSize: 12, color: '#ef4444' }}>
                  Grade dropping {info.trendAmount.toFixed(1)}% — drift alert
                </div>
              )}
              {info.isInDangerZone && (
                <div style={{ marginTop: 6, fontSize: 12, color: '#f97316' }}>
                  Danger zone: mathematically difficult to reach {course.target_grade}
                </div>
              )}
              {!info.isInDangerZone && info.minScoreNeeded !== null && (
                <div style={{ marginTop: 4, fontSize: 11, color: '#64748b' }}>
                  Need {info.minScoreNeeded.toFixed(0)}% avg on remaining work to hit target {course.target_grade}
                </div>
              )}

              <div style={{ marginTop: 4, fontSize: 11, color: '#475569' }}>
                Target: {course.target_grade} &middot; {course.professor} &middot; {course.building}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ─── Email Panel ──────────────────────────────────────────────────────────────

function EmailPanel({ emails, onReply }: { emails: Email[]; onReply: (email: Email) => void }) {
  const unread = emails.filter((e) => !e.read);
  const priorityColor: Record<string, string> = {
    ACTION_REQUIRED: '#ef4444',
    FYI: '#64748b',
    SPAM: '#475569',
    PROFESSOR: '#00b4d8',
    FINANCIAL_AID: '#f97316',
  };
  const priorityLabel: Record<string, string> = {
    ACTION_REQUIRED: 'ACTION',
    FYI: 'FYI',
    SPAM: 'SPAM',
    PROFESSOR: 'PROF',
    FINANCIAL_AID: 'FIN AID',
  };

  return (
    <section aria-label="Email">
      <h2 style={{ color: '#00b4d8', fontFamily: 'monospace', fontSize: 14, letterSpacing: 2, textTransform: 'uppercase', margin: '0 0 12px' }}>
        Email ({unread.length} unread)
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {unread.length === 0 && (
          <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>All caught up.</p>
        )}
        {unread.map((email) => (
          <div
            key={email.id}
            style={{
              padding: '10px 14px',
              background: 'rgba(255,255,255,0.04)',
              borderRadius: 8,
              borderLeft: `3px solid ${priorityColor[email.priority] ?? '#64748b'}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 3 }}>
                  <span style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 700, color: priorityColor[email.priority], letterSpacing: 1 }}>
                    {priorityLabel[email.priority]}
                  </span>
                  <span style={{ fontWeight: 600, fontSize: 13, color: '#e2e8f0' }}>{email.fromName}</span>
                </div>
                <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 4 }}>{email.subject}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>{email.preview}</div>
                {email.actionRequired && (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#ef4444' }}>
                    Action: {email.actionRequired}
                    {email.actionDeadline && ` — by ${new Date(email.actionDeadline).toLocaleDateString()}`}
                  </div>
                )}
              </div>
              <button
                onClick={() => onReply(email)}
                style={{
                  marginLeft: 12,
                  padding: '4px 10px',
                  background: 'rgba(0,180,216,0.1)',
                  border: '1px solid rgba(0,180,216,0.3)',
                  borderRadius: 4,
                  color: '#00b4d8',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontFamily: 'monospace',
                  whiteSpace: 'nowrap',
                }}
              >
                Reply
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Schedule Panel ───────────────────────────────────────────────────────────

function SchedulePanel({ courses }: { courses: Course[] }) {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = dayNames[new Date().getDay()];

  const todayClasses = courses
    .filter((c) => c.days.includes(today))
    .sort((a, b) => a.time.localeCompare(b.time));

  return (
    <section aria-label="Today's Schedule">
      <h2 style={{ color: '#00b4d8', fontFamily: 'monospace', fontSize: 14, letterSpacing: 2, textTransform: 'uppercase', margin: '0 0 12px' }}>
        Today ({today}, {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})
      </h2>
      {todayClasses.length === 0 ? (
        <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>No classes today.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {todayClasses.map((c) => (
            <div
              key={c.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: 8,
                borderLeft: '3px solid #2e75b6',
              }}
            >
              <span style={{ fontFamily: 'monospace', fontSize: 14, fontWeight: 700, color: '#00b4d8', minWidth: 70 }}>
                {c.time}
              </span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, color: '#e2e8f0' }}>{c.code} — {c.name}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{c.building} &middot; {c.professor}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Email Draft Modal ────────────────────────────────────────────────────────

function EmailDraftModal({
  email,
  draft,
  isGenerating,
  onClose,
}: {
  email: Email;
  draft: string;
  isGenerating: boolean;
  onClose: () => void;
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.8)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#0f172a',
          border: '1px solid rgba(0,180,216,0.3)',
          borderRadius: 12,
          padding: 24,
          maxWidth: 600,
          width: '100%',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <h3 style={{ color: '#00b4d8', fontFamily: 'monospace', margin: 0 }}>Draft Reply</h3>
            <p style={{ color: '#64748b', fontSize: 12, margin: '4px 0 0' }}>
              To: {email.fromName} &middot; Re: {email.subject}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 20, cursor: 'pointer' }}
          >
            x
          </button>
        </div>

        {isGenerating ? (
          <div style={{ color: '#94a3b8', fontStyle: 'italic', padding: 20, textAlign: 'center' }}>
            DEAN is drafting your reply...
          </div>
        ) : (
          <div
            style={{
              background: 'rgba(255,255,255,0.04)',
              borderRadius: 8,
              padding: 16,
              color: '#e2e8f0',
              fontSize: 14,
              lineHeight: 1.7,
              whiteSpace: 'pre-wrap',
              fontFamily: 'Inter, sans-serif',
            }}
          >
            {draft}
          </div>
        )}

        <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px',
              background: 'transparent',
              border: '1px solid #334155',
              borderRadius: 6,
              color: '#94a3b8',
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            Discard
          </button>
          <button
            onClick={() => { navigator.clipboard.writeText(draft).catch(() => {}); }}
            style={{
              padding: '8px 16px',
              background: 'rgba(0,180,216,0.2)',
              border: '1px solid rgba(0,180,216,0.5)',
              borderRadius: 6,
              color: '#00b4d8',
              cursor: 'pointer',
              fontSize: 13,
              fontFamily: 'monospace',
            }}
          >
            Copy Draft
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Voice Waveform ───────────────────────────────────────────────────────────

function VoiceWaveform({ active }: { active: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 3, height: 32 }}>
      {Array.from({ length: 12 }, (_, i) => (
        <div
          key={i}
          style={{
            width: 3,
            borderRadius: 2,
            background: active ? '#00b4d8' : '#1e3a4a',
            height: active ? `${Math.sin(i * 0.8) * 40 + 50}%` : '20%',
            transition: 'height 0.3s ease, background 0.3s ease',
            animation: active ? `wave ${0.4 + i * 0.08}s ease-in-out infinite alternate` : undefined,
          }}
        />
      ))}
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [state, setState] = useState<DeanState>({
    courses: demoCourses,
    assignments: demoAssignments,
    emails: demoEmails,
    weather: demoWeather,
    preferences: demoPreferences,
    isListening: false,
    isSpeaking: false,
    currentTranscript: '',
    briefingText: '',
    lastCommand: '',
    isLoading: false,
    error: null,
    activePanel: 'home',
  });

  const [draftModal, setDraftModal] = useState<{ email: Email; draft: string; isGenerating: boolean } | null>(null);
  const responseRef = useRef('');
  const hasApiKey = !!import.meta.env.VITE_ANTHROPIC_API_KEY;

  const handleVoiceResult = useCallback(async (transcript: string) => {
    const cmd = parseVoiceCommand(transcript);
    const message = commandToMessage(cmd);

    setState((s) => ({
      ...s,
      lastCommand: transcript,
      currentTranscript: '',
      isLoading: true,
      error: null,
      briefingText: '',
    }));

    responseRef.current = '';

    const appData = {
      courses: demoCourses,
      assignments: demoAssignments,
      emails: demoEmails,
      weather: demoWeather,
      preferences: demoPreferences,
    };

    try {
      await sendToDean(message, appData, (token) => {
        responseRef.current += token;
        setState((s) => ({ ...s, briefingText: responseRef.current }));
      });

      setState((s) => ({ ...s, isLoading: false }));
      setState((s) => ({ ...s, isSpeaking: true }));
      speak(
        responseRef.current,
        undefined,
        () => setState((s) => ({ ...s, isSpeaking: false }))
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setState((s) => ({ ...s, isLoading: false, error: msg }));
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (state.isListening) {
      stopListening();
      setState((s) => ({ ...s, isListening: false, currentTranscript: '' }));
      return;
    }

    if (state.isSpeaking) {
      stopSpeaking();
      setState((s) => ({ ...s, isSpeaking: false }));
    }

    setState((s) => ({ ...s, isListening: true, currentTranscript: '', error: null }));

    startListening({
      onStart: () => setState((s) => ({ ...s, isListening: true })),
      onInterimResult: (text) => setState((s) => ({ ...s, currentTranscript: text })),
      onFinalResult: (text) => {
        setState((s) => ({ ...s, isListening: false }));
        handleVoiceResult(text);
      },
      onError: (err) => setState((s) => ({ ...s, isListening: false, error: err })),
      onEnd: () => setState((s) => ({ ...s, isListening: false })),
    });
  }, [state.isListening, state.isSpeaking, handleVoiceResult]);

  const handleQuickCommand = useCallback(async (message: string, label?: string) => {
    setState((s) => ({ ...s, isLoading: true, briefingText: '', error: null, lastCommand: label ?? message }));
    responseRef.current = '';

    const appData = {
      courses: demoCourses,
      assignments: demoAssignments,
      emails: demoEmails,
      weather: demoWeather,
      preferences: demoPreferences,
    };

    try {
      await sendToDean(message, appData, (token) => {
        responseRef.current += token;
        setState((s) => ({ ...s, briefingText: responseRef.current }));
      });

      setState((s) => ({ ...s, isLoading: false, isSpeaking: true }));
      speak(responseRef.current, undefined, () => setState((s) => ({ ...s, isSpeaking: false })));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setState((s) => ({ ...s, isLoading: false, error: msg }));
    }
  }, []);

  const handleReplyEmail = useCallback(async (email: Email) => {
    setDraftModal({ email, draft: '', isGenerating: true });

    const appData = {
      courses: demoCourses,
      assignments: demoAssignments,
      emails: demoEmails,
      weather: demoWeather,
      preferences: demoPreferences,
    };

    try {
      const message = `Draft a reply to the email from ${email.fromName} about "${email.subject}". Here's the original email:\n\n${email.body}\n\nWrite a polite, professional but natural college-student tone response. Just write the email body, no subject line needed.`;
      const draft = await sendToDean(message, appData);
      setDraftModal({ email, draft, isGenerating: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate draft';
      setDraftModal({ email, draft: `Error: ${msg}`, isGenerating: false });
    }
  }, []);

  const quickCommands = [
    {
      label: 'Brief Me',
      msg: "Give me my full morning briefing. Use the get_weather, get_schedule_today, get_deadlines, get_grades, and get_emails tools to gather all context. Then deliver a cohesive morning briefing as DEAN would.",
    },
    {
      label: "What's Due",
      msg: "Use get_deadlines to see what's due this week. Give me a concise urgent summary sorted by deadline.",
    },
    {
      label: 'My Grades',
      msg: "Use get_grades to get all my grades. Flag any drift alerts or danger zones. Give me actionable advice.",
    },
    {
      label: 'Emails',
      msg: "Use get_emails to read my unread emails. Summarize each one and flag anything action-required.",
    },
    {
      label: 'Plan Week',
      msg: "Use get_deadlines to see my assignments. Then suggest a study schedule for this week, prioritizing by urgency and estimated hours needed.",
    },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#0a0e1a', color: '#e2e8f0', fontFamily: 'Inter, system-ui, sans-serif', padding: 20 }}>
      <style>{`
        @keyframes wave {
          from { transform: scaleY(0.4); }
          to { transform: scaleY(1); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        * { box-sizing: border-box; }
        button { transition: opacity 0.2s; }
        button:hover:not(:disabled) { opacity: 0.8; }
      `}</style>

      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, borderBottom: '1px solid rgba(0,180,216,0.2)', paddingBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 12, height: 12, borderRadius: '50%',
            background: state.isListening ? '#ef4444' : state.isSpeaking ? '#22c55e' : '#00b4d8',
            boxShadow: `0 0 8px ${state.isListening ? '#ef4444' : state.isSpeaking ? '#22c55e' : '#00b4d8'}`,
            animation: state.isListening || state.isSpeaking ? 'pulse 1s infinite' : undefined,
          }} />
          <h1 style={{ margin: 0, fontSize: 18, fontFamily: 'monospace', letterSpacing: 3, color: '#00b4d8', fontWeight: 700 }}>
            D.E.A.N.
          </h1>
          <span style={{ fontSize: 11, color: '#475569', fontFamily: 'monospace' }}>
            Digital Educational Assistant Navigator
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: '#64748b' }}>
          {state.weather && (
            <span style={{ fontFamily: 'monospace', fontSize: 12 }}>
              {state.weather.temperature}°F &middot; {state.weather.condition} &middot; {state.weather.location}
            </span>
          )}
          <span style={{ color: hasApiKey ? '#22c55e' : '#ef4444', fontSize: 11, fontFamily: 'monospace' }}>
            {hasApiKey ? 'ONLINE' : 'NO API KEY'}
          </span>
        </div>
      </header>

      {/* API key warning */}
      {!hasApiKey && (
        <div style={{ marginBottom: 16, padding: 12, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, fontSize: 13, color: '#fca5a5' }}>
          Set <code style={{ fontFamily: 'monospace', background: 'rgba(239,68,68,0.2)', padding: '1px 4px', borderRadius: 3 }}>VITE_ANTHROPIC_API_KEY=sk-ant-...</code> in a <code>.env</code> file at the project root and restart the dev server.
        </div>
      )}

      {/* Voice Interface */}
      <div style={{ marginBottom: 24, padding: 20, background: 'rgba(0,180,216,0.05)', border: '1px solid rgba(0,180,216,0.2)', borderRadius: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {/* Mic button */}
          <button
            onClick={toggleListening}
            disabled={!isSpeechRecognitionSupported() || state.isLoading}
            style={{
              width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
              border: `2px solid ${state.isListening ? '#ef4444' : '#00b4d8'}`,
              background: state.isListening ? 'rgba(239,68,68,0.15)' : 'rgba(0,180,216,0.1)',
              color: state.isListening ? '#ef4444' : '#00b4d8',
              fontSize: 22, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: (!isSpeechRecognitionSupported() || state.isLoading) ? 0.5 : 1,
            }}
            title={isSpeechRecognitionSupported() ? 'Click to speak' : 'Speech recognition not available (use Chrome)'}
          >
            {state.isListening ? '■' : '🎙'}
          </button>

          <VoiceWaveform active={state.isListening || state.isSpeaking} />

          {/* Status text */}
          <div style={{ flex: 1 }}>
            {state.isListening && (
              <div style={{ fontFamily: 'monospace', fontSize: 13, color: '#ef4444', animation: 'pulse 1s infinite' }}>
                Listening...{state.currentTranscript && <span style={{ color: '#94a3b8' }}> "{state.currentTranscript}"</span>}
              </div>
            )}
            {state.isLoading && (
              <div style={{ fontFamily: 'monospace', fontSize: 13, color: '#00b4d8' }}>
                DEAN is thinking<span style={{ animation: 'pulse 0.8s infinite' }}>...</span>
              </div>
            )}
            {state.isSpeaking && !state.isLoading && (
              <div style={{ fontFamily: 'monospace', fontSize: 13, color: '#22c55e', animation: 'pulse 1.5s infinite' }}>
                Speaking...
              </div>
            )}
            {!state.isListening && !state.isLoading && !state.isSpeaking && state.lastCommand && (
              <div style={{ fontSize: 13, color: '#64748b' }}>
                Last: <span style={{ color: '#94a3b8' }}>"{state.lastCommand}"</span>
              </div>
            )}
            {!state.isListening && !state.isLoading && !state.isSpeaking && !state.lastCommand && (
              <div style={{ fontSize: 13, color: '#475569', fontStyle: 'italic' }}>
                Say "Dean, brief me" or click a command below
              </div>
            )}
          </div>

          {state.isSpeaking && (
            <button
              onClick={() => { stopSpeaking(); setState((s) => ({ ...s, isSpeaking: false })); }}
              style={{ padding: '6px 12px', background: 'transparent', border: '1px solid #475569', borderRadius: 6, color: '#94a3b8', cursor: 'pointer', fontSize: 12 }}
            >
              Stop
            </button>
          )}
        </div>

        {/* DEAN response */}
        {(state.briefingText || state.isLoading) && (
          <div style={{
            marginTop: 20,
            borderRadius: 12,
            overflow: 'hidden',
            border: '1px solid rgba(0,180,216,0.2)',
            background: 'linear-gradient(135deg, rgba(0,180,216,0.06) 0%, rgba(46,117,182,0.04) 100%)',
          }}>
            {/* Response header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 16px',
              borderBottom: '1px solid rgba(0,180,216,0.12)',
              background: 'rgba(0,180,216,0.05)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%',
                  background: 'linear-gradient(135deg, #00b4d8, #2e75b6)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 12, fontWeight: 700, color: '#fff', fontFamily: 'monospace',
                  boxShadow: '0 0 10px rgba(0,180,216,0.4)',
                }}>D</div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#00b4d8', fontFamily: 'monospace', letterSpacing: 1 }}>DEAN</div>
                  <div style={{ fontSize: 10, color: '#475569', fontFamily: 'monospace' }}>Digital Educational Assistant Navigator</div>
                </div>
              </div>
              {state.isSpeaking && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {[0.4, 0.7, 1, 0.7, 0.4].map((h, i) => (
                    <div key={i} style={{
                      width: 2, borderRadius: 1, background: '#22c55e',
                      height: `${h * 16}px`,
                      animation: `wave ${0.5 + i * 0.1}s ease-in-out infinite alternate`,
                    }} />
                  ))}
                  <span style={{ fontSize: 10, color: '#22c55e', fontFamily: 'monospace', marginLeft: 4 }}>speaking</span>
                </div>
              )}
              {state.briefingText && !state.isSpeaking && (
                <button
                  onClick={() => navigator.clipboard.writeText(state.briefingText).catch(() => {})}
                  style={{
                    padding: '3px 10px',
                    background: 'transparent',
                    border: '1px solid rgba(0,180,216,0.25)',
                    borderRadius: 4,
                    color: '#475569',
                    cursor: 'pointer',
                    fontSize: 10,
                    fontFamily: 'monospace',
                    letterSpacing: 0.5,
                  }}
                >
                  COPY
                </button>
              )}
            </div>

            {/* Response body */}
            <div style={{ padding: '16px 20px', maxHeight: 360, overflowY: 'auto' }}>
              {state.isLoading && !state.briefingText ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{
                      width: 7, height: 7, borderRadius: '50%',
                      background: '#00b4d8',
                      animation: `pulse 1s ease-in-out ${i * 0.2}s infinite`,
                    }} />
                  ))}
                  <span style={{ color: '#475569', fontSize: 13, fontFamily: 'monospace', marginLeft: 4 }}>thinking...</span>
                </div>
              ) : (
                <div style={{
                  fontSize: 14.5,
                  color: '#cbd5e1',
                  lineHeight: 1.9,
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'Inter, sans-serif',
                  letterSpacing: 0.1,
                }}>
                  {state.briefingText}
                  {state.isLoading && (
                    <span style={{
                      display: 'inline-block',
                      width: 2, height: 16,
                      background: '#00b4d8',
                      marginLeft: 2,
                      verticalAlign: 'text-bottom',
                      animation: 'pulse 0.8s step-end infinite',
                    }} />
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {state.error && (
          <div style={{ marginTop: 12, padding: 10, background: 'rgba(239,68,68,0.1)', borderRadius: 6, fontSize: 13, color: '#fca5a5' }}>
            Error: {state.error}
          </div>
        )}

        {/* Quick Commands */}
        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {quickCommands.map(({ label, msg }) => (
            <button
              key={label}
              onClick={() => handleQuickCommand(msg, label)}
              disabled={state.isLoading || !hasApiKey}
              style={{
                padding: '6px 14px',
                background: 'rgba(0,180,216,0.08)',
                border: '1px solid rgba(0,180,216,0.25)',
                borderRadius: 6,
                color: '#00b4d8',
                cursor: 'pointer',
                fontSize: 12,
                fontFamily: 'monospace',
                letterSpacing: 0.5,
                opacity: (state.isLoading || !hasApiKey) ? 0.4 : 1,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Dashboard Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 24 }}>
        <SchedulePanel courses={state.courses} />
        <DeadlinePanel assignments={state.assignments} />
        <GradePanel courses={state.courses} />
        <EmailPanel emails={state.emails} onReply={handleReplyEmail} />
      </div>

      {/* Email Draft Modal */}
      {draftModal && (
        <EmailDraftModal
          email={draftModal.email}
          draft={draftModal.draft}
          isGenerating={draftModal.isGenerating}
          onClose={() => setDraftModal(null)}
        />
      )}
    </div>
  );
}
