import { wrapBuildoraFiles, type WebsiteSpec } from "./prompt_templates.ts";

const REVEAL_BLOCK = `import React, { useEffect, useRef, useState } from "react";

type Variant = "fade-up" | "slide-left" | "slide-right" | "zoom-in";

export function Reveal({
  children,
  variant = "fade-up",
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  variant?: Variant;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const hidden =
    variant === "slide-left"
      ? "opacity-0 -translate-x-8"
      : variant === "slide-right"
      ? "opacity-0 translate-x-8"
      : variant === "zoom-in"
      ? "opacity-0 scale-95"
      : "opacity-0 translate-y-6";

  return (
    <div
      ref={ref}
      style={{ transitionDelay: \`\${delay}ms\` }}
      className={\`transition-all duration-700 ease-out \${
        visible ? "opacity-100 translate-x-0 translate-y-0 scale-100" : hidden
      } \${className}\`}
    >
      {children}
    </div>
  );
}`;

export const MORE_MODULAR_EXAMPLES: WebsiteSpec[] = [
  {
    id: "mod-education-lms-full",
    taskType: "initial_site",
    projectName: "CodeForge LMS",
    applicationType: "Educational Platform",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Create a detailed online learning website with Navbar, scroll Reveal animations, curriculum filters, live quiz check, progress bars, and Footer.",
    planSummary: "Build a modular learning platform across App.tsx, Reveal.tsx, Navbar.tsx, and Footer.tsx.",
    assistantResponse: wrapBuildoraFiles(
      "Built the CodeForge LMS educational website across `src/App.tsx`, `src/components/Reveal.tsx`, `src/components/Navbar.tsx`, and `src/components/Footer.tsx` featuring track filters, interactive quiz checks, and scroll reveals.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { BookOpen, Award, CheckCircle2, Play, Users, Clock } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

const COURSES = [
  { id: 1, title: "Full-Stack TypeScript & AI Systems", track: "Engineering", lessons: 18, hours: "12h", progress: 72 },
  { id: 2, title: "Zero-Trust Cloud Security", track: "Security", lessons: 14, hours: "9h", progress: 45 },
  { id: 3, title: "Editorial Design & Motion UI", track: "Design", lessons: 12, hours: "7h", progress: 100 },
];

export default function App() {
  const [track, setTrack] = useState("All");
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);
  const visible = COURSES.filter((c) => track === "All" || c.track === track);

  return (
    <div className="min-h-screen bg-[#0D1017] text-slate-100 font-sans">
      <Navbar />
      <main className="max-w-6xl mx-auto px-6 py-12 space-y-14">
        <Reveal variant="fade-up" className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-amber-400 inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" /> Cohort 2027 · Live Labs
            </span>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight mt-2">Master Production Engineering.</h1>
          </div>
          <div className="flex gap-2">
            {["All", "Engineering", "Security", "Design"].map((t) => (
              <button key={t} onClick={() => setTrack(t)} className={\`px-3.5 py-2 rounded-xl text-xs font-semibold \${track === t ? "bg-amber-400 text-black" : "bg-slate-900 border border-white/10"}\`}>{t}</button>
            ))}
          </div>
        </Reveal>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((c, idx) => (
            <Reveal key={c.id} variant="zoom-in" delay={idx * 90} className="p-6 rounded-2xl bg-slate-900/75 border border-white/10 flex flex-col justify-between">
              <div>
                <span className="text-xs font-mono text-amber-300">{c.track}</span>
                <h2 className="font-bold text-lg mt-1 mb-3">{c.title}</h2>
                <div className="flex gap-4 text-xs text-slate-400 mb-4">
                  <span className="inline-flex items-center gap-1"><Play className="w-3.5 h-3.5" /> {c.lessons} lessons</span>
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {c.hours}</span>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5"><span>Progress</span><span>{c.progress}%</span></div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-amber-400 transition-all" style={{ width: \`\${c.progress}%\` }} />
                </div>
              </div>
            </Reveal>
          ))}
        </section>

        <Reveal variant="slide-left" className="p-7 rounded-2xl bg-slate-900 border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6 space-y-2">
            <span className="text-xs font-mono uppercase text-emerald-400 inline-flex items-center gap-1.5"><Award className="w-4 h-4" /> Quick Knowledge Check</span>
            <h3 className="text-xl font-bold">Which hook connects DOM refs to scroll reveals cleanly?</h3>
            <p className="text-xs text-slate-400 inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Over 4,200 builders certified</p>
          </div>
          <div className="md:col-span-6 space-y-2.5">
            {["useEffect + IntersectionObserver", "window.alert polling", "document.write loop"].map((opt, idx) => (
              <button key={opt} onClick={() => setQuizAnswer(idx)} className={\`w-full p-3.5 rounded-xl border text-left text-sm flex justify-between items-center \${quizAnswer === idx ? (idx === 0 ? "border-emerald-400 bg-emerald-500/15" : "border-rose-400 bg-rose-500/15") : "border-white/10 bg-slate-950"}\`}>
                <span>{opt}</span>
                {quizAnswer === idx && idx === 0 && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              </button>
            ))}
          </div>
        </Reveal>
      </main>
      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_BLOCK },
        {
          path: "src/components/Navbar.tsx",
          content: `import React from "react";
import { BookOpen } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 bg-[#0D1017]/90 backdrop-blur border-b border-white/10">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold"><BookOpen className="w-5 h-5 text-amber-400" /> CodeForge LMS</div>
        <span className="text-xs font-mono text-slate-400">Student Workspace</span>
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-white/10 py-8 px-6 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto flex justify-between">
        <span>CodeForge Academy</span>
        <span>Hands-On Full-Stack Curriculum</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-clinic-portal-full",
    taskType: "initial_site",
    projectName: "CarePulse Medical",
    applicationType: "Business Website",
    framework: "Next.js (TypeScript)",
    databasePreference: "PostgreSQL",
    authRequired: true,
    userRequest: "Design a detailed medical clinic website with Navbar, scroll Reveal animations, specialist filtering, patient appointment form, and Footer.",
    planSummary: "Build a detailed healthcare booking web app with modular Navbar, Reveal, Footer, and appointment intake.",
    assistantResponse: wrapBuildoraFiles(
      "Created the CarePulse Medical website with modular `Navbar`, `Reveal`, and `Footer` components, department filtering, and interactive appointment booking in `src/App.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Activity, Calendar, Clock, CheckCircle2, Users } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

const DOCTORS = [
  { id: 1, name: "Dr. Ananya Rao", dept: "Cardiology", slot: "10:00 AM", fee: 120 },
  { id: 2, name: "Dr. Vikram Joshi", dept: "Dermatology", slot: "01:30 PM", fee: 90 },
  { id: 3, name: "Dr. Elena Brooks", dept: "Pediatrics", slot: "04:15 PM", fee: 85 },
];

export default function App() {
  const [dept, setDept] = useState("All");
  const [patientName, setPatientName] = useState("");
  const [selectedDoc, setSelectedDoc] = useState(DOCTORS[0]);
  const [bookedMsg, setBookedMsg] = useState<string | null>(null);

  const visible = DOCTORS.filter((d) => dept === "All" || d.dept === dept);

  const submitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) return;
    setBookedMsg(\`Confirmed \${selectedDoc.slot} with \${selectedDoc.name} for \${patientName.trim()}.\`);
    setPatientName("");
  };

  return (
    <div className="min-h-screen bg-[#F3FAF9] text-slate-900 font-sans">
      <Navbar />
      <main className="max-w-6xl mx-auto px-6 py-12 space-y-12">
        <Reveal variant="fade-up" className="bg-white rounded-3xl border border-teal-100 p-8 flex flex-wrap items-center justify-between gap-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-teal-600 inline-flex items-center gap-1.5">
              <Activity className="w-4 h-4" /> Trusted Clinical Care
            </span>
            <h1 className="text-3xl md:text-5xl font-bold mt-2">Same-Day Specialist Consultations.</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {["All", "Cardiology", "Dermatology", "Pediatrics"].map((d) => (
              <button key={d} onClick={() => setDept(d)} className={\`px-4 py-2 rounded-xl text-xs font-semibold \${dept === d ? "bg-teal-600 text-white" : "bg-teal-50 text-teal-900"}\`}>{d}</button>
            ))}
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((doc, i) => (
            <Reveal key={doc.id} variant="zoom-in" delay={i * 90} className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mb-4"><Users className="w-5 h-5" /></div>
                <span className="text-xs font-semibold uppercase text-teal-600">{doc.dept}</span>
                <h2 className="text-lg font-bold mt-1">{doc.name}</h2>
                <p className="text-xs text-slate-500 mt-2 inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {doc.slot} · \${doc.fee}</p>
              </div>
              <button onClick={() => { setSelectedDoc(doc); setBookedMsg(null); }} className={\`mt-5 py-2.5 rounded-xl text-xs font-semibold \${selectedDoc.id === doc.id ? "bg-teal-700 text-white" : "bg-teal-50 text-teal-800"}\`}>
                {selectedDoc.id === doc.id ? "Selected for Booking" : "Choose Doctor"}
              </button>
            </Reveal>
          ))}
        </div>

        <Reveal variant="slide-right" className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8">
          <h3 className="font-bold text-lg mb-4 inline-flex items-center gap-2"><Calendar className="w-5 h-5 text-teal-600" /> Book with {selectedDoc.name}</h3>
          <form onSubmit={submitBooking} className="flex flex-wrap gap-3">
            <input value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="Patient full name..." className="flex-1 min-w-[240px] border border-slate-300 rounded-xl px-4 py-2.5 text-sm" />
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-bold uppercase tracking-wider">Confirm Appointment</button>
          </form>
          {bookedMsg && <p className="mt-4 text-sm text-emerald-700 font-medium inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {bookedMsg}</p>}
        </Reveal>
      </main>
      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_BLOCK },
        {
          path: "src/components/Navbar.tsx",
          content: `import React from "react";
import { Activity } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-teal-100">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-teal-900"><Activity className="w-5 h-5 text-teal-600" /> CarePulse Clinic</div>
        <span className="text-xs font-mono text-teal-700">Open Today · 8AM – 8PM</span>
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-teal-100 py-8 px-6 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto flex justify-between">
        <span>CarePulse Medical Group</span>
        <span>HIPAA-Ready Scheduling UI</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "mod-restaurant-editorial-full",
    taskType: "initial_site",
    projectName: "Saffron Hearth Dining",
    applicationType: "Business Website",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a complete restaurant website with Navbar, scroll Reveal animations, tasting menu category tabs, interactive table reservation, and Footer.",
    planSummary: "Create a modular restaurant website with animated menu grid, booking card, Navbar, and Footer.",
    assistantResponse: wrapBuildoraFiles(
      "Built the Saffron Hearth fine dining site across `src/App.tsx`, `src/components/Reveal.tsx`, `src/components/Navbar.tsx`, and `src/components/Footer.tsx`.",
      [
        {
          path: "src/App.tsx",
          content: `import React, { useState } from "react";
import { Calendar, Clock, MapPin, Users, CheckCircle2 } from "lucide-react";
import { Navbar } from "./components/Navbar";
import { Reveal } from "./components/Reveal";
import { Footer } from "./components/Footer";

const DISHES = [
  { name: "Smoked Burrata & Fig Tart", course: "Starter", price: 21 },
  { name: "Saffron Butter Wild Sea Bass", course: "Main", price: 44 },
  { name: "Charred Mushroom & Truffle Risotto", course: "Main", price: 36 },
  { name: "Cardamom Crème Brûlée", course: "Dessert", price: 18 },
];

export default function App() {
  const [course, setCourse] = useState("All");
  const [guests, setGuests] = useState(2);
  const [slot, setSlot] = useState("7:30 PM");
  const [confirmed, setConfirmed] = useState(false);

  const visible = DISHES.filter((d) => course === "All" || d.course === course);

  return (
    <div className="min-h-screen bg-[#171311] text-[#F4EFE6] font-sans">
      <Navbar />
      <main className="max-w-6xl mx-auto px-6 py-12 space-y-12">
        <Reveal variant="fade-up" className="border-b border-white/15 pb-8 flex flex-wrap justify-between items-end gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-amber-400">Open-Fire Tasting Kitchen</p>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight mt-2">SAFFRON HEARTH</h1>
          </div>
          <span className="text-xs text-stone-400 inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-amber-400" /> Arts District · Nightly 6–11 PM</span>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Reveal variant="slide-left" className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Evening Menu</h2>
              <div className="flex gap-2">
                {["All", "Starter", "Main", "Dessert"].map((c) => (
                  <button key={c} onClick={() => setCourse(c)} className={\`px-3 py-1 text-xs uppercase border \${course === c ? "bg-amber-400 text-black border-amber-400 font-bold" : "border-white/20"}\`}>{c}</button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-white/10 border-y border-white/10">
              {visible.map((dish) => (
                <div key={dish.name} className="py-4 flex justify-between items-center">
                  <div>
                    <p className="font-medium">{dish.name}</p>
                    <span className="text-xs text-amber-300/80">{dish.course}</span>
                  </div>
                  <span className="font-mono">\${dish.price}</span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal variant="slide-right" delay={120} className="lg:col-span-5 bg-[#221C19] border border-white/10 p-6 h-fit">
            <h3 className="text-lg font-bold mb-4">Reserve Table</h3>
            {confirmed ? (
              <div className="p-4 bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-sm space-y-2">
                <p className="font-semibold inline-flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Reservation Confirmed</p>
                <p>{guests} guests at {slot} tonight.</p>
                <button onClick={() => setConfirmed(false)} className="text-xs underline">Change</button>
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="flex justify-between items-center border border-white/15 p-3">
                  <span className="inline-flex items-center gap-2"><Users className="w-4 h-4" /> Party Size</span>
                  <div className="flex gap-2">
                    {[2, 4, 6].map((n) => (
                      <button key={n} onClick={() => setGuests(n)} className={\`px-2.5 py-0.5 border text-xs \${guests === n ? "bg-amber-400 text-black border-amber-400" : "border-white/20"}\`}>{n}</button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-between items-center border border-white/15 p-3">
                  <span className="inline-flex items-center gap-2"><Clock className="w-4 h-4" /> Time</span>
                  <select value={slot} onChange={(e) => setSlot(e.target.value)} className="bg-[#171311] border border-white/20 px-2 py-1 text-xs">
                    <option>6:30 PM</option><option>7:30 PM</option><option>9:00 PM</option>
                  </select>
                </div>
                <button onClick={() => setConfirmed(true)} className="w-full py-3 bg-amber-400 text-black font-bold text-xs uppercase tracking-widest inline-flex items-center justify-center gap-2">
                  <Calendar className="w-4 h-4" /> Confirm Seating
                </button>
              </div>
            )}
          </Reveal>
        </div>
      </main>
      <Footer />
    </div>
  );
}`,
        },
        { path: "src/components/Reveal.tsx", content: REVEAL_BLOCK },
        {
          path: "src/components/Navbar.tsx",
          content: `import React from "react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 bg-[#171311]/90 backdrop-blur border-b border-white/10">
      <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
        <span className="font-bold tracking-widest uppercase">SAFFRON HEARTH</span>
        <span className="text-xs font-mono text-amber-400">TASTING · WINE · RESERVATIONS</span>
      </div>
    </header>
  );
}`,
        },
        {
          path: "src/components/Footer.tsx",
          content: `import React from "react";

export function Footer() {
  return (
    <footer className="border-t border-white/10 py-8 px-6 text-xs text-stone-500">
      <div className="max-w-6xl mx-auto flex justify-between">
        <span>Saffron Hearth Hospitality</span>
        <span>Crafted Wood-Fire Dining</span>
      </div>
    </footer>
  );
}`,
        },
      ]
    ),
  },
  {
    id: "planner-modular-website",
    taskType: "planner_json",
    projectName: "Lumina Editorial App",
    applicationType: "Portfolio",
    framework: "Next.js (TypeScript)",
    databasePreference: "None",
    authRequired: false,
    userRequest: "Create a detailed portfolio website using modular components, scroll reveal animations, interactive work showcase, and footer.",
    assistantResponse: JSON.stringify({
      summary: "Design modular website across App.tsx, Reveal.tsx scroll animations, Navbar.tsx, and Footer.tsx.",
      isIncrementalModification: false,
      pages: ["/"],
      apis: [],
      databaseTables: [],
      dependencies: ["lucide-react"],
      filesToWrite: ["src/App.tsx", "src/components/Reveal.tsx", "src/components/Navbar.tsx", "src/components/Footer.tsx"],
    }),
  },
];
