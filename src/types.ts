// Assignment types
export type AssignmentType = 'essay' | 'problem_set' | 'project' | 'quiz' | 'exam' | 'lab' | 'reading';
export type AssignmentStatus = 'not_started' | 'in_progress' | 'completed';
export type UrgencyLevel = 'overdue' | 'today' | 'soon' | 'upcoming' | 'later';
export type TargetGrade = 'A' | 'B' | 'C';

export interface Assignment {
  id: string;
  course: string;
  name: string;
  due_date: string; // ISO datetime
  weight: number; // percentage of final grade
  type: AssignmentType;
  estimated_hours: number;
  status: AssignmentStatus;
  notes?: string;
}

export interface GradeScore {
  name: string;
  score: number;
  max: number;
}

export interface GradeCategory {
  name: string;
  weight: number; // 0-1
  scores: GradeScore[];
}

export interface Course {
  id: string;
  name: string;
  code: string;
  time: string; // e.g. "9:30 AM"
  days: string[]; // e.g. ['Mon', 'Wed', 'Fri']
  building: string;
  professor: string;
  target_grade: TargetGrade;
  categories: GradeCategory[];
}

export interface ClassBlock {
  course_id: string;
  course_code: string;
  course_name: string;
  time: string;
  building: string;
  walkMinutes: number;
}

export interface Email {
  id: string;
  from: string;
  fromName: string;
  subject: string;
  preview: string;
  body: string;
  timestamp: string;
  priority: 'ACTION_REQUIRED' | 'FYI' | 'SPAM' | 'PROFESSOR' | 'FINANCIAL_AID';
  actionRequired?: string;
  actionDeadline?: string;
  read: boolean;
}

export interface WeatherData {
  temperature: number;
  condition: string;
  location: string;
}

export interface UserPreferences {
  name: string;
  campus: string;
  wakeUpTime: string;
  location: { lat: number; lon: number };
}

// Grade calculation helpers
export interface GradeInfo {
  course: Course;
  currentGrade: number;
  projectedGrade: number;
  letterGrade: string;
  trend: 'up' | 'down' | 'stable';
  trendAmount: number;
  isDrifting: boolean; // dropped >5% in last 3 assignments
  isInDangerZone: boolean; // mathematically can't hit target
  minScoreNeeded: number | null; // min score on remaining assignments for target
}

export interface DeanState {
  courses: Course[];
  assignments: Assignment[];
  emails: Email[];
  weather: WeatherData | null;
  preferences: UserPreferences;
  isListening: boolean;
  isSpeaking: boolean;
  currentTranscript: string;
  briefingText: string;
  lastCommand: string;
  isLoading: boolean;
  error: string | null;
  activePanel: 'home' | 'deadlines' | 'grades' | 'email' | 'schedule';
}

export interface ToolResult {
  tool: string;
  result: unknown;
}

// Claude tool definitions
export type ToolName =
  | 'get_weather'
  | 'get_schedule_today'
  | 'get_deadlines'
  | 'get_grades'
  | 'get_emails'
  | 'draft_email'
  | 'get_calendar'
  | 'calculate_grade_whatif'
  | 'get_skip_risk';
