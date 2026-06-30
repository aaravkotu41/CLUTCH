import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const generateAIContent = async (params: any) => {
  return await ai.models.generateContent(params);
};

// GLOBAL OFFLINE FALLBACK UTILITIES TO HANDLE RATE LIMITS (429) OR QUOTA EXHAUSTION GRACEFULLY
const parseMarkdownToSections = (markdown: string) => {
  const sections: { heading: string; type: string; content: string }[] = [];
  const parts = markdown.split(/(^##\s+.*$)/m);
  
  if (parts.length <= 1) {
    sections.push({ heading: 'Overview', type: 'info', content: markdown.trim() });
    return sections;
  }

  let currentHeading = '';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (!part) continue;

    if (part.startsWith('## ')) {
      currentHeading = part.replace(/^##\s+/, '').trim();
    } else if (currentHeading) {
      const hLower = currentHeading.toLowerCase();
      let type = 'info';
      if (hLower.includes('outline') || hLower.includes('plan') || hLower.includes('schedule')) type = 'outline';
      else if (hLower.includes('source') || hLower.includes('link') || hLower.includes('resource')) type = 'links';
      else if (hLower.includes('draft') || hLower.includes('message') || hLower.includes('email') || hLower.includes('artifact')) type = 'draft';
      
      sections.push({
        heading: currentHeading,
        type,
        content: part
      });
      currentHeading = '';
    }
  }
  return sections;
};

const getOfflineCapture = (text: string, captureType: string) => {
  const name = text.trim() || "New Captured Item";
  
  if (captureType === "habit") {
    const isCoding = name.toLowerCase().includes("code") || name.toLowerCase().includes("programming");
    const isGym = name.toLowerCase().includes("gym") || name.toLowerCase().includes("workout") || name.toLowerCase().includes("fitness") || name.toLowerCase().includes("exercise") || name.toLowerCase().includes("run") || name.toLowerCase().includes("walk");
    const isReading = name.toLowerCase().includes("read") || name.toLowerCase().includes("book");
    const isHydration = name.toLowerCase().includes("water") || name.toLowerCase().includes("drink") || name.toLowerCase().includes("hydrate");
    const isMindfulness = name.toLowerCase().includes("meditate") || name.toLowerCase().includes("breath") || name.toLowerCase().includes("mindful") || name.toLowerCase().includes("relax");

    let icon = "target";
    if (isCoding) icon = "coding";
    else if (isGym) icon = "fitness";
    else if (isReading) icon = "reading";
    else if (isHydration) icon = "hydration";
    else if (isMindfulness) icon = "mindfulness";

    let frequency = "DAILY";
    if (name.toLowerCase().includes("weekday") || name.toLowerCase().includes("mon-fri") || name.toLowerCase().includes("monday to friday")) {
      frequency = "WEEKDAYS";
    } else if (name.toLowerCase().includes("week") || name.toLowerCase().includes("times a week") || name.toLowerCase().includes("weekly")) {
      frequency = "WEEKLY_COUNT";
    }

    return {
      habit: {
        name,
        icon,
        frequency,
        weekdays: frequency === "WEEKDAYS" ? [1, 2, 3, 4, 5] : [],
        timesPerWeek: frequency === "WEEKLY_COUNT" ? 3 : 0,
        targetTime: "09:00",
        linkToAlerts: true
      }
    };
  }
  
  if (captureType === "goal") {
    return {
      goal: {
        title: name,
        description: `Achieve: ${name}`,
        deadline: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString().split('T')[0],
        targetValue: 10,
        currentValue: 0,
        milestones: [
          "Initial research and outline",
          "Draft first prototype or milestone",
          "Refine and gather early feedback",
          "Complete major progress sprint",
          "Final review and polish"
        ]
      }
    };
  }

  // Default task capture
  const lower = name.toLowerCase();
  let category = "other";
  let type = "PHYSICAL_PREP";
  let priorityLevel = "MEDIUM";
  let intensity = "GENTLE";

  if (lower.includes("bill") || lower.includes("pay")) {
    category = "bill";
    type = "DONE_FOR_YOU";
    priorityLevel = "HIGH";
  } else if (lower.includes("email") || lower.includes("write")) {
    category = "email";
    type = "DONE_FOR_YOU";
  } else if (lower.includes("gym") || lower.includes("workout") || lower.includes("run") || lower.includes("walk")) {
    category = "gym";
    type = "PHYSICAL_PREP";
  } else if (lower.includes("essay") || lower.includes("homework") || lower.includes("study") || lower.includes("report")) {
    category = "essay";
    type = "COACH_MODE";
  } else if (lower.includes("interview") || lower.includes("meeting")) {
    category = "interview";
    type = "COACH_MODE";
    priorityLevel = "HIGH";
  }

  if (lower.includes("urgent") || lower.includes("asap")) {
    priorityLevel = "URGENT";
    intensity = "AGGRESSIVE";
  }

  return {
    task: {
      title: name,
      category,
      type,
      priorityLevel,
      deadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      estimatedEffortMinutes: 30,
      alertLeadTimeMinutes: 15,
      intensity,
      details: {}
    }
  };
};

const getOfflineVoiceIntent = (text: string, taskList: any[] = []) => {
  const lower = text.toLowerCase();
  let intent = "AMBIGUOUS";
  let confidence = 0.8;
  let clarifyingQuestion = "";
  let taskData: any = null;
  let queryData: any = null;
  let controlData: any = null;

  if (lower.includes("add") || lower.includes("remind") || lower.includes("create") || lower.includes("schedule a task") || lower.includes("new task")) {
    intent = "ADD_TASK";
    const title = text.replace(/add a task to|remind me to|create a task to|schedule a task to|add/gi, "").trim();
    taskData = {
      title: title || "Voice Captured Task",
      category: "other",
      type: "PHYSICAL_PREP",
      priorityLevel: "MEDIUM",
      deadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      estimatedEffortMinutes: 30,
      intensity: "GENTLE"
    };
  } else if (lower.includes("next") || lower.includes("what's on") || lower.includes("what is next") || lower.includes("schedule today") || lower.includes("overdue") || lower.includes("today")) {
    intent = "QUERY_DAY";
    let qType = "today";
    if (lower.includes("next")) qType = "next";
    else if (lower.includes("overdue")) qType = "overdue";
    queryData = { queryType: qType };
  } else if (lower.includes("complete") || lower.includes("done") || lower.includes("finish") || lower.includes("start") || lower.includes("snooze")) {
    intent = "CONTROL_TASK";
    let action = "complete";
    if (lower.includes("start")) action = "start";
    else if (lower.includes("snooze")) action = "snooze";
    
    // Try matching a task
    let matchedTask = taskList.find((t: any) => lower.includes(t.title.toLowerCase()));
    controlData = {
      controlAction: action,
      targetTaskId: matchedTask ? matchedTask.id : undefined,
      targetTaskName: matchedTask ? matchedTask.title : undefined
    };
    
    if (!matchedTask) {
      clarifyingQuestion = `Which task would you like me to ${action}?`;
    }
  } else if (lower.includes("plan my day") || lower.includes("trigger day planner") || lower.includes("plan")) {
    intent = "PLAN_DAY";
  } else {
    clarifyingQuestion = "I heard you, but I'm not sure if you want to add a task, check your schedule, or complete an item. Could you clarify?";
  }

  return {
    result: {
      intent,
      confidence,
      clarifyingQuestion,
      taskData,
      queryData,
      controlData
    }
  };
};

const getOfflineParseDeadline = (text: string) => {
  const lower = text.toLowerCase();
  let success = true;
  let deadlineDate = new Date(Date.now() + 3 * 3600 * 1000); // Default to 3 hrs
  let formatted = "In 3 hours";

  if (lower.includes("tomorrow")) {
    deadlineDate = new Date(Date.now() + 24 * 3600 * 1000);
    deadlineDate.setHours(17, 0, 0, 0); // 5 PM
    formatted = "Tomorrow at 5:00 PM";
  } else if (lower.includes("tonight") || lower.includes("evening")) {
    deadlineDate = new Date();
    deadlineDate.setHours(20, 0, 0, 0); // 8 PM
    formatted = "Tonight at 8:00 PM";
  } else if (lower.includes("morning")) {
    deadlineDate = new Date(Date.now() + (new Date().getHours() >= 9 ? 24 * 3600 * 1000 : 0));
    deadlineDate.setHours(9, 0, 0, 0); // 9 AM
    formatted = "Morning at 9:00 AM";
  } else if (lower.includes("days")) {
    const match = lower.match(/in (\d+) days/);
    const days = match ? parseInt(match[1]) : 2;
    deadlineDate = new Date(Date.now() + days * 24 * 3600 * 1000);
    formatted = `In ${days} days`;
  }

  return {
    success,
    deadline: deadlineDate.toISOString(),
    formatted,
    error: null
  };
};

const getOfflineSchedule = (tasks: any[]) => {
  const schedules = (tasks || []).map((t: any, index: number) => {
    const time = new Date(Date.now() + (index + 1) * 2 * 3600 * 1000);
    return {
      id: t.id,
      scheduledTime: time.toISOString()
    };
  });
  return { schedules };
};

const getOfflinePrep = (task: any, targetTimeStr: string) => {
  const title = task.title || "Task Preparation";
  const category = task.category?.toLowerCase() || "other";
  const type = task.type || "PHYSICAL_PREP";

  let markdown = `## Heads Up
- **Smart Adaptive Prep**: This plan has been formulated offline using Clutch's secure local optimization engine to bypass current server rate limitations.
- **Timing Focus**: Set aside dedicated, focused blocks of time to eliminate context switching and maximize performance.

`;

  if (type === "COACH_MODE") {
    if (category.includes("interview")) {
      markdown += `## Preparation Focus
- **Time Check**: Scheduled for **${targetTimeStr}**. Plan to log on or arrive **10-15 minutes early**.
- **Attire Checklist**: Ensure sharp, professional business wear to optimize visual presence.
- **Communication Style**: Speak deliberately with confidence. Keep answers structured and under 2 minutes.

## Key Questions to Master
1. **"Tell me about a challenging project and how you handled it."**
   - *Strategy*: Use the STAR (Situation, Task, Action, Result) format. Focus heavily on your action and the quantifiable result.
2. **"What is your primary strength and how does it apply here?"**
   - *Strategy*: Align your key professional superpower directly to their team's core challenges.
3. **"Where do you see yourself in three years?"**
   - *Strategy*: Focus on continuous skill mastery, growth, and expanding impact inside the organization.

## Questions to Ask Them
- "What does success look like in the first 90 days for this role?"
- "What is the biggest operational hurdle the team is currently working to solve?"
- "How does the team handle collaboration and continuous learning?"`;
    } else if (category.includes("essay") || category.includes("homework") || category.includes("study") || category.includes("report")) {
      markdown += `## Key Architectural Outline
- **Introduction**: Hook the reader, define essential boundaries, and assert a high-impact debatable thesis.
- **Main Pillar (Theoretical Frame)**: Define the core conceptual structure, present primary evidence, and analyze thoroughly.
- **Supporting Pillar (Case Studies/Data)**: Integrate concrete real-world details, figures, or textual references.
- **Critical Counter-analysis**: Acknowledge potential limitations, address alternate solutions, and justify your stance.
- **Conclusion**: Synthesize core insights, tie back to the thesis, and suggest a broader forward-looking question.

## Step-by-Step Study Schedule
- **Stage 1: Outline & Define Thesis** (30 min) - Establish your analytical scope.
- **Stage 2: Active Reading & Quote Extraction** (60 min) - Gather primary evidence.
- **Stage 3: Deep Drafting** (90 min) - Write freely without interrupting your creative flow.
- **Stage 4: Polish & Refine** (45 min) - Enhance style flow, typography checks, and arguments.

## Interactive Practice
- **Focus Challenge**: What is the most critical question or claim that this study block must answer?
  <details><summary>Show Answer</summary>\n\nA strong study block must prioritize active recall. Close your notes and write a 3-sentence summary of the core concepts from memory to lock in understanding.\n\n</details>`;
    } else {
      markdown += `## Goal Objectives
- **Objective Clarity**: Identify exactly what success looks like upon task completion.
- **Action Milestones**: Break down your session into 20-30 minute focused intervals.
- **Feedback & Proofing**: Cross-check your output against requirements before closing the session.

## Strategic Checklist
- [ ] Eliminate distractions: turn off phone alerts and close social media tabs.
- [ ] Review historical guidelines or requirements for this task.
- [ ] Produce the primary draft or initial build.
- [ ] Self-audit and verify code quality or completeness.`;
    }
  } else if (type === "DONE_FOR_YOU") {
    markdown += `## Professional Template
\`\`\`markdown
Subject: Update / Inquiry regarding: ${title}

Hi team,

I am writing to provide a status update and coordinate next steps for "${title}". 

Please let me know if you have any questions or require additional details to proceed. Looking forward to your input.

Warm regards,
[Your Name]
\`\`\`

## Quick Execution Checklist
- [ ] Copy the professional template above.
- [ ] Customize the placeholder brackets with your specific information.
- [ ] Double-check email recipients or message coordinates.
- [ ] Send and mark this task as completed in Clutch.`;
  } else {
    markdown += `## Preparation Routine
- **Gear Checklist**: Make sure you have your keys, wallet, phone, and any specialty items required for the trip.
- **Location & Route**: Review travel time and map out the fastest route to avoid delays.
- **Attire**: Choose comfortable, task-appropriate clothing to support physical movement.

## Step-by-Step Practical Outline
- [ ] Gather all gear and essentials in a central bag.
- [ ] Log out of active workstations or close desktop windows.
- [ ] Execute the physical task/errand with continuous focus.
- [ ] Keep track of receipts, forms, or notes for post-task verification.`;
  }

  markdown += `\n\n[WHAT_CLUTCH_DID]: Generated robust offline prep document\n[ACTION_LABEL]: Start Task`;
  const sections = parseMarkdownToSections(markdown);
  return {
    preppedArtifact: markdown,
    preppedSections: sections,
    whatClutchDid: "Generated robust offline prep document",
    oneTapActionLabel: "Start Task"
  };
};

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(express.json());

  // API Routes
  
  // A) CAPTURE
  app.post("/api/capture", async (req, res) => {
    const { text, currentTime, timeZone, captureType = "task" } = req.body;
    try {
      if (captureType === "habit") {
        const response = await generateAIContent({
          model: "gemini-2.5-flash",
          contents: `Extract a recurring habit from the following text and format as JSON.
            Current Time: ${currentTime}
            Time Zone: ${timeZone}
            
            Text: "${text}"
            
            Frequency options: DAILY, WEEKDAYS, WEEKLY_COUNT.
            Choose DAILY if they want to do it every day.
            Choose WEEKDAYS if they specify weekdays or Mon-Fri.
            Choose WEEKLY_COUNT if they specify a count per week (e.g., "3 times a week", "twice weekly").
            
            Icon: Suggest one of these exact text keys matching the habit topic: "target", "hydration", "fitness", "coding", "reading", "mindfulness", "nutrition", "walking", "sleep", "idea". Default is "target".
            
            Target time format: HH:MM (24-hour format, or null if no specific time is mentioned).
            
            For weekdays array (only relevant if frequency is WEEKDAYS):
            Monday = 1, Tuesday = 2, Wednesday = 3, Thursday = 4, Friday = 5, Saturday = 6, Sunday = 0.
            
            For timesPerWeek (only relevant if frequency is WEEKLY_COUNT):
            A positive integer (default 3 if not specified).
            `,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                icon: { type: Type.STRING },
                frequency: { type: Type.STRING },
                weekdays: { 
                  type: Type.ARRAY, 
                  items: { type: Type.INTEGER } 
                },
                timesPerWeek: { type: Type.NUMBER },
                targetTime: { type: Type.STRING },
                linkToAlerts: { type: Type.BOOLEAN }
              },
              required: ["name", "icon", "frequency", "linkToAlerts"]
            }
          }
        });
        
        const responseText = response.text || '{}';
        const cleanedText = responseText.replace(/```json\n?|\n?```/g, '').trim();
        const parsedHabit = JSON.parse(cleanedText);
        res.json({ habit: parsedHabit });
        return;
      }
      
      if (captureType === "goal") {
        const response = await generateAIContent({
          model: "gemini-2.5-flash",
          contents: `Extract a future goal and its major milestones from the following text and format as JSON.
            Current Time: ${currentTime}
            Time Zone: ${timeZone}
            
            Text: "${text}"
            
            Deadline: Calculate an absolute target date in YYYY-MM-DD format based on context (e.g., "by end of summer", "in 2 months", "by Nov 15"). Default to 3 months from now if not specified.
            TargetValue and CurrentValue: Extract numeric target/current progress if specified (e.g. "read 15 books" -> targetValue: 15, currentValue: 0).
            Milestones: Extract a list of 3 to 7 sequential milestones/sub-goals needed to achieve this goal (each as a string title).
            `,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                deadline: { type: Type.STRING },
                targetValue: { type: Type.NUMBER },
                currentValue: { type: Type.NUMBER },
                milestones: { 
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                }
              },
              required: ["title", "description", "deadline", "milestones"]
            }
          }
        });
        
        const responseText = response.text || '{}';
        const cleanedText = responseText.replace(/```json\n?|\n?```/g, '').trim();
        const parsedGoal = JSON.parse(cleanedText);
        res.json({ goal: parsedGoal });
        return;
      }

      // Default: task
      const response = await generateAIContent({
        model: "gemini-2.5-flash",
        contents: `Extract the task from the following text and format as JSON.
          Current Time: ${currentTime}
          Time Zone: ${timeZone}
          
          Text: "${text}"
          
          Category options: bill, email, message, essay, form, interview, meeting, gym, errand, chore, other.
          Priority options: LOW, MEDIUM, HIGH, URGENT.
          Type: DONE_FOR_YOU (for bill, email, message, form), COACH_MODE (for essay, interview, meeting, study, presentation), PHYSICAL_PREP (gym, errand, chore, other).
          
          Please extract:
          title (string), category (string), type (string), priorityLevel (string), 
          deadline (ISO 8601 string or null), estimatedEffortMinutes (number), 
          alertLeadTimeMinutes (number, default 15 or 30 or 60 based on context),
          intensity (GENTLE or AGGRESSIVE),
          details (object with category-specific fields, e.g., amount/payee for bills, company/role for interview).
          `,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              type: { type: Type.STRING },
              priorityLevel: { type: Type.STRING },
              deadline: { type: Type.STRING },
              estimatedEffortMinutes: { type: Type.NUMBER },
              alertLeadTimeMinutes: { type: Type.NUMBER },
              intensity: { type: Type.STRING },
              details: { 
                 type: Type.OBJECT,
                 properties: {
                    amount: { type: Type.STRING },
                    payee: { type: Type.STRING },
                    company: { type: Type.STRING },
                    role: { type: Type.STRING },
                    to: { type: Type.STRING },
                    about: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    length: { type: Type.STRING }
                 }
              },
            },
            required: ["title", "category", "type", "priorityLevel", "estimatedEffortMinutes", "alertLeadTimeMinutes", "intensity"]
          }
        }
      });
      
      const responseText = response.text || '{}';
      const cleanedText = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const parsedTask = JSON.parse(cleanedText);
      res.json({ task: parsedTask });
    } catch (err: any) {
      console.log("Capture failed, falling back to offline parsing due to API limits.");
      try {
        const fallback = getOfflineCapture(text, captureType);
        res.json(fallback);
      } catch (fallbackErr) {
        res.status(500).json({ error: "Failed to capture input" });
      }
    }
  });

  // A1.5) VOICE INTENT & ROUTING
  app.post("/api/voice-intent", async (req, res) => {
    const { text, currentTime, timeZone, taskList = [] } = req.body;
    try {
      const response = await generateAIContent({
        model: "gemini-2.5-flash",
        contents: `You are the AI brain behind Clutch's hands-free Voice Assistant layer.
          Analyze the user's spoken transcript, detect their intent, match objects in their active task list, and output structured JSON.
          
          Current UTC Time: ${currentTime}
          User's Time Zone: ${timeZone}
          
          Active Task List (use this to match control intents or queries):
          ${JSON.stringify(taskList, null, 2)}
          
          Spoken Transcript: "${text}"
          
          There are 5 possible intents:
          1. ADD_TASK: User wants to create a task (e.g. "add a task to pay the electricity bill friday", "remind me to email Sam tomorrow at 5").
             Parse the details into 'taskData'. Category options: bill, email, message, essay, form, interview, meeting, gym, errand, chore, willpower, study, other. Priority options: LOW, MEDIUM, HIGH, URGENT. Type options: DONE_FOR_YOU, PHYSICAL_PREP, COACH_MODE, PHYSICAL, WILLPOWER. Calculate absolute ISO 8601 string for 'deadline'.
          2. QUERY_DAY: User asks what's next, what they have today, or what is overdue (e.g. "what's next?", "what do I have today?", "what's overdue?").
             Set 'queryData.queryType' to "next", "today", or "overdue".
          3. CONTROL_TASK: User wants to complete, start, or snooze a task (e.g. "mark the bill as done", "start my essay", "snooze the standup").
             Set 'controlData.controlAction' to "complete", "start", or "snooze".
             Find the matching task from the Active Task List. Set 'controlData.targetTaskId' to the exact matched task ID and 'controlData.targetTaskName' to the task's title.
             If multiple tasks match or it's highly ambiguous, do NOT set 'targetTaskId', and set 'clarifyingQuestion' to ask them which one they mean.
          4. PLAN_DAY: User says "plan my day" or "trigger day planner".
          5. AMBIGUOUS: User's intent is unclear, multi-intent, or missing details.
             Explain what's missing in 'clarifyingQuestion'.
             
          Your response MUST be strict JSON matching the requested schema. Ensure to calculate deadlines accurately based on the current date ${currentTime}.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              clarifyingQuestion: { type: Type.STRING },
              taskData: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  category: { type: Type.STRING },
                  type: { type: Type.STRING },
                  priorityLevel: { type: Type.STRING },
                  deadline: { type: Type.STRING },
                  estimatedEffortMinutes: { type: Type.NUMBER },
                  intensity: { type: Type.STRING }
                },
                required: ["title"]
              },
              queryData: {
                type: Type.OBJECT,
                properties: {
                  queryType: { type: Type.STRING }
                }
              },
              controlData: {
                type: Type.OBJECT,
                properties: {
                  controlAction: { type: Type.STRING },
                  targetTaskId: { type: Type.STRING },
                  targetTaskName: { type: Type.STRING }
                }
              }
            },
            required: ["intent", "confidence"]
          }
        }
      });
      
      const responseText = response.text || '{}';
      const cleanedText = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const parsedIntent = JSON.parse(cleanedText);
      res.json({ result: parsedIntent });
    } catch (err: any) {
      console.log("Voice intent parsing failed, falling back offline due to API limits.");
      try {
        const fallback = getOfflineVoiceIntent(text, taskList);
        res.json(fallback);
      } catch (fallbackErr) {
        res.status(500).json({ error: "Failed to parse voice intent." });
      }
    }
  });

  // A2) PARSE DEADLINE
  app.post("/api/parse-deadline", async (req, res) => {
    const { text, currentTime, timeZone } = req.body;
    try {
      const response = await generateAIContent({
        model: "gemini-2.5-flash",
        contents: `You are an expert utility that parses natural language date/time strings into structured date-time objects.
          Current Local Time (Reference): ${currentTime}
          User Time Zone: ${timeZone}
          
          Text to parse: "${text}"
          
          Instructions:
          1. Parse the given text into an absolute target date and time.
          2. Treat the "Current Local Time (Reference)" and "User Time Zone" as the current moment.
          3. Calculate exact timestamps for terms like "tomorrow 5pm", "next Monday at 09:00", "tonight at 8", "in 3 days", "29 June 2026 13:55", etc.
          4. If the text does not contain any date or time information or is completely incomprehensible as a scheduling deadline, set 'success' to false and write a helpful error hint.
          5. Provide an elegant, user-friendly 'formatted' string of the parsed result, e.g. "Mon 29 Jun, 13:55".
          `,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              success: { type: Type.BOOLEAN },
              deadline: { type: Type.STRING }, // ISO 8601 string or empty/null
              formatted: { type: Type.STRING }, // e.g. "Mon 29 Jun, 13:55"
              error: { type: Type.STRING } // e.g. "Could not understand date"
            },
            required: ["success"]
          }
        }
      });
      
      const responseText = response.text || '{}';
      const cleanedText = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const parsed = JSON.parse(cleanedText);
      res.json(parsed);
    } catch (err: any) {
      console.log("Parse deadline failed, falling back offline due to API limits.");
      try {
        const fallback = getOfflineParseDeadline(text);
        res.json(fallback);
      } catch (fallbackErr) {
        res.status(500).json({ error: "Failed to parse deadline" });
      }
    }
  });

  // B) PRIORITIZE & SCHEDULE
  app.post("/api/schedule", async (req, res) => {
    const { tasks, currentTime, timeZone, busySlots } = req.body;
    try {
      const response = await generateAIContent({
        model: "gemini-2.5-flash",
        contents: `You are a scheduling assistant. Given a list of tasks, current time, timezone, and existing busy slots, assign a 'scheduledTime' (ISO 8601) to each task and rank them.
          Current Time: ${currentTime}
          Time Zone: ${timeZone}
          
          Tasks:
          ${JSON.stringify(tasks, null, 2)}
          
          Busy Slots:
          ${JSON.stringify(busySlots || [], null, 2)}
          
          Rank by urgency, importance, and effort. Schedule them in free time blocks in the near future (waking hours 9 AM to 9 PM). DO NOT schedule during Busy Slots.
          Return a JSON array of objects with { id, scheduledTime (ISO string) }.
        `,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                scheduledTime: { type: Type.STRING }
              },
              required: ["id", "scheduledTime"]
            }
          }
        }
      });
      
      const text = response.text || '[]';
      const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
      const schedules = JSON.parse(cleanedText);
      res.json({ schedules });
    } catch (err: any) {
      console.log("Scheduling failed, falling back offline due to API limits.");
      try {
        const fallback = getOfflineSchedule(tasks);
        res.json(fallback);
      } catch (fallbackErr) {
        res.status(500).json({ error: "Failed to schedule tasks" });
      }
    }
  });

  // B.2) DAY PLANNER
  app.post("/api/plan-day", async (req, res) => {
    try {
      const { tasks, commitments, currentTime, timeZone, busySlots, dayStart, dayEnd } = req.body;
      
      const now = new Date(currentTime || new Date().toISOString());
      
      let wakingStart = dayStart ? new Date(dayStart) : new Date(new Date(now).setHours(9, 0, 0, 0));
      let wakingEnd = dayEnd ? new Date(dayEnd) : new Date(new Date(now).setHours(21, 0, 0, 0));
      
      // If current time is already past the end time, give a 3-hour window
      if (now.getTime() > wakingEnd.getTime()) {
        wakingEnd = new Date(now.getTime() + 3 * 60 * 60 * 1000);
      }
      
      const startPlanningFrom = Math.max(now.getTime(), wakingStart.getTime());

      const response = await generateAIContent({
        model: "gemini-2.5-flash",
        contents: `You are an expert AI day planner. Schedule the user's tasks between ${new Date(startPlanningFrom).toISOString()} and ${wakingEnd.toISOString()}.
Account for their commitments and calendar busy slots. Group and order tasks smartly, leaving 10-20 minute breaks after every 90 minutes of continuous work.

CRITICAL SCHEDULING RULES:
1. Ensure task timing is realistic (e.g., prevent outdoor activities like dog walking from being scheduled at 3 AM).
2. Integrate weather-related context (e.g., "Bring an umbrella", "Wear sunscreen") into the "reason" field ONLY when relevant to the specific outdoor or weather-dependent activity.
3. Provide a separate "extraNotes" string containing general contextual notes for the day, such as weather alerts or reminders relevant to the scheduled time blocks.

Return JSON exactly matching this structure:
{
  "schedules": [ { "id": "task_id", "scheduledTime": "ISO String", "endTime": "ISO String", "reason": "Why this time?", "fits": true/false } ],
  "breaks": [ { "id": "unique_break_id", "startTime": "ISO String", "endTime": "ISO String", "durationMinutes": 10 } ],
  "extraNotes": "Your contextual notes here."
}
If a task doesn't fit, set "fits": false and "scheduledTime": null.

Tasks:
${JSON.stringify(tasks, null, 2)}

Commitments:
${JSON.stringify(commitments, null, 2)}

Busy Calendar Slots:
${JSON.stringify(busySlots, null, 2)}

Ensure the JSON is perfectly formatted.`,
        systemInstruction: "Always return valid JSON without markdown formatting."
      });

      const responseText = response?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!responseText) throw new Error("Empty response from Gemini");

      const cleanedText = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const parsed = JSON.parse(cleanedText);
      
      res.json(parsed);
    } catch (err: any) {
      console.log("Gemini plan-day failed, falling back offline due to API limits.");
      // Fallback offline logic
      const { tasks, commitments, currentTime, busySlots, dayStart, dayEnd } = req.body;
      const now = new Date(currentTime || new Date().toISOString());
      
      let wakingStart = dayStart ? new Date(dayStart) : new Date(new Date(now).setHours(9, 0, 0, 0));
      let wakingEnd = dayEnd ? new Date(dayEnd) : new Date(new Date(now).setHours(21, 0, 0, 0));
      if (now.getTime() > wakingEnd.getTime()) wakingEnd = new Date(now.getTime() + 3 * 60 * 60 * 1000);
      const startPlanningFrom = Math.max(now.getTime(), wakingStart.getTime());
      
      const blockedIntervals: { start: number; end: number; type: 'calendar' | 'commitment'; title: string }[] = [];
      if (Array.isArray(busySlots)) {
        for (const slot of busySlots) {
          if (slot.start && slot.end) {
            blockedIntervals.push({ start: new Date(slot.start).getTime(), end: new Date(slot.end).getTime(), type: 'calendar', title: slot.title || 'Busy Slot' });
          }
        }
      }
      if (Array.isArray(commitments)) {
        for (const c of commitments) {
          if (c.startTime && c.endTime) {
            blockedIntervals.push({ start: new Date(c.startTime).getTime(), end: new Date(c.endTime).getTime(), type: 'commitment', title: c.title || 'Commitment' });
          }
        }
      }
      blockedIntervals.sort((a, b) => a.start - b.start);
      
      const priorityWeight: Record<string, number> = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
      const sortedTasks = [...(tasks || [])].sort((a, b) => {
        const pA = priorityWeight[a.priorityLevel] || 2;
        const pB = priorityWeight[b.priorityLevel] || 2;
        if (pA !== pB) return pB - pA;
        if (a.deadline && b.deadline) return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        return a.estimatedEffortMinutes - b.estimatedEffortMinutes;
      });
      
      const schedules: { id: string; scheduledTime: string | null; endTime: string | null; reason: string; fits: boolean }[] = [];
      const breaks: { id: string; startTime: string; endTime: string; durationMinutes: number }[] = [];
      const occupied = [...blockedIntervals];
      let currentCursor = startPlanningFrom;
      let breakCounter = 1;
      let continuousWorkMinutes = 0;
      
      for (const task of sortedTasks) {
        const durationMs = task.estimatedEffortMinutes * 60 * 1000;
        let searchStart = currentCursor;
        let taskStart: number | null = null;
        while (searchStart + durationMs <= wakingEnd.getTime()) {
          const overlapping = occupied.find(occ => searchStart < occ.end && (searchStart + durationMs) > occ.start);
          if (overlapping) searchStart = overlapping.end;
          else { taskStart = searchStart; break; }
        }
        
        if (taskStart !== null) {
          const taskEnd = taskStart + durationMs;
          schedules.push({
            id: task.id, scheduledTime: new Date(taskStart).toISOString(), endTime: new Date(taskEnd).toISOString(),
            reason: task.priorityLevel === 'URGENT' || task.priorityLevel === 'HIGH' ? `${task.priorityLevel} priority. Scheduled earliest open.` : `Scheduled at ${new Date(taskStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
            fits: true
          });
          occupied.push({ start: taskStart, end: taskEnd, type: 'commitment', title: task.title });
          occupied.sort((a, b) => a.start - b.start);
          continuousWorkMinutes += task.estimatedEffortMinutes;
          let breakDurationMinutes = 10;
          let isLongBreak = false;
          if (continuousWorkMinutes >= 90) { breakDurationMinutes = 20; continuousWorkMinutes = 0; isLongBreak = true; }
          const breakDurationMs = breakDurationMinutes * 60 * 1000;
          let breakSearchStart = taskEnd;
          let breakStart: number | null = null;
          while (breakSearchStart + breakDurationMs <= wakingEnd.getTime()) {
            const overlapping = occupied.find(occ => breakSearchStart < occ.end && (breakSearchStart + breakDurationMs) > occ.start);
            if (overlapping) breakSearchStart = overlapping.end;
            else { breakStart = breakSearchStart; break; }
          }
          if (breakStart !== null) {
            const breakEnd = breakStart + breakDurationMs;
            breaks.push({ id: `break-${task.id}-${breakCounter++}`, startTime: new Date(breakStart).toISOString(), endTime: new Date(breakEnd).toISOString(), durationMinutes: breakDurationMinutes });
            occupied.push({ start: breakStart, end: breakEnd, type: 'commitment', title: isLongBreak ? 'Long Break' : 'Break' });
            occupied.sort((a, b) => a.start - b.start);
            currentCursor = breakEnd;
          } else { currentCursor = taskEnd; }
        } else {
          schedules.push({ id: task.id, scheduledTime: null, endTime: null, reason: `Requires ${task.estimatedEffortMinutes}m free slot.`, fits: false });
        }
      }
      res.json({ schedules, breaks });
    }
  });

  // C) PREP GENERATION WITH DEEP CONTENT & REAL-WORLD AWARENESS
  app.post("/api/prep", async (req, res) => {
    const { task, allTasks = [], commitments = [], currentTime = new Date().toISOString() } = req.body;
    const targetTimeStr = task.scheduledTime ? new Date(task.scheduledTime).toLocaleString() : "Unscheduled";
    try {
      // Helper function to parse markdown to structured sections server-side
      const parseMarkdownToSections = (markdown: string) => {
        const sections: { heading: string; type: string; content: string }[] = [];
        const parts = markdown.split(/(^##\s+.*$)/m);
        
        if (parts.length <= 1) {
          sections.push({ heading: 'Overview', type: 'info', content: markdown.trim() });
          return sections;
        }

        let currentHeading = '';
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i].trim();
          if (!part) continue;

          if (part.startsWith('## ')) {
            currentHeading = part.replace(/^##\s+/, '').trim();
          } else if (currentHeading) {
            const hLower = currentHeading.toLowerCase();
            let type = 'info';
            if (hLower.includes('outline') || hLower.includes('plan') || hLower.includes('schedule')) type = 'outline';
            else if (hLower.includes('source') || hLower.includes('link') || hLower.includes('resource')) type = 'links';
            else if (hLower.includes('draft') || hLower.includes('message') || hLower.includes('email') || hLower.includes('artifact')) type = 'draft';
            
            sections.push({
              heading: currentHeading,
              type,
              content: part
            });
            currentHeading = '';
          }
        }
        return sections;
      };

      // Let's analyze overlaps, succession and gaps
      let timingContext = "";
      if (task.scheduledTime) {
        const targetStart = new Date(task.scheduledTime).getTime();
        const targetEnd = targetStart + (task.estimatedEffortMinutes || 30) * 60 * 1000;
        
        // 1. Check overlaps with other tasks
        for (const other of allTasks) {
          if (other.id !== task.id && other.scheduledTime) {
            const otherStart = new Date(other.scheduledTime).getTime();
            const otherEnd = otherStart + (other.estimatedEffortMinutes || 30) * 60 * 1000;
            
            if (targetStart < otherEnd && targetEnd > otherStart) {
              timingContext += `- Warning: This task overlaps with "${other.title}" scheduled from ${new Date(otherStart).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} to ${new Date(otherEnd).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}.\n`;
            } else if (Math.abs(targetStart - otherEnd) < 15 * 60 * 1000) {
              timingContext += `- Tight Timing: You have only a ${Math.round(Math.abs(targetStart - otherEnd) / 60000)} min gap after finishing "${other.title}". Consider starting earlier.\n`;
            }
          }
        }
        
        // 2. Check overlaps with commitments
        for (const comm of commitments) {
          if (comm.startTime && comm.endTime) {
            const commStart = new Date(comm.startTime).getTime();
            const commEnd = new Date(comm.endTime).getTime();
            
            if (targetStart < commEnd && targetEnd > commStart) {
              timingContext += `- Warning: This overlaps with your scheduled commitment "${comm.title}" from ${new Date(commStart).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} to ${new Date(commEnd).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}.\n`;
            } else if (Math.abs(targetStart - commEnd) < 15 * 60 * 1000) {
              timingContext += `- Tight Timing: You have only a ${Math.round(Math.abs(targetStart - commEnd) / 60000)} min gap after your commitment "${comm.title}".\n`;
            }
          }
        }
      }

      // Detect outdoor or travel-related tasks
      const isOutdoorOrTravel = 
        task.category?.toLowerCase() === 'outdoor' || 
        task.category?.toLowerCase() === 'errands' ||
        task.category?.toLowerCase() === 'gym' ||
        task.title?.toLowerCase().includes('walk') ||
        task.title?.toLowerCase().includes('run') ||
        task.title?.toLowerCase().includes('dog') ||
        task.title?.toLowerCase().includes('commute') ||
        task.title?.toLowerCase().includes('bike') ||
        task.title?.toLowerCase().includes('errand') ||
        task.title?.toLowerCase().includes('shop') ||
        task.title?.toLowerCase().includes('market') ||
        task.title?.toLowerCase().includes('dentist') ||
        task.title?.toLowerCase().includes('doctor') ||
        task.title?.toLowerCase().includes('interview') ||
        task.title?.toLowerCase().includes('gym');

      const systemInstruction = `You are Clutch, a premium, hyper-intelligent productivity assistant and executive coach. 
You provide deeply substantial, real-world context-aware preparation and coaching content for tasks.
Always maintain a clean, high-contrast visual rhythm using '## Heading' blocks. Each '## Heading' section will become its own individual card in the UI. Keep it extremely organized with bold terms, detailed explanation points, and bulleted or numbered sub-lists. Never write unstructured walls of text.

### CONTEXT AWARENESS & CLASH CHECKING
You have timing, calendar, and environmental context. If timing context, outdoor weather risks, travel leave-by times, or practical prep instructions are relevant, you MUST generate a card at the very top titled '## Heads Up' or '## Good to Know'.
If none of these are relevant, do not force this section.
Use these specific guidelines:
1. Timing Conflicts: If the user provides warning details about overlaps or tight succession, include a specific warning. E.g., 'Heads up: this overlaps your 3pm meeting' or 'You only have a 10 minutes gap.'
2. Leave-by Times: For any task requiring off-site travel (interviews, doctor/dentist, errands, gym), calculate a conservative travel offset and suggest a clear 'leave by' time (e.g. 'This starts at 3:00 PM; recommend leaving by 2:30 PM').
3. Weather: For outdoor/physical tasks (dog walks, running, bike, outdoor commute, gym, errands), include a real-world weather advisory if search grounding indicates rain, extreme heat, cold, or wind, or a sensible general seasonal/weather warning if search is unavailable.
4. Practical Prep: Detail opening hours (from search grounding or sensible estimates), attire recommendations (e.g., professional, activewear), and precise gear/documents to bring.

### CORE TASK FORMATTING

Based on the task type, you must provide substantial depth:

1. COACH MODE (ESSAY, HOMEWORK, STUDY, INTERVIEW, PRESENTATION):
- ESSAY / HOMEWORK:
  - Generate '## Key Concepts': 6-10 crucial concepts. For EACH, write a 1-line rich explanation of what it means or why it matters (no simple labels).
  - Generate '## Detailed Outline': A full writing outline. Each main section of the outline must have 2-3 detailed sub-bullets of what specifically to cover.
  - Generate '## Suggested Thesis & Angle': Offer a suggested thesis statement, analytical focus, or unique angle for the writing.
  - Generate '## Research & Writing Plan': A realistic step-by-step plan with time estimates for each stage.
  - Generate '## Guiding Questions': 2-3 thought-provoking questions to guide their critical thinking.
  - Generate '## Recommended Sources': List 5-6 credible web sources, journals, or research queries with a 1-line note explaining what each source is specifically good for (provide real URLs or search queries).
- STUDY SESSION:
  - Generate '## Key Topics Breakdown': Explain the core topics in detail (not just naming them), breaking down key concepts or formulas.
  - Generate '## High-Yield Focus Areas': Point out the high-yield areas most likely to be tested or questioned.
  - Generate '## Study Schedule': A multi-session study schedule leading up to the task/exam.
  - Generate '## Reference Resources': 4-5 high-quality reference links or tutorial video search terms.
  - Generate '## Practice Questions': Provide 3-5 realistic practice questions. For EACH question, hide the correct answer using HTML tags: '<details><summary>Show Answer</summary>\\n\\nAnswer explanation...\\n\\n</details>'.
- JOB INTERVIEW:
  - Generate '## Company Snapshot': A deep overview of the company, including its founded year, main products/services, mission, or recent news retrieved via Google Search.
  - Generate '## Interview Questions': 8-10 highly relevant interview questions. For EACH question, write a 'How to Approach' coaching note and 2-3 precise bullet points of experience/achievements to build an answer from.
  - Generate '## Questions to Ask Them': 3-5 highly intelligent questions the candidate can ask the interviewers.
  - Generate '## What to Prepare & Bring': Specific list of physical prep (resume copies, folder, professional attire check, tech setup, etc.).
  - Generate '## Prep Tips': High-impact tips for interview day.

2. DONE-FOR-YOU MODE (EMAIL, MESSAGE, BILL, FORM, ETC.):
- Generate a fully written, 100% complete draft or detailed breakdown (e.g., clear, professional email draft, message, or step-by-step form instructions). No placeholder text. Use real details and names where possible.
- Provide clear, sequential action steps of what to copy, where to click, or where to send.

3. PHYSICAL PREP / GENERAL:
- Provide highly practical checklists, gear lists, step-by-step execution guidelines, or workout outlines tailored to the specific activity.

### TECHNICAL TAGS
At the very end of your output, you MUST append these two exact lines:
[WHAT_CLUTCH_DID]: <A 3-5 word summary of what you did, e.g., 'Drafted complete email' or 'Gathered research & structured outline'>
[ACTION_LABEL]: <A 2-3 word actionable button label, e.g., 'Copy Draft', 'Start Interview Prep', 'Check Weather', 'Open Portal'>`;

      const userPrompt = `Target Task Details:
${JSON.stringify(task, null, 2)}

Current User Time: ${new Date(currentTime).toLocaleString()}
Scheduled Time: ${targetTimeStr}
Timing Clash/Overlap Context:\n${timingContext || "- No immediate schedule clashes detected."}
Is Physical/Outdoor/Travel Task: ${isOutdoorOrTravel ? "Yes" : "No"}

Please act as Clutch and output your comprehensive prep document. Be as deep, helpful, and substantial as possible. Do NOT write generic text—make it highly specific to this exact task topic using your search grounding. Use markdown. Remember to append the technical tags [WHAT_CLUTCH_DID] and [ACTION_LABEL] at the end.`;

      // Call AI with Google Search Grounding if using Gemini
      const response = await generateAIContent({
        model: "gemini-2.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction,
          tools: [{ googleSearch: {} }]
        }
      });

      const rawText = response.text || "";
      
      // Parse the special technical tags
      let whatClutchDid = "Gathered research & structured prep";
      let oneTapActionLabel = "Start working";

      const clutchDidMatch = rawText.match(/\[WHAT_CLUTCH_DID\]:\s*(.*)/i);
      if (clutchDidMatch) {
        whatClutchDid = clutchDidMatch[1].trim();
      }
      const actionLabelMatch = rawText.match(/\[ACTION_LABEL\]:\s*(.*)/i);
      if (actionLabelMatch) {
        oneTapActionLabel = actionLabelMatch[1].trim();
      }

      // Remove the tag lines from the displayed artifact
      let preppedArtifact = rawText
        .replace(/\[WHAT_CLUTCH_DID\]:\s*.*/gi, "")
        .replace(/\[ACTION_LABEL\]:\s*.*/gi, "")
        .trim();

      // Ensure formatting is perfect (remove markdown wrapping blocks if any)
      if (preppedArtifact.startsWith("```markdown")) {
        preppedArtifact = preppedArtifact.substring(11);
      }
      if (preppedArtifact.startsWith("```")) {
        preppedArtifact = preppedArtifact.substring(3);
      }
      if (preppedArtifact.endsWith("```")) {
        preppedArtifact = preppedArtifact.substring(0, preppedArtifact.length - 3);
      }
      preppedArtifact = preppedArtifact.trim();

      // Split into sections server-side so it works in both formats
      const preppedSections = parseMarkdownToSections(preppedArtifact);

      res.json({
        result: {
          preppedArtifact,
          preppedSections,
          whatClutchDid,
          oneTapActionLabel
        }
      });
      
    } catch (err: any) {
      console.log("Prep generation failed, falling back offline due to API limits.");
      try {
        const fallback = getOfflinePrep(task, targetTimeStr);
        res.json({ result: fallback });
      } catch (fallbackErr) {
        res.status(500).json({ error: "Failed to generate prep" });
      }
    }
  });

  // C.2) BATCH PREP GENERATION TO CONSERVE CREDITS
  app.post("/api/prep-batch", async (req, res) => {
    const { tasks = [], allTasks = [], commitments = [], currentTime = new Date().toISOString() } = req.body;
    try {
      const systemInstruction = `You are Clutch, a premium, hyper-intelligent productivity assistant and executive coach.
You provide deeply substantial, real-world context-aware preparation and coaching content for tasks.

You will be given a list of tasks. For EACH task, you must generate a comprehensive prep document.
Return your response ONLY as a valid JSON array of objects. Do not wrap it in markdown code blocks if possible.
Each object in the array must have the following keys:
- "taskId": The ID of the task.
- "preppedArtifact": The markdown text of the prep document. Use '## Heading' blocks for visual rhythm. Include deep coaching, research, or execution steps based on the task type (COACH_MODE, DONE_FOR_YOU, PHYSICAL_PREP).
- "whatClutchDid": A 3-5 word summary of what you did (e.g., 'Drafted complete email').
- "oneTapActionLabel": A 2-3 word actionable button label (e.g., 'Copy Draft').

Do NOT append [WHAT_CLUTCH_DID] or [ACTION_LABEL] tags inside the markdown of "preppedArtifact" - use the specific JSON fields instead.
Make each prep document as deep, helpful, and substantial as if you were generating it individually.`;

      let userPrompt = `Generate batch prep for the following tasks.\nCurrent User Time: ${new Date(currentTime).toLocaleString()}\n\n`;
      tasks.forEach((task: any, index: number) => {
        userPrompt += `[Task ${index + 1}]\n`;
        userPrompt += `ID: ${task.id}\n`;
        userPrompt += `Title: ${task.title}\n`;
        userPrompt += `Category: ${task.category}\n`;
        userPrompt += `Type: ${task.type}\n`;
        userPrompt += `Scheduled Time: ${task.scheduledTime ? new Date(task.scheduledTime).toLocaleString() : "Unscheduled"}\n\n`;
      });

      const response = await generateAIContent({
        model: "gemini-2.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                taskId: { type: Type.STRING },
                preppedArtifact: { type: Type.STRING },
                whatClutchDid: { type: Type.STRING },
                oneTapActionLabel: { type: Type.STRING }
              },
              required: ["taskId", "preppedArtifact", "whatClutchDid", "oneTapActionLabel"]
            }
          }
        }
      });

      const rawText = response.text || "[]";
      const cleanedText = rawText.replace(/```json\n?|\n?```/g, '').trim();
      const parsedBatch = JSON.parse(cleanedText);

      // We still need to parse sections on the server
      const parseMarkdownToSections = (markdown: string) => {
        const sections: { heading: string; type: string; content: string }[] = [];
        const parts = markdown.split(/(^##\s+.*$)/m);
        if (parts.length <= 1) {
          sections.push({ heading: 'Overview', type: 'info', content: markdown.trim() });
          return sections;
        }
        let currentHeading = '';
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i].trim();
          if (!part) continue;
          if (part.startsWith('## ')) {
            currentHeading = part.replace(/^##\s+/, '').trim();
          } else if (currentHeading) {
            const hLower = currentHeading.toLowerCase();
            let type = 'info';
            if (hLower.includes('outline') || hLower.includes('plan') || hLower.includes('schedule')) type = 'outline';
            else if (hLower.includes('source') || hLower.includes('link') || hLower.includes('resource')) type = 'links';
            else if (hLower.includes('draft') || hLower.includes('message') || hLower.includes('email') || hLower.includes('artifact')) type = 'draft';
            sections.push({ heading: currentHeading, type, content: part });
            currentHeading = '';
          }
        }
        return sections;
      };

      const finalResults = parsedBatch.map((item: any) => ({
        taskId: item.taskId,
        preppedArtifact: item.preppedArtifact,
        preppedSections: parseMarkdownToSections(item.preppedArtifact),
        whatClutchDid: item.whatClutchDid,
        oneTapActionLabel: item.oneTapActionLabel
      }));

      res.json({ results: finalResults });

    } catch (err: any) {
      console.log("Batch prep generation failed, falling back offline due to API limits.", err);
      // Fallback sequentially
      const fallbackResults = tasks.map((task: any) => {
        const targetTimeStr = task.scheduledTime ? new Date(task.scheduledTime).toLocaleString() : "Unscheduled";
        const fb = getOfflinePrep(task, targetTimeStr);
        return {
          taskId: task.id,
          ...fb
        };
      });
      res.json({ results: fallbackResults });
    }
  });


  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Notice the *all for Express v5 or * for Express v4. We have Express 4.21.2
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
