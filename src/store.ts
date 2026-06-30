import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Task, Intensity, Commitment, Break, Habit, Goal } from './types';

// Safe storage wrapper that falls back to memory if localStorage is blocked
const createSafeStorage = () => {
  try {
    const testKey = '__storage_test__';
    window.localStorage.setItem(testKey, testKey);
    window.localStorage.removeItem(testKey);
    return createJSONStorage(() => window.localStorage);
  } catch (e) {
    console.warn('localStorage is blocked or unavailable. Falling back to in-memory storage.', e);
    const memoryStore = new Map<string, string>();
    const inMemoryStorage = {
      getItem: (name: string) => memoryStore.get(name) || null,
      setItem: (name: string, value: string) => { memoryStore.set(name, value); },
      removeItem: (name: string) => { memoryStore.delete(name); },
    };
    return createJSONStorage(() => inMemoryStorage);
  }
};

interface AppState {
  tasks: Task[];
  commitments: Commitment[];
  breaks: Break[];
  habits: Habit[];
  goals: Goal[];
  isCalendarConnected: boolean;
  hasCompletedOnboarding: boolean;
  notificationsEnabled: boolean;
  alarmNotificationsEnabled: boolean;
  streak: number;
  soundsEnabled: boolean;
  voiceResponsesEnabled: boolean;
  darkMode: boolean;
  privacyMode: boolean;
  conservativeMode: boolean;
  dndMode: boolean;
  use24HourClock: boolean;
  extraNotes: string;
  defaultAlertLeadTimeMinutes: number;
  defaultIntensity: Intensity;
  deferredPrompt: any;
  focusLockTask: Task | null;
  demoCaptureOpen: boolean;
  voiceAssistantOpen: boolean;
  demoWalkthroughStep: number | null;
  isSearchOpen: boolean;
  setDeferredPrompt: (prompt: any) => void;
  setCalendarConnected: (connected: boolean) => void;
  completeOnboarding: () => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setAlarmNotificationsEnabled: (enabled: boolean) => void;
  setSoundsEnabled: (enabled: boolean) => void;
  setVoiceResponsesEnabled: (enabled: boolean) => void;
  setDarkMode: (enabled: boolean) => void;
  setVoiceAssistantOpen: (open: boolean) => void;
  setPrivacyMode: (enabled: boolean) => void;
  setConservativeMode: (enabled: boolean) => void;
  setDndMode: (enabled: boolean) => void;
  setUse24HourClock: (enabled: boolean) => void;
  setExtraNotes: (notes: string) => void;
  setDefaultAlertLeadTimeMinutes: (minutes: number) => void;
  setDefaultIntensity: (intensity: Intensity) => void;
  addTask: (task: Task) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  addCommitment: (commitment: Commitment) => void;
  updateCommitment: (id: string, updates: Partial<Commitment>) => void;
  deleteCommitment: (id: string) => void;
  setBreaks: (breaks: Break[]) => void;
  addHabit: (habit: Habit) => void;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabitToday: (id: string, dateStr: string) => void;
  addGoal: (goal: Goal) => void;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;
  seedDemoData: () => void;
  resetDemoData: () => void;
  clearAllTasks: () => void;
  fillRandomDemoTasks: () => void;
  fillPremadeDayPlanner: () => void;
  incrementStreak: () => void;
  resetOnboarding: () => void;
  setFocusLockTask: (task: Task | null) => void;
  setDemoCaptureOpen: (open: boolean) => void;
  setDemoWalkthroughStep: (step: number | null) => void;
  setSearchOpen: (open: boolean) => void;
  activeStreakToast: {
    id: string;
    habitName: string;
    habitIcon: string;
    streak: number;
  } | null;
  setActiveStreakToast: (toast: { id: string; habitName: string; habitIcon: string; streak: number; } | null) => void;
}

function getDemoHabits(): Habit[] {
  const getPastDateStr = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().split('T')[0];
  };

  return [
    {
      id: 'demo-habit-1',
      name: 'Drink 3L Water',
      icon: 'hydration',
      frequency: 'DAILY',
      targetTime: '08:00',
      linkToAlerts: true,
      streak: 5,
      bestStreak: 8,
      history: {
        [getPastDateStr(1)]: true,
        [getPastDateStr(2)]: true,
        [getPastDateStr(3)]: true,
        [getPastDateStr(4)]: true,
        [getPastDateStr(5)]: true,
      },
      createdAt: new Date().toISOString(),
      isDemo: true
    },
    {
      id: 'demo-habit-2',
      name: 'Morning Gym',
      icon: 'fitness',
      frequency: 'WEEKDAYS',
      targetTime: '07:00',
      linkToAlerts: true,
      streak: 3,
      bestStreak: 4,
      history: {
        [getPastDateStr(1)]: true,
        [getPastDateStr(2)]: true,
        [getPastDateStr(3)]: true,
      },
      linkedGoalId: 'demo-goal-1',
      createdAt: new Date().toISOString(),
      isDemo: true
    },
    {
      id: 'demo-habit-3',
      name: 'Deep Coding Session',
      icon: 'coding',
      frequency: 'DAILY',
      targetTime: '09:30',
      linkToAlerts: false,
      streak: 12,
      bestStreak: 12,
      history: {
        [getPastDateStr(1)]: true,
        [getPastDateStr(2)]: true,
        [getPastDateStr(3)]: true,
        [getPastDateStr(4)]: true,
        [getPastDateStr(5)]: true,
        [getPastDateStr(6)]: true,
        [getPastDateStr(7)]: true,
        [getPastDateStr(8)]: true,
        [getPastDateStr(9)]: true,
        [getPastDateStr(10)]: true,
        [getPastDateStr(11)]: true,
        [getPastDateStr(12)]: true,
      },
      linkedGoalId: 'demo-goal-2',
      createdAt: new Date().toISOString(),
      isDemo: true
    },
    {
      id: 'demo-habit-4',
      name: 'Read 10 Pages',
      icon: 'reading',
      frequency: 'DAILY',
      targetTime: '22:00',
      linkToAlerts: false,
      streak: 0,
      bestStreak: 15,
      streakResetDate: new Date().toISOString(),
      history: {
        [getPastDateStr(2)]: true,
        [getPastDateStr(3)]: true,
        [getPastDateStr(4)]: true,
      },
      createdAt: new Date().toISOString(),
      isDemo: true
    }
  ];
}

function getDemoGoals(): Goal[] {
  return [
    {
      id: 'demo-goal-1',
      title: 'Fitness Peak & Strength',
      description: 'Be in the absolute best shape of my life by end of quarter.',
      deadline: '2026-09-30',
      targetValue: 100,
      currentValue: 60,
      milestones: [
        { id: 'm1', title: 'Lift 100kg Bench Press', completed: true },
        { id: 'm2', title: 'Achieve 12% body fat', completed: false },
        { id: 'm3', title: 'Run a 5k under 22 mins', completed: false },
      ],
      linkedTasks: [],
      linkedHabits: ['demo-habit-2'],
      createdAt: new Date().toISOString(),
      isDemo: true
    },
    {
      id: 'demo-goal-2',
      title: 'Launch Clutch App v1.0',
      description: 'Ship the initial release of Clutch to production with high stability.',
      deadline: '2026-07-20',
      milestones: [
        { id: 'gm1', title: 'Complete full-scale readiness audit', completed: true },
        { id: 'gm2', title: 'Implement goal & habit tracker', completed: true },
        { id: 'gm3', title: 'Beta test with 50 daily users', completed: false },
        { id: 'gm4', title: 'Deploy production stack to Cloud Run', completed: false }
      ],
      linkedTasks: ['demo-premade-2'],
      linkedHabits: ['demo-habit-3'],
      createdAt: new Date().toISOString(),
      isDemo: true
    }
  ];
}

function getDemoTasks(): Task[] {
  const now = Date.now();
  return [
    // PART 1 - TODAY / IMMINENT
    {
      id: 'demo-1',
      title: 'Pay electricity bill',
      category: 'bill',
      type: 'DONE_FOR_YOU',
      priorityLevel: 'URGENT',
      deadline: new Date(now - 2 * 60 * 60 * 1000).toISOString(), // overdue 2 hrs ago
      estimatedEffortMinutes: 5,
      scheduledTime: new Date(now + 10 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 15,
      intensity: 'AGGRESSIVE',
      details: { amount: '₹2,340', payee: 'BESCOM', link: 'https://pay.bescom.in/' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Heads Up', type: 'info', content: 'This bill is already overdue. Pay immediately to avoid late fees or disconnection.' },
        { heading: 'Payment Details', type: 'info', content: 'Amount due: **₹2,340**\nBiller: BESCOM' },
        { heading: 'Payment Link', type: 'links', content: '[Pay on BESCOM portal](https://pay.bescom.in/)' }
      ],
      whatClutchDid: 'Extracted amount & found payment link',
      oneTapActionLabel: 'Pay ₹2,340',
      preppedArtifact: 'Extracted amount: ₹2,340. Found payment link.'
    },
    {
      id: 'demo-2',
      title: 'Email Prof. Rao for extension',
      category: 'email',
      type: 'DONE_FOR_YOU',
      priorityLevel: 'HIGH',
      deadline: new Date(now + 3 * 60 * 60 * 1000).toISOString(), // 3 hrs from now
      estimatedEffortMinutes: 10,
      scheduledTime: new Date(now + 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 30,
      intensity: 'GENTLE',
      details: { recipient: 'Prof. Rao', subject: 'Project Extension Request' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Good to Know', type: 'info', content: 'Professor Rao usually takes 24 hours to respond. Send this as soon as possible.' },
        { heading: 'Drafted Email', type: 'draft', content: 'Dear Prof. Rao,\n\nI am writing to request a brief extension for the upcoming project deadline. Due to unexpected circumstances, I require an additional 2 days to ensure the quality of my submission meets your standards.\n\nThank you for your understanding.\n\nBest regards,\n[Your Name]' }
      ],
      whatClutchDid: 'Drafted professional email',
      oneTapActionLabel: 'Send Email',
      preppedArtifact: 'Drafted professional email.'
    },
    {
      id: 'demo-3',
      title: 'History essay – French Revolution',
      category: 'essay',
      type: 'COACH_MODE',
      priorityLevel: 'HIGH',
      deadline: new Date(now + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
      estimatedEffortMinutes: 120,
      scheduledTime: new Date(now + 4 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 60,
      intensity: 'GENTLE',
      details: { topic: 'French Revolution' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Key Concepts', type: 'info', content: '*   Estates-General and social inequality\n*   Storming of the Bastille\n*   Reign of Terror' },
        { heading: 'Outline', type: 'outline', content: '1.  **Introduction**: Causes of the revolution\n2.  **Body Paragraph 1**: Economic crisis and taxation\n3.  **Body Paragraph 2**: Enlightenment ideas\n4.  **Conclusion**: Lasting impacts on modern democracy' },
        { heading: 'Sources', type: 'links', content: '[Crash Course European History](https://www.youtube.com/watch?v=5vKGU3aEGss)\n[Britannica: French Revolution](https://www.britannica.com/event/French-Revolution)' }
      ],
      whatClutchDid: 'Built outline & gathered sources',
      oneTapActionLabel: 'Start Writing',
      preppedArtifact: 'Built outline & gathered sources'
    },
    {
      id: 'demo-4',
      title: 'Frontend interview – Acme',
      category: 'interview',
      type: 'COACH_MODE',
      priorityLevel: 'URGENT',
      deadline: new Date(now + 30 * 60 * 60 * 1000).toISOString(), // Tomorrow 3pm approx
      estimatedEffortMinutes: 60,
      scheduledTime: new Date(now + 28 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 60,
      intensity: 'AGGRESSIVE',
      leaveByTime: new Date(now + 29.5 * 60 * 60 * 1000).toISOString(),
      details: { company: 'Acme Corp', role: 'Frontend Engineer' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Heads Up', type: 'info', content: 'Don\'t forget to leave at least 30 minutes before the interview time to commute.' },
        { heading: 'Company Research', type: 'info', content: 'Acme focuses on highly performant web applications and accessibility. Their stack heavily features React and Tailwind.' },
        { heading: 'Practice Questions', type: 'outline', content: '1.  Explain the virtual DOM.\n2.  How do you manage complex state in React?\n3.  Describe your approach to building accessible components.' },
        { heading: 'Questions to Ask', type: 'info', content: '*   How does the engineering team balance technical debt with new features?\n*   What does the onboarding process look like?' }
      ],
      whatClutchDid: 'Prepared research & questions',
      oneTapActionLabel: 'Review Prep',
      preppedArtifact: 'Prepared research & questions'
    },
    {
      id: 'demo-5',
      title: 'Gym – leg day',
      category: 'gym',
      type: 'PHYSICAL',
      priorityLevel: 'MEDIUM',
      deadline: new Date(now + 8 * 60 * 60 * 1000).toISOString(), // Today 6pm approx
      estimatedEffortMinutes: 60,
      scheduledTime: new Date(now + 7.5 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 45,
      intensity: 'GENTLE',
      details: { workout: 'Legs' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Tiny First Step', type: 'info', content: 'Just put on your gym shoes and pack your water bottle.' },
        { heading: 'Suggested Routine', type: 'outline', content: '1.  Warm-up: 5 mins stationary bike\n2.  Squats: 4 sets of 8-10 reps\n3.  Leg Press: 3 sets of 10-12 reps\n4.  Calf Raises: 3 sets of 15 reps' }
      ],
      whatClutchDid: 'Planned routine',
      oneTapActionLabel: 'Start Workout',
      preppedArtifact: 'Planned routine'
    },
    {
      id: 'demo-6',
      title: 'Team standup',
      category: 'meeting',
      type: 'PHYSICAL',
      priorityLevel: 'HIGH',
      deadline: new Date(now + 1 * 60 * 60 * 1000).toISOString(), // 1 hr
      estimatedEffortMinutes: 30,
      scheduledTime: new Date(now + 0.5 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 5,
      intensity: 'GENTLE',
      details: { link: 'https://meet.google.com/abc-defg-hij' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Agenda', type: 'outline', content: '*   Yesterday\'s progress\n*   Today\'s focus\n*   Any blockers' },
        { heading: 'Meeting Link', type: 'links', content: '[Join Google Meet](https://meet.google.com/abc-defg-hij)' }
      ],
      whatClutchDid: 'Extracted link & agenda',
      oneTapActionLabel: 'Join Meet',
      preppedArtifact: 'Extracted link & agenda'
    },
    {
      id: 'demo-7',
      title: 'Walk the dog',
      category: 'willpower',
      type: 'WILLPOWER',
      priorityLevel: 'MEDIUM',
      deadline: new Date(now + 4 * 60 * 60 * 1000).toISOString(), // Evening
      estimatedEffortMinutes: 20,
      scheduledTime: new Date(now + 3.5 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 15,
      intensity: 'GENTLE',
      details: {},
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Tiny First Step', type: 'info', content: 'Grab the leash and call the dog over.' },
        { heading: 'Nudge', type: 'info', content: 'It\'s good for both of you! Get some fresh air.' }
      ],
      whatClutchDid: 'Prepared gentle nudge',
      oneTapActionLabel: 'Start Walk',
      preppedArtifact: 'Prepared gentle nudge'
    },
    {
      id: 'demo-8',
      title: 'Submit scholarship form',
      category: 'form',
      type: 'DONE_FOR_YOU',
      priorityLevel: 'HIGH',
      deadline: new Date(now + 48 * 60 * 60 * 1000).toISOString(), // 2 days
      estimatedEffortMinutes: 45,
      scheduledTime: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 60,
      intensity: 'GENTLE',
      details: {},
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'What\'s Needed', type: 'outline', content: '1.  Transcripts\n2.  Letter of Recommendation\n3.  Personal Statement (500 words)' },
        { heading: 'Form Link', type: 'links', content: '[Open Scholarship Portal](https://example.com/scholarship)' }
      ],
      whatClutchDid: 'Organized requirements',
      oneTapActionLabel: 'Open Form',
      preppedArtifact: 'Organized requirements'
    },
    
    // PART 2 - UPCOMING TASKS
    {
      id: 'demo-9',
      title: 'Dentist appointment',
      category: 'errand',
      type: 'PHYSICAL',
      priorityLevel: 'HIGH',
      deadline: new Date(now + 3 * 24 * 60 * 60 * 1000).toISOString(), // in 3 days
      estimatedEffortMinutes: 60,
      scheduledTime: new Date(now + 3 * 24 * 60 * 60 * 1000 - 30 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 120,
      intensity: 'GENTLE',
      leaveByTime: new Date(now + 3 * 24 * 60 * 60 * 1000 - 60 * 60 * 1000).toISOString(),
      details: { location: '123 Main St, Dental Clinic' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Heads Up', type: 'info', content: 'Leave by 30 minutes before appointment to account for traffic.' },
        { heading: 'What to Bring', type: 'outline', content: '- Dental Insurance Card\n- Copay method' }
      ],
      whatClutchDid: 'Prepared clinic details',
      oneTapActionLabel: 'View Map',
      preppedArtifact: 'Prepared clinic details'
    },
    {
      id: 'demo-10',
      title: 'Biology exam revision',
      category: 'study',
      type: 'COACH_MODE',
      priorityLevel: 'URGENT',
      deadline: new Date(now + 4 * 24 * 60 * 60 * 1000).toISOString(), // in 4 days
      estimatedEffortMinutes: 180,
      scheduledTime: new Date(now + 3 * 24 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 60,
      intensity: 'AGGRESSIVE',
      details: { topic: 'Cell Division & Genetics' },
      prepStatus: 'READY',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString(),
      preppedSections: [
        { heading: 'Study Strategy', type: 'info', content: 'Break this down into 3 Pomodoro sessions of 60 mins each.' },
        { heading: 'Topics to Cover', type: 'outline', content: '1. Mitosis phases\n2. Meiosis phases\n3. Mendelian genetics\n4. Punnett squares' }
      ],
      whatClutchDid: 'Created study plan',
      oneTapActionLabel: 'Start Studying',
      preppedArtifact: 'Created study plan'
    },
    {
      id: 'demo-11',
      title: 'Pay rent',
      category: 'bill',
      type: 'DONE_FOR_YOU',
      priorityLevel: 'URGENT',
      deadline: new Date(now + 6 * 24 * 60 * 60 * 1000).toISOString(), // in 6 days
      estimatedEffortMinutes: 5,
      scheduledTime: new Date(now + 5 * 24 * 60 * 60 * 1000).toISOString(),
      alertLeadTimeMinutes: 60,
      intensity: 'AGGRESSIVE',
      details: { amount: '$1,500' },
      prepStatus: 'PENDING',
      status: 'TODO',
      snoozeCount: 0,
      createdAt: new Date(now).toISOString()
    }
  ];
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      tasks: [],
      commitments: [],
      breaks: [],
      habits: [],
      goals: [],
      isCalendarConnected: false,
      hasCompletedOnboarding: false,
      notificationsEnabled: false,
      alarmNotificationsEnabled: false,
      streak: 12,
      soundsEnabled: true,
      voiceResponsesEnabled: true,
      darkMode: true,
      privacyMode: false,
      conservativeMode: false,
      dndMode: false,
      use24HourClock: false,
      extraNotes: '',
      defaultAlertLeadTimeMinutes: 60,
      defaultIntensity: 'GENTLE',
      focusLockTask: null,
      demoCaptureOpen: false,
      voiceAssistantOpen: false,
      demoWalkthroughStep: null,
      isSearchOpen: false,
      deferredPrompt: null,
      activeStreakToast: null,
      setActiveStreakToast: (toast) => set({ activeStreakToast: toast }),
      setDeferredPrompt: (prompt) => set({ deferredPrompt: prompt }),
      setCalendarConnected: (connected) => set({ isCalendarConnected: connected }),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
      setAlarmNotificationsEnabled: (enabled) => set({ alarmNotificationsEnabled: enabled }),
      setSoundsEnabled: (enabled) => set({ soundsEnabled: enabled }),
      setVoiceResponsesEnabled: (enabled) => set({ voiceResponsesEnabled: enabled }),
      setDarkMode: (enabled) => set({ darkMode: enabled }),
      setVoiceAssistantOpen: (open) => set({ voiceAssistantOpen: open }),
      setPrivacyMode: (enabled) => set({ privacyMode: enabled }),
      setConservativeMode: (enabled) => set({ conservativeMode: enabled }),
      setDndMode: (enabled) => set({ dndMode: enabled }),
      setUse24HourClock: (enabled) => set({ use24HourClock: enabled }),
      setExtraNotes: (notes) => set({ extraNotes: notes }),
      setDefaultAlertLeadTimeMinutes: (minutes) => set({ defaultAlertLeadTimeMinutes: minutes }),
      setDefaultIntensity: (intensity) => set({ defaultIntensity: intensity }),
      addTask: (task) => set((state) => ({ tasks: [...state.tasks, task] })),
      updateTask: (id, updates) => set((state) => {
        let newStreak = state.streak;
        if (updates.status === 'DONE' && state.tasks.find(t => t.id === id)?.status !== 'DONE') {
           newStreak++;
         }
        return {
          tasks: state.tasks.map(t => t.id === id ? { ...t, ...updates } : t),
          streak: newStreak
        };
      }),
      deleteTask: (id) => set((state) => ({
        tasks: state.tasks.filter(t => t.id !== id)
      })),
      addCommitment: (commitment) => set((state) => ({
        commitments: [...state.commitments, commitment]
      })),
      updateCommitment: (id, updates) => set((state) => ({
        commitments: state.commitments.map(c => c.id === id ? { ...c, ...updates } : c)
      })),
      deleteCommitment: (id) => set((state) => ({
        commitments: state.commitments.filter(c => c.id !== id)
      })),
      setBreaks: (breaks) => set({ breaks }),
      addHabit: (habit) => set((state) => ({ habits: [...state.habits, habit] })),
      updateHabit: (id, updates) => set((state) => ({
        habits: state.habits.map(h => h.id === id ? { ...h, ...updates } : h)
      })),
      deleteHabit: (id) => set((state) => ({
        habits: state.habits.filter(h => h.id !== id)
      })),
      toggleHabitToday: (id, dateStr) => set((state) => {
        let toastToSet = null as any;
        const updatedHabits = state.habits.map(h => {
          if (h.id !== id) return h;
          const completed = !!h.history[dateStr];
          const newHistory = { ...h.history };
          if (completed) {
            delete newHistory[dateStr];
          } else {
            newHistory[dateStr] = true;
          }
          
          let currentStreak = 0;
          const today = new Date(dateStr);
          const checkDate = new Date(today);
          let checkStr = checkDate.toISOString().split('T')[0];
          
          while (newHistory[checkStr]) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1);
            checkStr = checkDate.toISOString().split('T')[0];
          }
          
          if (!newHistory[dateStr]) {
            const yesterday = new Date(today);
            yesterday.setDate(yesterday.getDate() - 1);
            let yesterdayStr = yesterday.toISOString().split('T')[0];
            while (newHistory[yesterdayStr]) {
              currentStreak++;
              yesterday.setDate(yesterday.getDate() - 1);
              yesterdayStr = yesterday.toISOString().split('T')[0];
            }
          }
          
          const bestStreak = Math.max(h.bestStreak, currentStreak);
          let streakResetDate = h.streakResetDate;
          if (completed && currentStreak === 0) {
            streakResetDate = new Date().toISOString();
          }

          // Trigger streak toast on completing the habit at a milestone streak
          const milestones = [3, 5, 7, 10, 14, 21, 30, 50, 100, 365];
          const isMilestone = currentStreak > 0 && (
            milestones.includes(currentStreak) ||
            currentStreak % 7 === 0 ||
            currentStreak % 30 === 0
          );

          if (!completed && isMilestone) {
            toastToSet = {
              id: `streak-toast-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
              habitName: h.name,
              habitIcon: h.icon,
              streak: currentStreak
            };
          }
          
          return {
            ...h,
            history: newHistory,
            streak: currentStreak,
            bestStreak,
            streakResetDate
          };
        });

        return {
          habits: updatedHabits,
          ...(toastToSet ? { activeStreakToast: toastToSet } : {})
        };
      }),
      addGoal: (goal) => set((state) => ({ goals: [...state.goals, goal] })),
      updateGoal: (id, updates) => set((state) => ({
        goals: state.goals.map(g => g.id === id ? { ...g, ...updates } : g)
      })),
      deleteGoal: (id) => set((state) => ({
        goals: state.goals.filter(g => g.id !== id)
      })),
      toggleMilestone: (goalId, milestoneId) => set((state) => ({
        goals: state.goals.map(g => {
          if (g.id !== goalId) return g;
          return {
            ...g,
            milestones: g.milestones.map(m => m.id === milestoneId ? { ...m, completed: !m.completed } : m)
          };
        })
      })),
      seedDemoData: () => set((state) => {
        const nextState: any = {};
        if (state.tasks.length === 0) nextState.tasks = getDemoTasks();
        if (state.habits.length === 0) nextState.habits = getDemoHabits();
        if (state.goals.length === 0) nextState.goals = getDemoGoals();
        return nextState;
      }),
      resetDemoData: () => set((state) => {
        const nonDemoTasks = state.tasks.filter(t => !t.id.startsWith('demo-'));
        const freshDemoTasks = getDemoTasks();
        const nonDemoHabits = state.habits.filter(h => !h.id.startsWith('demo-'));
        const freshDemoHabits = getDemoHabits();
        const nonDemoGoals = state.goals.filter(g => !g.id.startsWith('demo-'));
        const freshDemoGoals = getDemoGoals();
        return { 
          tasks: [...nonDemoTasks, ...freshDemoTasks], 
          habits: [...nonDemoHabits, ...freshDemoHabits],
          goals: [...nonDemoGoals, ...freshDemoGoals],
          breaks: [] 
        };
      }),
      clearAllTasks: () => set({ tasks: [] }),
      fillRandomDemoTasks: () => set((state) => {
        const demoTasks = getDemoTasks();
        const shuffled = [...demoTasks].sort(() => 0.5 - Math.random()).slice(0, 8);
        const newTasks = shuffled.map(t => ({
          ...t,
          id: `demo-rand-${Math.random().toString(36).substr(2, 9)}`,
          status: 'TODO' as const
        }));
        return { tasks: [...state.tasks, ...newTasks] };
      }),
      fillPremadeDayPlanner: () => set((state) => {
        // Create a perfect-looking hardcoded planner for today
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        
        // Define hardcoded schedule starting at e.g. 9:00 AM
        const start = new Date(`${todayStr}T09:00:00`);
        const time = (hoursToAdd: number) => new Date(start.getTime() + hoursToAdd * 60 * 60 * 1000).toISOString();
        
        const premadeTasks: Task[] = [
          {
            id: 'demo-premade-1',
            title: 'Morning Sync',
            category: 'meeting',
            type: 'COACH_MODE',
            priorityLevel: 'HIGH',
            estimatedEffortMinutes: 45,
            scheduledTime: time(0), // 9:00 - 9:45
            alertLeadTimeMinutes: 15,
            intensity: 'GENTLE',
            status: 'TODO',
            prepStatus: 'READY',
            createdAt: now.toISOString(),
            snoozeCount: 0,
            deadline: null,
            details: {},
            preppedSections: [
              { heading: 'Agenda', type: 'outline', content: '- Review metrics\n- Blockers' }
            ],
            whatClutchDid: 'Extracted agenda',
            preppedArtifact: 'Extracted agenda',
            oneTapActionLabel: 'Join Sync'
          },
          {
            id: 'demo-premade-2',
            title: 'Deep Work: Project Proposal',
            category: 'essay',
            type: 'COACH_MODE',
            priorityLevel: 'URGENT',
            estimatedEffortMinutes: 120,
            scheduledTime: time(1), // 10:00 - 12:00
            alertLeadTimeMinutes: 30,
            intensity: 'AGGRESSIVE',
            status: 'TODO',
            prepStatus: 'READY',
            createdAt: now.toISOString(),
            snoozeCount: 0,
            deadline: time(10), // EOD
            details: {},
            preppedSections: [
              { heading: 'Focus Goal', type: 'info', content: 'Finish the draft for Q3 planning.' }
            ],
            whatClutchDid: 'Prepared outline',
            preppedArtifact: 'Prepared outline',
            oneTapActionLabel: 'Start Writing'
          },
          {
            id: 'demo-premade-3',
            title: 'Review PRs',
            category: 'email',
            type: 'DONE_FOR_YOU',
            priorityLevel: 'MEDIUM',
            estimatedEffortMinutes: 60,
            scheduledTime: time(4), // 13:00 - 14:00
            alertLeadTimeMinutes: 15,
            intensity: 'GENTLE',
            status: 'TODO',
            prepStatus: 'READY',
            createdAt: now.toISOString(),
            snoozeCount: 0,
            deadline: null,
            details: {},
            preppedSections: [
              { heading: 'PRs to review', type: 'links', content: '[Auth Hotfix](#)' }
            ],
            whatClutchDid: 'Gathered PRs',
            preppedArtifact: 'Gathered PRs',
            oneTapActionLabel: 'Open GitHub'
          },
          {
            id: 'demo-premade-4',
            title: 'Gym (Push Day)',
            category: 'gym',
            type: 'PHYSICAL',
            priorityLevel: 'HIGH',
            estimatedEffortMinutes: 90,
            scheduledTime: time(8), // 17:00 - 18:30
            alertLeadTimeMinutes: 60,
            intensity: 'AGGRESSIVE',
            status: 'TODO',
            prepStatus: 'READY',
            createdAt: now.toISOString(),
            snoozeCount: 0,
            deadline: time(10),
            details: {},
            preppedSections: [
              { heading: 'Routine', type: 'outline', content: '1. Bench Press\n2. OHP' }
            ],
            whatClutchDid: 'Planned routine',
            preppedArtifact: 'Planned routine',
            oneTapActionLabel: 'Start Workout'
          }
        ];
        
        const premadeBreaks: Break[] = [
          { id: 'demo-break-1', startTime: time(3), endTime: time(4), durationMinutes: 60 }, // 12:00 - 13:00
          { id: 'demo-break-2', startTime: time(6.5), endTime: time(7), durationMinutes: 30 } // 15:30 - 16:00
        ];
        
        const nonDemoTasks = state.tasks.filter(t => !t.id.startsWith('demo-premade-'));
        return { 
          tasks: [...nonDemoTasks, ...premadeTasks],
          breaks: premadeBreaks
        };
      }),
      incrementStreak: () => set((state) => ({ streak: state.streak + 1 })),
      resetOnboarding: () => set({ hasCompletedOnboarding: false }),
      setFocusLockTask: (task) => set({ focusLockTask: task }),
      setDemoCaptureOpen: (open) => set({ demoCaptureOpen: open }),
      setDemoWalkthroughStep: (step) => set({ demoWalkthroughStep: step }),
      setSearchOpen: (open) => set({ isSearchOpen: open })
    }),
    {
      name: 'clutch-storage',
      storage: createSafeStorage(),
      partialize: (state) => ({ 
        tasks: state.tasks, 
        commitments: state.commitments,
        breaks: state.breaks,
        habits: state.habits,
        goals: state.goals,
        isCalendarConnected: state.isCalendarConnected,
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        notificationsEnabled: state.notificationsEnabled,
        alarmNotificationsEnabled: state.alarmNotificationsEnabled,
        streak: state.streak,
        soundsEnabled: state.soundsEnabled,
        darkMode: state.darkMode,
        privacyMode: state.privacyMode,
        use24HourClock: state.use24HourClock,
        defaultAlertLeadTimeMinutes: state.defaultAlertLeadTimeMinutes,
        defaultIntensity: state.defaultIntensity
      }),
    }
  )
);
