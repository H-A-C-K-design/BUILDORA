import { wrapBuildoraFiles, type WebsiteSpec } from "./prompt_templates.ts";

export const POSITIVE_RESPONSE_EXAMPLES: WebsiteSpec[] = [
  {
    id: "guide-react-state-explanation",
    taskType: "positive_guidance",
    projectName: "Buildora API Guidance",
    applicationType: "Developer Assistant",
    framework: "React + TypeScript",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Why is my React counter not updating when I do count = count + 1 inside onClick?",
    assistantResponse: `Great question — this is one of the most common React milestones to click through, and it is easy to fix!

### What Happened
Mutating a plain variable (\`count = count + 1\`) changes the value in memory, but React does not know anything changed, so it skips re-rendering the UI.

### Why \`useState\` Fixes It
Calling the setter returned by \`useState\` tells React two things: store the new value safely across renders, and immediately schedule a UI refresh so the screen stays in sync.

### Working Example
\`\`\`tsx
import React, { useState } from "react";

export function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount((prev) => prev + 1)}>
      Count: {count}
    </button>
  );
}
\`\`\`

### Next Step
Using the functional updater \`(prev) => prev + 1\` also prevents stale values when users click rapidly. Try swapping your variable for \`useState\` and your counter will update right away!`,
  },
  {
    id: "guide-ts-undefined-fix",
    taskType: "positive_guidance",
    projectName: "Buildora API Guidance",
    applicationType: "Developer Assistant",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "TypeScript says 'Object is possibly undefined' on user.name. How do I fix it cleanly?",
    assistantResponse: `Good catch by TypeScript — it is protecting your app from a runtime crash when \`user\` has not loaded yet.

### Why This Happens
Your \`user\` variable can be \`undefined\` (for example, while data is still fetching or when no one is signed in), so reading \`user.name\` directly could fail at runtime.

### Two Clean Solutions
1. **Fallback with optional chaining (great for display labels):**
   \`\`\`ts
   const displayName = user?.name ?? "Guest";
   \`\`\`
2. **Early guard (best when the whole block needs \`user\`):**
   \`\`\`ts
   if (!user) return <p>Loading profile...</p>;
   return <h1>Welcome back, {user.name}!</h1>;
   \`\`\`

### Next Step
Pick optional chaining for simple labels or an early guard for protected views — both keep your TypeScript checks green and your UI resilient.`,
  },
  {
    id: "guide-grid-vs-flex",
    taskType: "positive_guidance",
    projectName: "Buildora API Guidance",
    applicationType: "Developer Assistant",
    framework: "Tailwind CSS",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Should I use CSS Grid or Flexbox for a responsive dashboard card layout?",
    assistantResponse: `You have a great instinct to pick the right layout primitive early — both tools shine when matched to the right axis!

### Quick Rule of Thumb
- **Use CSS Grid** for 2-dimensional layouts (rows **and** columns together), like KPI cards, galleries, or full page dashboards.
- **Use Flexbox** for 1-dimensional alignment (a single row **or** column), like navbars, toolbars, badges, and button groups.

### Recommended Combination
\`\`\`tsx
<section className="grid grid-cols-1 md:grid-cols-3 gap-4">
  <article className="flex items-center justify-between rounded-2xl p-4 border">
    <span>Revenue</span>
    <strong>$84,290</strong>
  </article>
</section>
\`\`\`

### Why This Works Well
Grid handles responsive breakpoints cleanly from mobile to desktop without overflowing, while Flexbox keeps icons, titles, and values aligned neatly inside each card.`,
  },
  {
    id: "guide-api-security-keys",
    taskType: "positive_guidance",
    projectName: "Buildora API Guidance",
    applicationType: "Developer Assistant",
    framework: "Next.js (TypeScript)",
    databasePreference: "Cloud Firestore",
    authRequired: true,
    userRequest: "Where should I store my Gemini API key in a Next.js app so it stays safe?",
    assistantResponse: `Thinking about API key protection up front is a smart move — keeping keys server-side keeps both your app and billing safe.

### Best Practice
- Store private keys in \`.env.local\` **without** the \`NEXT_PUBLIC_\` prefix (for example, \`GEMINI_API_KEY\`).
- Read them **only** inside Server Components, Server Actions, or Route Handlers (\`src/app/api/.../route.ts\`).
- Keep \`.env.local\` in \`.gitignore\` so secrets never reach GitHub.

### Safe Route Handler Pattern
\`\`\`ts
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "API key is not configured on the server." }, { status: 500 });
  }
  const body = await req.json();
  // Call the upstream API from the server using apiKey
  return NextResponse.json({ ok: true, received: Boolean(body?.prompt) });
}
\`\`\`

### Next Step
Have your frontend call \`/api/your-endpoint\` instead of the AI provider directly, and configure the same env var in your hosting provider's dashboard for production.`,
  },
  {
    id: "guide-database-indexing",
    taskType: "positive_guidance",
    projectName: "Buildora API Guidance",
    applicationType: "Developer Assistant",
    framework: "Node.js",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "My projects query gets slow as users add more data. How can I speed it up?",
    assistantResponse: `Great problem to solve early — adding the right index and selecting only what you need usually brings fast, dramatic wins!

### Three Practical Improvements
1. **Add a composite index** on the columns you filter and sort by (e.g. \`user_id\` + \`updated_at DESC\`).
2. **Fetch only needed fields** and paginate with \`LIMIT\` / \`OFFSET\` or cursor pagination instead of loading every row.
3. **Avoid N+1 queries** by fetching related items in one batch query or join.

### Example SQL Index
\`\`\`sql
CREATE INDEX IF NOT EXISTS idx_projects_user_updated
  ON projects (user_id, updated_at DESC);
\`\`\`

### Why It Helps
Instead of scanning the entire table on every page load, the database jumps straight to that user's newest rows in milliseconds. Try checking your slowest query with \`EXPLAIN ANALYZE\` to verify the speedup.`,
  },
  {
    id: "guide-scroll-reveal-accessibility",
    taskType: "positive_guidance",
    projectName: "Buildora API Guidance",
    applicationType: "Developer Assistant",
    framework: "React + Tailwind CSS",
    databasePreference: "None",
    authRequired: false,
    userRequest: "How do I add smooth scroll-reveal animations without hurting accessibility?",
    assistantResponse: `Adding subtle reveal animations makes pages feel polished, and pairing them with reduced-motion support ensures every visitor gets a comfortable experience!

### Key Ingredients
1. **Use \`IntersectionObserver\`** so sections animate once as they enter the viewport rather than running expensive scroll listeners on every pixel.
2. **Keep hero content visible immediately** so above-the-fold text is never stuck invisible.
3. **Respect \`prefers-reduced-motion\`** via Tailwind's \`motion-reduce:transition-none motion-reduce:transform-none\` or a CSS media query.

### Example Pattern
\`\`\`css
@media (prefers-reduced-motion: reduce) {
  .reveal {
    animation: none !important;
    transition: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
}
\`\`\`

### Why It Works Well
Most users enjoy crisp entrance motion, while visitors sensitive to movement immediately see sharp, readable content with zero lag.`,
  },
  {
    id: "init-positive-habit-tracker",
    taskType: "initial_site",
    projectName: "BrightStep Habits",
    applicationType: "Productivity App",
    framework: "React + Tailwind CSS",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Build a clean daily habit tracker with toggleable habits, completion progress bar, and an add habit form.",
    planSummary: "Build an encouraging daily habit tracker with instant progress feedback, category badges, and validated quick-add form.",
    assistantResponse: wrapBuildoraFiles(
      `### Plan
- Great idea — I am building **BrightStep Habits**, a focused daily tracker that rewards consistency with live progress feedback.
- I will create \`src/App.tsx\` with preloaded sample habits, one-click completion toggles, a live completion bar, category filtering, and a quick-add form with inline validation.

### Summary
- Created \`src/App.tsx\`: built a calm, high-contrast habit workspace using React \`useState\` and \`useMemo\` so progress percentage and completed counts update instantaneously.
- **Why this structure works:** Keeping the progress summary pinned at the top reinforces momentum while the filter pills help users focus on wellness, learning, or deep work.

### How It Works
- Click any habit row to mark it complete or undo it, use the category pills to filter, or add a new habit at the top — empty names show a friendly inline hint instead of failing silently.

### Next Steps
- Try adding your own morning habits, or ask next to persist progress in \`localStorage\` or Cloud Firestore!`,
      [
        {
          path: "src/App.tsx",
          content: `import React, { useMemo, useState } from "react";
import { CheckCircle2, Circle, Plus, Sparkles } from "lucide-react";

type Category = "Wellness" | "Learning" | "Focus";

interface Habit {
  id: string;
  title: string;
  category: Category;
  done: boolean;
}

const INITIAL_HABITS: Habit[] = [
  { id: "h1", title: "Drink a glass of water", category: "Wellness", done: true },
  { id: "h2", title: "Read 20 pages", category: "Learning", done: false },
  { id: "h3", title: "Deep work sprint (45 min)", category: "Focus", done: false },
];

const CATEGORIES: Array<"All" | Category> = ["All", "Wellness", "Learning", "Focus"];

export default function App() {
  const [habits, setHabits] = useState<Habit[]>(INITIAL_HABITS);
  const [filter, setFilter] = useState<"All" | Category>("All");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("Focus");
  const [error, setError] = useState<string | null>(null);

  const completedCount = useMemo(() => habits.filter((h) => h.done).length, [habits]);
  const pct = habits.length === 0 ? 0 : Math.round((completedCount / habits.length) * 100);
  const visible = useMemo(
    () => (filter === "All" ? habits : habits.filter((h) => h.category === filter)),
    [filter, habits]
  );

  const toggleHabit = (id: string) => {
    setHabits((prev) => prev.map((h) => (h.id === id ? { ...h, done: !h.done } : h)));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a short habit name to add it to today's list.");
      return;
    }
    setHabits((prev) => [
      { id: \`h-\${Date.now()}\`, title: trimmed, category, done: false },
      ...prev,
    ]);
    setTitle("");
    setError(null);
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#0F172A] px-4 py-10">
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="rounded-3xl bg-[#0D343E] text-white p-6 space-y-3 shadow-md">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200">
            <Sparkles className="w-3.5 h-3.5" />
            BrightStep Daily Momentum
          </div>
          <div className="flex items-end justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-tight">Today&apos;s Habits</h1>
            <p className="text-2xl font-bold tabular-nums">{pct}%</p>
          </div>
          <div className="h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-300"
              style={{ width: \`\${pct}%\` }}
            />
          </div>
          <p className="text-xs text-teal-100">
            {completedCount} of {habits.length} completed — keep going!
          </p>
        </header>

        <form onSubmit={handleAdd} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Add a habit (e.g., 15 min walk)"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-[#0D343E]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              <option value="Wellness">Wellness</option>
              <option value="Learning">Learning</option>
              <option value="Focus">Focus</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0D343E] hover:bg-[#134A58] text-white px-4 py-2 text-sm font-semibold"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </form>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={\`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition \${
                filter === cat
                  ? "bg-[#0D343E] text-white border-[#0D343E]"
                  : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
              }\`}
            >
              {cat}
            </button>
          ))}
        </div>

        <section className="space-y-2.5">
          {visible.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">No habits in this category yet.</p>
              <button
                type="button"
                onClick={() => setFilter("All")}
                className="text-xs font-semibold text-[#0D343E] underline"
              >
                Reset filters
              </button>
            </div>
          ) : (
            visible.map((habit) => (
              <button
                key={habit.id}
                type="button"
                onClick={() => toggleHabit(habit.id)}
                className="w-full rounded-2xl bg-white border border-slate-200 px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:border-[#0D343E]/40 transition"
              >
                <span className="inline-flex items-center gap-3 min-w-0">
                  {habit.done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-300 shrink-0" />
                  )}
                  <span className={\`text-sm font-medium truncate \${habit.done ? "line-through text-slate-400" : "text-slate-900"}\`}>
                    {habit.title}
                  </span>
                </span>
                <span className="rounded-full bg-slate-100 text-slate-600 px-2.5 py-0.5 text-[11px] font-medium shrink-0">
                  {habit.category}
                </span>
              </button>
            ))
          )}
        </section>
      </div>
    </main>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "planner-positive-portfolio",
    taskType: "planner_json",
    projectName: "Arjun Visual Studio",
    applicationType: "Portfolio Website",
    framework: "React + Tailwind CSS",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a portfolio website for a product designer with case studies and contact form.",
    assistantResponse: JSON.stringify({
      summary:
        "Happy to build this! I am planning an editorial product-design portfolio with warm stone surfaces, interactive case-study filtering, and a validated contact form so visitors can browse your work and reach out effortlessly.",
      isIncrementalModification: false,
      designSystem: {
        palette: "bg #EFECE6, surface #FFFFFF, primary #141414, accent #0D343E",
        typography: "Inter with crisp display scale and generous whitespace",
        mood: "Warm editorial minimalism with calm contrast",
      },
      sections: [
        "Sticky Header & Navigation",
        "Layered Hero Overview",
        "Filterable Case Studies Grid",
        "Process Timeline",
        "Validated Contact Form & Footer",
      ],
      interactions: [
        "Category filter pills",
        "Case-study detail modal with Escape dismissal",
        "Inline contact validation with toast confirmation",
      ],
      pages: ["/"],
      apis: [],
      databaseTables: [],
      dependencies: ["lucide-react"],
      filesToWrite: ["src/App.tsx", "src/components/Reveal.tsx", "src/data/mockData.ts"],
    }),
  },
];
