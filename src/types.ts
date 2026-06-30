export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TaskCategory = "bill" | "email" | "message" | "essay" | "form" | "interview" | "meeting" | "gym" | "errand" | "chore" | "willpower" | "study" | "other";
export type TaskType = "DONE_FOR_YOU" | "PHYSICAL_PREP" | "COACH_MODE" | "PHYSICAL" | "WILLPOWER";
export type PrepStatus = "PENDING" | "PREPPING" | "READY" | "FAILED";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "SNOOZED" | "OVERDUE";
export type Intensity = "GENTLE" | "AGGRESSIVE";

export interface PrepSection {
  heading: string;
  type: string;
  content: string;
}

export interface Commitment {
  id: string;
  title: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
}

export interface Break {
  id: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
  durationMinutes: number;
}

export interface Task {
  id: string;
  title: string;
  category: TaskCategory;
  type: TaskType;
  priorityLevel: PriorityLevel;
  deadline: string | null; // ISO Date
  estimatedEffortMinutes: number;
  scheduledTime: string | null; // ISO Date
  alertLeadTimeMinutes: number;
  intensity: Intensity;
  details: Record<string, string>;
  preppedArtifact?: string;
  preppedSections?: PrepSection[];
  whatClutchDid?: string;
  oneTapActionLabel?: string;
  leaveByTime?: string | null; // ISO Date
  prepStatus: PrepStatus;
  prepError?: string;
  status: TaskStatus;
  snoozeCount: number;
  createdAt: string; // ISO Date
  calendarEventId?: string;
  orgCategory?: string; // e.g. "Work", "Personal", "Urgent"
  planReason?: string;
  tags?: string[];
  startedAt?: number;
}

export type HabitFrequency = "DAILY" | "WEEKDAYS" | "WEEKLY_COUNT";

export interface Habit {
  id: string;
  name: string;
  icon: string; // Emoji
  frequency: HabitFrequency;
  weekdays?: number[]; // 0-6 (Sun-Sat), only if frequency is WEEKDAYS
  timesPerWeek?: number; // Only if frequency is WEEKLY_COUNT
  targetTime?: string | null; // "HH:MM" format or null
  linkToAlerts: boolean;
  streak: number;
  bestStreak: number;
  history: Record<string, boolean>; // YYYY-MM-DD -> true
  streakResetDate?: string | null; // Last reset ISO date or null (for the red warning cue)
  linkedGoalId?: string | null;
  createdAt: string; // ISO date
  isDemo?: boolean;
}

export interface Milestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  deadline: string; // YYYY-MM-DD
  targetValue?: number; // Numeric target if metric
  currentValue?: number; // Numeric current progress if metric
  milestones: Milestone[];
  linkedTasks: string[]; // Task IDs linked to this goal
  linkedHabits: string[]; // Habit IDs linked to this goal
  createdAt: string; // ISO date
  isDemo?: boolean;
}

