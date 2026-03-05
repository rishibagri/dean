import type { Course, GradeCategory, GradeInfo, TargetGrade } from '../types';

const TARGET_GRADE_MINIMUMS: Record<TargetGrade, number> = {
  A: 90,
  B: 80,
  C: 70,
};

function categoryAverage(category: GradeCategory): number | null {
  if (category.scores.length === 0) return null;
  const total = category.scores.reduce((sum, s) => sum + (s.score / s.max) * 100, 0);
  return total / category.scores.length;
}

export function calculateCurrentGrade(course: Course): number {
  let totalWeight = 0;
  let weightedScore = 0;

  for (const cat of course.categories) {
    const avg = categoryAverage(cat);
    if (avg !== null) {
      weightedScore += avg * cat.weight;
      totalWeight += cat.weight;
    }
  }

  if (totalWeight === 0) return 0;
  return weightedScore / totalWeight;
}

function letterGrade(pct: number): string {
  if (pct >= 93) return 'A';
  if (pct >= 90) return 'A-';
  if (pct >= 87) return 'B+';
  if (pct >= 83) return 'B';
  if (pct >= 80) return 'B-';
  if (pct >= 77) return 'C+';
  if (pct >= 73) return 'C';
  if (pct >= 70) return 'C-';
  if (pct >= 67) return 'D+';
  if (pct >= 60) return 'D';
  return 'F';
}

// Detect drift: if rolling average of last 3 assignments dropped >5%
function detectDrift(course: Course): { isDrifting: boolean; trendAmount: number } {
  // Collect all individual scores in order
  const allScores: number[] = [];
  for (const cat of course.categories) {
    for (const s of cat.scores) {
      allScores.push((s.score / s.max) * 100);
    }
  }

  if (allScores.length < 4) return { isDrifting: false, trendAmount: 0 };

  const last3 = allScores.slice(-3);
  const prev3 = allScores.slice(-6, -3);

  if (prev3.length === 0) return { isDrifting: false, trendAmount: 0 };

  const lastAvg = last3.reduce((a, b) => a + b, 0) / last3.length;
  const prevAvg = prev3.reduce((a, b) => a + b, 0) / prev3.length;
  const drop = prevAvg - lastAvg;

  return {
    isDrifting: drop > 5,
    trendAmount: drop,
  };
}

function detectTrend(course: Course): 'up' | 'down' | 'stable' {
  const allScores: number[] = [];
  for (const cat of course.categories) {
    for (const s of cat.scores) {
      allScores.push((s.score / s.max) * 100);
    }
  }
  if (allScores.length < 2) return 'stable';
  const last = allScores[allScores.length - 1];
  const prev = allScores[allScores.length - 2];
  if (last - prev > 3) return 'up';
  if (prev - last > 3) return 'down';
  return 'stable';
}

// Calculate minimum score needed on remaining work to hit target grade
function minScoreForTarget(course: Course): number | null {
  const targetPct = TARGET_GRADE_MINIMUMS[course.target_grade];
  let earnedWeighted = 0;
  let remainingWeight = 0;
  let coveredWeight = 0;

  for (const cat of course.categories) {
    const avg = categoryAverage(cat);
    if (avg !== null) {
      earnedWeighted += avg * cat.weight;
      coveredWeight += cat.weight;
    } else {
      remainingWeight += cat.weight;
    }
  }

  if (remainingWeight === 0) return null;

  // targetPct = earnedWeighted + minScore * remainingWeight
  const needed = (targetPct - earnedWeighted) / remainingWeight;
  return Math.min(Math.max(needed, 0), 100);
}

export function getGradeInfo(course: Course): GradeInfo {
  const current = calculateCurrentGrade(course);
  const drift = detectDrift(course);
  const trend = detectTrend(course);
  const minScore = minScoreForTarget(course);
  return {
    course,
    currentGrade: current,
    projectedGrade: current, // simplified — same as current for now
    letterGrade: letterGrade(current),
    trend,
    trendAmount: drift.trendAmount,
    isDrifting: drift.isDrifting,
    isInDangerZone: minScore !== null && minScore > 100,
    minScoreNeeded: minScore,
  };
}

export function whatIfGrade(
  course: Course,
  assignmentName: string,
  hypotheticalScore: number,
  maxScore: number = 100
): number {
  // Find the category this assignment likely belongs to, or add to first empty category
  let modified = false;
  const modifiedCourse: Course = {
    ...course,
    categories: course.categories.map((cat) => {
      if (!modified && cat.scores.length === 0) {
        modified = true;
        return {
          ...cat,
          scores: [{ name: assignmentName, score: hypotheticalScore, max: maxScore }],
        };
      }
      return cat;
    }),
  };

  if (!modified) {
    // Add to exams category if available
    modifiedCourse.categories = course.categories.map((cat) => {
      if (!modified && cat.name.toLowerCase().includes('exam')) {
        modified = true;
        return {
          ...cat,
          scores: [...cat.scores, { name: assignmentName, score: hypotheticalScore, max: maxScore }],
        };
      }
      return cat;
    });
  }

  return calculateCurrentGrade(modifiedCourse);
}

// Given urgency for deadline radar
export function getUrgencyColor(dueDateStr: string, status: string): string {
  if (status === 'completed') return '#22c55e'; // green
  const now = new Date();
  const due = new Date(dueDateStr);
  const diffMs = due.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffMs < 0) return '#ef4444'; // overdue - red (flashing)
  if (diffHours <= 24) return '#ef4444'; // today - red
  if (diffHours <= 72) return '#f97316'; // 3 days - orange
  if (diffHours <= 168) return '#eab308'; // 7 days - yellow
  return '#22c55e'; // later - green
}

export function getUrgencyLabel(dueDateStr: string, status: string): string {
  if (status === 'completed') return 'Done';
  const now = new Date();
  const due = new Date(dueDateStr);
  const diffMs = due.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.ceil(diffHours / 24);

  if (diffMs < 0) return 'OVERDUE';
  if (diffHours <= 24) return 'Today';
  if (diffDays <= 3) return `${diffDays}d`;
  if (diffDays <= 7) return `${diffDays}d`;
  return `${diffDays}d`;
}

// When should student start working?
export function startByTime(dueDateStr: string, estimatedHours: number): string | null {
  const due = new Date(dueDateStr);
  const startBy = new Date(due.getTime() - estimatedHours * 60 * 60 * 1000);
  const now = new Date();
  if (startBy < now) return 'Now';

  const diffHours = (startBy.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (diffHours < 1) return 'Very soon';

  return startBy.toLocaleString('en-US', {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}
