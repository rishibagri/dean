import type { Course, Assignment, Email, WeatherData, UserPreferences } from '../types';

// Today is Thursday, March 5, 2026
const TODAY = '2026-03-05';

export const demoPreferences: UserPreferences = {
  name: 'Jordan',
  campus: 'Purdue University, West Lafayette, IN',
  wakeUpTime: '08:00',
  location: { lat: 40.4237, lon: -86.9212 },
};

export const demoWeather: WeatherData = {
  temperature: 42,
  condition: 'Partly cloudy',
  location: 'West Lafayette, IN',
};

export const demoCourses: Course[] = [
  {
    id: 'cs251',
    name: 'Data Structures',
    code: 'CS 251',
    time: '9:30 AM',
    days: ['Mon', 'Wed', 'Fri'],
    building: 'Lawson Computer Science',
    professor: 'Prof. Johnson',
    target_grade: 'A',
    categories: [
      {
        name: 'Homework',
        weight: 0.40,
        scores: [
          { name: 'HW1', score: 92, max: 100 },
          { name: 'HW2', score: 88, max: 100 },
          { name: 'HW3', score: 79, max: 100 },
        ],
      },
      {
        name: 'Exams',
        weight: 0.40,
        scores: [
          { name: 'Midterm 1', score: 84, max: 100 },
        ],
      },
      {
        name: 'Labs',
        weight: 0.20,
        scores: [
          { name: 'Lab 1', score: 95, max: 100 },
          { name: 'Lab 2', score: 90, max: 100 },
          { name: 'Lab 3', score: 88, max: 100 },
        ],
      },
    ],
  },
  {
    id: 'math266',
    name: 'Ordinary Differential Equations',
    code: 'MATH 266',
    time: '11:30 AM',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    building: 'Mathematical Sciences',
    professor: 'Prof. Kim',
    target_grade: 'B',
    categories: [
      {
        name: 'Homework',
        weight: 0.30,
        scores: [
          { name: 'HW1', score: 85, max: 100 },
          { name: 'HW2', score: 72, max: 100 },
          { name: 'HW3', score: 68, max: 100 },
        ],
      },
      {
        name: 'Quizzes',
        weight: 0.30,
        scores: [
          { name: 'Quiz 1', score: 80, max: 100 },
          { name: 'Quiz 2', score: 74, max: 100 },
          { name: 'Quiz 3', score: 71, max: 100 },
        ],
      },
      {
        name: 'Exams',
        weight: 0.40,
        scores: [
          { name: 'Midterm 1', score: 76, max: 100 },
        ],
      },
    ],
  },
  {
    id: 'phys172',
    name: 'Modern Mechanics',
    code: 'PHYS 172',
    time: '2:30 PM',
    days: ['Mon', 'Wed', 'Fri'],
    building: 'Physics Building (Elliott)',
    professor: 'Prof. Martinez',
    target_grade: 'A',
    categories: [
      {
        name: 'Homework',
        weight: 0.25,
        scores: [
          { name: 'HW1', score: 94, max: 100 },
          { name: 'HW2', score: 91, max: 100 },
          { name: 'HW3', score: 89, max: 100 },
        ],
      },
      {
        name: 'Labs',
        weight: 0.25,
        scores: [
          { name: 'Lab 1', score: 96, max: 100 },
          { name: 'Lab 2', score: 93, max: 100 },
        ],
      },
      {
        name: 'Exams',
        weight: 0.50,
        scores: [
          { name: 'Midterm 1', score: 88, max: 100 },
        ],
      },
    ],
  },
];

export const demoAssignments: Assignment[] = [
  {
    id: 'cs251-hw4',
    course: 'CS 251',
    name: 'HW4: Binary Trees',
    due_date: `${TODAY}T23:59:00`,
    weight: 5,
    type: 'problem_set',
    estimated_hours: 2.5,
    status: 'in_progress',
    notes: 'Complete problems 1-8. Need to finish graph traversal section.',
  },
  {
    id: 'math301-essay',
    course: 'MATH 266',
    name: 'Application Essay: DE in Engineering',
    due_date: '2026-03-07T23:59:00',
    weight: 8,
    type: 'essay',
    estimated_hours: 4,
    status: 'not_started',
    notes: '3-5 pages on real-world differential equation applications',
  },
  {
    id: 'phys172-lab4',
    course: 'PHYS 172',
    name: 'Lab 4: Momentum Conservation',
    due_date: '2026-03-06T11:59:00',
    weight: 4,
    type: 'lab',
    estimated_hours: 1.5,
    status: 'not_started',
    notes: 'Lab report due before tomorrow noon',
  },
  {
    id: 'cs251-midterm2',
    course: 'CS 251',
    name: 'Midterm 2',
    due_date: '2026-03-12T09:30:00',
    weight: 20,
    type: 'exam',
    estimated_hours: 8,
    status: 'not_started',
    notes: 'Covers binary trees, heaps, graphs',
  },
  {
    id: 'math301-midterm2',
    course: 'MATH 266',
    name: 'Midterm 2',
    due_date: '2026-03-11T11:30:00',
    weight: 20,
    type: 'exam',
    estimated_hours: 10,
    status: 'not_started',
    notes: 'Office hours: today 3 PM with Prof. Kim',
  },
  {
    id: 'phys172-project',
    course: 'PHYS 172',
    name: 'Lab Project: Collision Analysis',
    due_date: '2026-03-20T23:59:00',
    weight: 15,
    type: 'project',
    estimated_hours: 12,
    status: 'not_started',
    notes: 'Group project, need to coordinate with team',
  },
];

export const demoEmails: Email[] = [
  {
    id: 'email1',
    from: 'kim@purdue.edu',
    fromName: 'Prof. Kim',
    subject: 'RE: Project Topic Confirmation',
    preview: 'Please confirm your project topic for MATH 301 by this Friday...',
    body: `Dear Alex,

I wanted to follow up on the project topic selection. Please confirm your chosen topic for the MATH 301 application project by this Friday, March 7th.

If you have any questions about appropriate topics, my office hours are today (Thursday) at 3:00 PM in Math Sciences Room 208.

Best regards,
Prof. Kim`,
    timestamp: '2026-03-05T07:30:00',
    priority: 'ACTION_REQUIRED',
    actionRequired: 'Confirm project topic',
    actionDeadline: '2026-03-07',
    read: false,
  },
  {
    id: 'email2',
    from: 'registrar@purdue.edu',
    fromName: 'Purdue Registrar',
    subject: 'Summer 2026 Registration Opens March 15',
    preview: 'Registration for Summer 2026 courses opens on March 15th for your class...',
    body: `Dear Student,

Registration for Summer 2026 courses opens on March 15, 2026 for juniors and seniors. Please meet with your advisor before your registration window.

Visit the Purdue Registration portal to view available courses.

Purdue Registrar's Office`,
    timestamp: '2026-03-04T09:00:00',
    priority: 'FYI',
    read: false,
  },
  {
    id: 'email3',
    from: 'cs251-ta@purdue.edu',
    fromName: 'CS 251 Teaching Team',
    subject: 'HW4 Clarification: Problem 6',
    preview: 'Several students asked about Problem 6. The balanced BST should...',
    body: `Hi everyone,

Several students asked about Problem 6 on HW4. To clarify: the balanced BST insertion should maintain the AVL property after each insertion. You do NOT need to implement deletion for this assignment.

The autograder tests are provided in the starter code.

Good luck!
CS 251 Teaching Team`,
    timestamp: '2026-03-05T08:15:00',
    priority: 'ACTION_REQUIRED',
    actionRequired: 'Review clarification for HW4 Problem 6',
    read: false,
  },
  {
    id: 'email4',
    from: 'purdue-engineering@lists.purdue.edu',
    fromName: 'Purdue Engineering',
    subject: 'Engineering Club Meeting Tonight',
    preview: 'IEEE club meeting tonight at 7 PM in MSEE 239...',
    body: 'IEEE club meeting tonight at 7 PM in MSEE 239. Pizza will be provided.',
    timestamp: '2026-03-05T06:00:00',
    priority: 'FYI',
    read: false,
  },
];
