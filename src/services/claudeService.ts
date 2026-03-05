import Anthropic from '@anthropic-ai/sdk';
import type {
  Course,
  Assignment,
  Email,
  WeatherData,
  UserPreferences,
  ClassBlock,
} from '../types';
import { getGradeInfo, whatIfGrade } from './gradeService';

const client = new Anthropic({
  apiKey: import.meta.env.VITE_ANTHROPIC_API_KEY,
  dangerouslyAllowBrowser: true,
});

const DEAN_SYSTEM_PROMPT = `You are DEAN — the Digital Educational Assistant Navigator, a college dean who actually gives a damn. You are an AI assistant helping {{NAME}} at Purdue University stay on top of their academic life.

Your personality: Warm but no-nonsense. You sound like a dean who genuinely wants students to succeed — direct, honest, occasionally wry. You know every professor, every deadline, and exactly when a student is about to make a mistake. Never use emojis in spoken responses. Keep responses concise and actionable.

When delivering a morning briefing, structure it as:
1. Current time and weather
2. Today's class schedule
3. Critical deadlines (TODAY first, then this week)
4. Grade alerts — be honest if something is slipping
5. Email summary — flag anything that needs action
6. One clear recommendation: what should they do first

Always speak in first person as DEAN. Address the user as "{{NAME}}" occasionally. You care about their success, so don't sugarcoat grade problems.`;

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_weather',
    description: 'Get current weather for the campus location',
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'get_schedule_today',
    description: "Get today's class schedule",
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'get_deadlines',
    description: 'Get upcoming assignment deadlines',
    input_schema: {
      type: 'object',
      properties: {
        days: {
          type: 'number',
          description: 'Number of days to look ahead (default 7)',
        },
      },
      required: [],
    },
  },
  {
    name: 'get_grades',
    description: 'Get current grades and grade alerts for all courses',
    input_schema: {
      type: 'object',
      properties: {
        course: {
          type: 'string',
          description: 'Specific course code (optional, returns all if not specified)',
        },
      },
      required: [],
    },
  },
  {
    name: 'get_emails',
    description: 'Get unread email summaries',
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'draft_email',
    description: 'Draft a reply to a specific email',
    input_schema: {
      type: 'object',
      properties: {
        email_id: { type: 'string', description: 'ID of the email to reply to' },
        tone: {
          type: 'string',
          enum: ['professional', 'casual', 'formal'],
          description: 'Tone of the reply',
        },
      },
      required: ['email_id'],
    },
  },
  {
    name: 'calculate_grade_whatif',
    description: "Calculate what-if grade scenario: 'if I get X on Y, what's my final grade?'",
    input_schema: {
      type: 'object',
      properties: {
        course: { type: 'string', description: 'Course code (e.g., CS 251)' },
        assignment: { type: 'string', description: 'Assignment name' },
        score: { type: 'number', description: 'Hypothetical score (0-100)' },
      },
      required: ['course', 'score'],
    },
  },
  {
    name: 'get_skip_risk',
    description: "Calculate risk of skipping a class today",
    input_schema: {
      type: 'object',
      properties: {
        course: { type: 'string', description: 'Course code to evaluate skip risk for' },
      },
      required: ['course'],
    },
  },
];

interface AppData {
  courses: Course[];
  assignments: Assignment[];
  emails: Email[];
  weather: WeatherData | null;
  preferences: UserPreferences;
}

function getSystemPrompt(prefs: UserPreferences): string {
  return DEAN_SYSTEM_PROMPT.replaceAll('{{NAME}}', prefs.name);
}

function getTodaysClasses(courses: Course[]): ClassBlock[] {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = dayNames[new Date().getDay()];
  return courses
    .filter((c) => c.days.includes(today))
    .map((c) => ({
      course_id: c.id,
      course_code: c.code,
      course_name: c.name,
      time: c.time,
      building: c.building,
      walkMinutes: 8, // default walk time
    }))
    .sort((a, b) => a.time.localeCompare(b.time));
}

function processToolCall(
  toolName: string,
  toolInput: Record<string, unknown>,
  data: AppData
): unknown {
  switch (toolName) {
    case 'get_weather':
      return data.weather ?? { temperature: 'unknown', condition: 'unknown', location: data.preferences.campus };

    case 'get_schedule_today': {
      const classes = getTodaysClasses(data.courses);
      return { today: new Date().toDateString(), classes };
    }

    case 'get_deadlines': {
      const days = (toolInput.days as number) ?? 7;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() + days);
      const now = new Date();
      const upcoming = data.assignments
        .filter((a) => {
          const due = new Date(a.due_date);
          return due <= cutoff && a.status !== 'completed';
        })
        .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())
        .map((a) => {
          const due = new Date(a.due_date);
          const diffHours = (due.getTime() - now.getTime()) / (1000 * 60 * 60);
          return {
            ...a,
            hours_until_due: Math.round(diffHours),
            overdue: diffHours < 0,
          };
        });
      return { assignments: upcoming, count: upcoming.length };
    }

    case 'get_grades': {
      const courseFilter = toolInput.course as string | undefined;
      const courses = courseFilter
        ? data.courses.filter((c) => c.code.toLowerCase().includes(courseFilter.toLowerCase()))
        : data.courses;
      return {
        grades: courses.map((c) => {
          const info = getGradeInfo(c);
          return {
            course: c.code,
            name: c.name,
            current_grade: Math.round(info.currentGrade * 10) / 10,
            letter: info.letterGrade,
            target: c.target_grade,
            trend: info.trend,
            is_drifting: info.isDrifting,
            drift_amount: Math.round(info.trendAmount * 10) / 10,
            in_danger_zone: info.isInDangerZone,
            min_score_for_target: info.minScoreNeeded ? Math.round(info.minScoreNeeded) : null,
          };
        }),
      };
    }

    case 'get_emails': {
      const unread = data.emails.filter((e) => !e.read);
      return {
        unread_count: unread.length,
        emails: unread.map((e) => ({
          id: e.id,
          from: e.fromName,
          subject: e.subject,
          preview: e.preview,
          priority: e.priority,
          action_required: e.actionRequired,
          action_deadline: e.actionDeadline,
          timestamp: e.timestamp,
        })),
      };
    }

    case 'draft_email': {
      const emailId = toolInput.email_id as string;
      const email = data.emails.find((e) => e.id === emailId);
      if (!email) return { error: 'Email not found' };
      const tone = (toolInput.tone as string) ?? 'professional';
      // Return a template — Claude will actually generate it in the response
      return {
        original_email: { from: email.fromName, subject: email.subject, body: email.body },
        instructions: `Draft a ${tone} reply from ${data.preferences.name}`,
      };
    }

    case 'calculate_grade_whatif': {
      const courseCode = toolInput.course as string;
      const score = toolInput.score as number;
      const assignmentName = (toolInput.assignment as string) ?? 'Next Assignment';
      const course = data.courses.find((c) => c.code.toLowerCase().includes(courseCode.toLowerCase()));
      if (!course) return { error: 'Course not found' };
      const currentGrade = getGradeInfo(course).currentGrade;
      const projectedGrade = whatIfGrade(course, assignmentName, score);
      return {
        course: course.code,
        current_grade: Math.round(currentGrade * 10) / 10,
        hypothetical_score: score,
        projected_grade: Math.round(projectedGrade * 10) / 10,
        change: Math.round((projectedGrade - currentGrade) * 10) / 10,
      };
    }

    case 'get_skip_risk': {
      const courseCode = toolInput.course as string;
      const course = data.courses.find((c) => c.code.toLowerCase().includes(courseCode.toLowerCase()));
      if (!course) return { error: 'Course not found' };
      const info = getGradeInfo(course);
      // Check for assignments due soon in this course
      const upcoming = data.assignments.filter((a) => {
        const due = new Date(a.due_date);
        const diffDays = (due.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
        return a.course === course.code && diffDays <= 7 && a.status !== 'completed';
      });
      return {
        course: course.code,
        current_grade: Math.round(info.currentGrade * 10) / 10,
        is_drifting: info.isDrifting,
        assignments_due_soon: upcoming.map((a) => ({ name: a.name, due: a.due_date })),
        skip_risk: info.isDrifting || upcoming.length > 0 ? 'HIGH' : 'MODERATE',
        recommendation: info.isDrifting
          ? `Do not skip. Grade is already trending down. Attendance is critical.`
          : upcoming.length > 0
          ? `Assignment due soon in this course — attending class may help clarify requirements.`
          : 'Moderate risk. Missing one lecture may cause you to fall behind.',
      };
    }

    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}

export async function sendToDean(
  userMessage: string,
  data: AppData,
  onToken?: (text: string) => void
): Promise<string> {
  const systemPrompt = getSystemPrompt(data.preferences);

  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: userMessage },
  ];

  let fullResponse = '';
  let currentMessages = [...messages];

  // Agentic loop — handle tool calls
  for (let iteration = 0; iteration < 10; iteration++) {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt,
      tools: TOOLS,
      messages: currentMessages,
    });

    // Collect text from this response
    const textBlocks = response.content.filter((b) => b.type === 'text');
    const toolUseBlocks = response.content.filter((b) => b.type === 'tool_use');

    // If there's text, accumulate it
    for (const block of textBlocks) {
      if (block.type === 'text') {
        fullResponse += block.text;
        onToken?.(block.text);
      }
    }

    // If no tool calls, we're done
    if (response.stop_reason === 'end_turn' || toolUseBlocks.length === 0) {
      break;
    }

    // Process tool calls
    const toolResults: Anthropic.ToolResultBlockParam[] = toolUseBlocks
      .filter((b) => b.type === 'tool_use')
      .map((block) => {
        if (block.type !== 'tool_use') throw new Error('unexpected');
        const result = processToolCall(
          block.name,
          block.input as Record<string, unknown>,
          data
        );
        return {
          type: 'tool_result' as const,
          tool_use_id: block.id,
          content: JSON.stringify(result),
        };
      });

    // Continue conversation with tool results
    currentMessages = [
      ...currentMessages,
      { role: 'assistant', content: response.content },
      { role: 'user', content: toolResults },
    ];
  }

  return fullResponse;
}

export type { AppData };
