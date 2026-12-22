import type { Db } from "./index";
import { hashPassword } from "../auth/password";
import { DIMENSION_KEYS, type DimensionKey, type GrowthKey, type Importance, type MotivationKey } from "@/lib/matching/dimensions";
import { SCORED_QUESTIONS, deriveDimensionValues, WORKPLACE_DNA, deriveDnaValues, type StoredAnswer } from "@/content/questionnaire";
import { DEFAULT_SHARED } from "@/content/sections";

/**
 * Demo data. Everything here is fictional. The candidates are designed so that
 * the three types of compatibility visibly differ:
 *  - Jonas  → strong DIRECT match with Northvale
 *  - Amara  → low direct, strong COMPLEMENTARY with Northvale's documented team needs
 *  - Mateo  → strong direct with Atelier Loop
 *  - Sofia  → complementary for Atelier Loop (brings structure), developmental fit
 *  - Lena   → strong direct with Fjord & Field (demo candidate account)
 *  - Noah   → little experience, skipped questions, strong DEVELOPMENTAL fit with an apprenticeship
 *  - Elif   → hired at Atelier Loop; demonstrates employee check-ins
 */

export const DEMO_PASSWORD = "kindva-demo";

let clock = Date.now();
const daysAgo = (d: number, h = 10) => {
  const t = new Date(clock - d * 864e5);
  t.setUTCHours(h, (d * 7) % 60, 0, 0);
  return t.toISOString();
};
const uid = () => crypto.randomUUID();

/** Turn intended dimension values into concrete questionnaire answers, so the seed is consistent with the form. */
function answersFromTargets(targets: Partial<Record<DimensionKey, number | null | "depends" | "unsure" | "explore">>): StoredAnswer[] {
  const out: StoredAnswer[] = [];
  for (const q of SCORED_QUESTIONS) {
    const t = targets[q.dimension as DimensionKey];
    if (t === undefined) continue;
    if (t === null || typeof t === "string") {
      out.push({ question_id: q.id, value: null, special: t === null ? "skipped" : t });
      continue;
    }
    if (q.type === "scale") {
      const v = q.reverse ? 1 - t : t;
      out.push({ question_id: q.id, value: Math.round(v * 4) + 1, special: null });
    } else {
      let best = 0;
      let bestD = Infinity;
      q.options.forEach((o, i) => {
        if (typeof o.value === "number" && Math.abs(o.value - t) < bestD) {
          bestD = Math.abs(o.value - t);
          best = i;
        }
      });
      out.push({ question_id: q.id, value: best, special: null });
    }
  }
  return out;
}

interface CandidateSeed {
  email: string;
  name: string;
  headline: string;
  location: string;
  phone?: string;
  availability: string;
  arrangement: "remote" | "hybrid" | "onsite" | "flexible";
  arrangementImportance: Importance;
  employmentTypes: string[];
  industries: string[];
  intro: string;
  aiSummary: string;
  careerGoals: string;
  targets: Partial<Record<DimensionKey, number | null | "depends" | "unsure" | "explore">>;
  importance: Partial<Record<DimensionKey, Importance>>;
  education: { institution: string; qualification: string; subject?: string; start?: string; end?: string; notes?: string }[];
  experience: { kind: string; organisation: string; title: string; start?: string; end?: string; description?: string; achievements?: string }[];
  skills: { name: string; category: "technical" | "professional" | "certification" }[];
  languages: { language: string; level: string }[];
  goals: GrowthKey[];
  motivations: MotivationKey[];
  strengths: { evidence: string; dimension: DimensionKey; direction: "higher" | "lower"; source: "experience" | "interview" | "project" }[];
  teamSize?: string;
  feedback?: string;
  specialisation?: string;
  employed?: { companySlug: string; since: string };
  status?: "published" | "hidden" | "draft";
}

const CANDIDATES: CandidateSeed[] = [
  {
    email: "lena@kindva.demo",
    name: "Lena Hoffmann",
    headline: "Frontend developer · Information Systems graduate",
    location: "Berlin, Germany",
    phone: "+49 30 0000 1024",
    availability: "From February 2027",
    arrangement: "hybrid",
    arrangementImportance: "flexible",
    employmentTypes: ["full_time"],
    industries: ["Software & technology", "Sustainability", "Healthcare"],
    intro:
      "I build interfaces that make complicated things feel simple. During my degree I worked part-time on a patient-scheduling product and maintained an open-source transit app in my spare time. I'm looking for a team where I can take ownership of real features and keep learning from experienced engineers.",
    aiSummary:
      "Frontend developer with two years of working-student experience on a healthcare scheduling product (React, TypeScript). Independently built and maintains an open-source transit app. Prefers autonomy and clear ownership, learns quickly, and wants to deepen engineering expertise with guidance from experienced colleagues.",
    careerGoals: "Grow into a strong full-stack engineer within two to three years, and own a product area end to end.",
    targets: { collaboration: 0.4, autonomy: 0.85, structure: 0.7, pace: 0.6, innovation: 0.75, challenge: 0.6, atmosphere: 0.5, development: 0.9 },
    importance: { autonomy: "essential", development: "important", collaboration: "flexible", structure: "flexible", pace: "flexible", innovation: "important", challenge: "flexible", atmosphere: "flexible" },
    education: [{ institution: "HTW Berlin", qualification: "BSc", subject: "Information Systems", start: "2021-10", end: "2025-09", notes: "Thesis: Accessible appointment booking for older patients" }],
    experience: [
      { kind: "work", organisation: "Sundial Health", title: "Working student, frontend", start: "2023-04", end: "2025-09", description: "Built scheduling features for a patient-booking product in React and TypeScript.", achievements: "Rebuilt the booking flow; mobile completion rate rose from 61% to 78%." },
      { kind: "project", organisation: "Open source", title: "Spree Transit (transit app)", start: "2022-06", description: "A lightweight departures app for Berlin public transport.", achievements: "Around 2,000 monthly users; I maintain it alone." },
    ],
    skills: [
      { name: "TypeScript", category: "technical" },
      { name: "React", category: "technical" },
      { name: "SQL", category: "technical" },
      { name: "Python", category: "technical" },
      { name: "Accessibility (WCAG)", category: "professional" },
      { name: "Figma", category: "technical" },
    ],
    languages: [
      { language: "German", level: "Native" },
      { language: "English", level: "C1" },
    ],
    goals: ["technical_depth", "mentorship", "ownership"],
    motivations: ["learning", "independence", "impact"],
    strengths: [{ evidence: "Independently built and maintains an open-source transit app with around 2,000 monthly users", dimension: "autonomy", direction: "higher", source: "project" }],
    teamSize: "small",
    feedback: "direct",
    specialisation: "specialise",
  },
  {
    email: "jonas@kindva.demo",
    name: "Jonas Weber",
    headline: "Operations analyst · 6 years in parcel logistics",
    location: "Hamburg, Germany",
    availability: "Three months' notice",
    arrangement: "onsite",
    arrangementImportance: "flexible",
    employmentTypes: ["full_time"],
    industries: ["Logistics & supply chain", "Manufacturing"],
    intro:
      "I make operations measurable. For six years I've built the reporting that dispatch teams rely on every morning. I like well-run organisations with clear responsibilities, and I take pride in numbers people can trust.",
    aiSummary:
      "Operations analyst with six years in parcel logistics. Owns daily performance reporting for 14 depots (SQL, Power BI). Values clear processes and stable routines, and is interested in leading a small analytics team.",
    careerGoals: "Lead a small analytics team within a well-structured logistics organisation.",
    targets: { collaboration: 0.5, autonomy: 0.3, structure: 0.15, pace: 0.2, innovation: 0.3, challenge: 0.25, atmosphere: 0.3, development: 0.45 },
    importance: { structure: "important", pace: "important", collaboration: "flexible", autonomy: "flexible", innovation: "flexible", challenge: "flexible", atmosphere: "flexible", development: "flexible" },
    education: [{ institution: "Kühne Logistics University", qualification: "BSc", subject: "Logistics Management", start: "2014-10", end: "2018-07" }],
    experience: [
      { kind: "work", organisation: "Hansa Parcel GmbH", title: "Operations Analyst", start: "2018-09", description: "Daily and weekly performance reporting for 14 depots.", achievements: "Automated the morning depot report, saving dispatch leads about 5 hours a week." },
    ],
    skills: [
      { name: "SQL", category: "technical" },
      { name: "Excel", category: "technical" },
      { name: "Power BI", category: "technical" },
      { name: "SAP", category: "technical" },
      { name: "Process documentation", category: "professional" },
    ],
    languages: [
      { language: "German", level: "Native" },
      { language: "English", level: "B2" },
    ],
    goals: ["leadership", "training"],
    motivations: ["stability", "progression", "responsibility"],
    strengths: [],
    teamSize: "medium",
    feedback: "gradual",
  },
  {
    email: "amara@kindva.demo",
    name: "Amara Okafor",
    headline: "Data analyst · experimentation & pricing",
    location: "Hamburg, Germany",
    availability: "Available now",
    arrangement: "hybrid",
    arrangementImportance: "important",
    employmentTypes: ["full_time"],
    industries: ["Retail & e-commerce", "Logistics & supply chain", "Finance"],
    intro:
      "I'm a data analyst who likes asking 'how do we know?'. At an e-commerce scale-up I set up our experimentation practice and helped teams test ideas instead of arguing about them. I'd like to bring that mindset to a business with real operational complexity.",
    aiSummary:
      "Data analyst with three years at an e-commerce scale-up. Designed and ran more than 40 A/B experiments on checkout and pricing (SQL, Python). Comfortable questioning established assumptions with evidence. Interested in leadership and in working across several business areas.",
    careerGoals: "Lead an analytics function that helps an operational business make evidence-based decisions.",
    targets: { collaboration: 0.6, autonomy: 0.8, structure: 0.8, pace: 0.85, innovation: 0.95, challenge: 0.85, atmosphere: 0.4, development: 0.85 },
    importance: { innovation: "important", autonomy: "important", collaboration: "flexible", structure: "flexible", pace: "flexible", challenge: "important", atmosphere: "flexible", development: "important" },
    education: [{ institution: "Universität Hamburg", qualification: "MSc", subject: "Economics", start: "2019-10", end: "2021-09" }],
    experience: [
      { kind: "work", organisation: "Brightcart", title: "Data Analyst", start: "2021-11", description: "Analytics for checkout, pricing and retention.", achievements: "Set up the experimentation programme; designed and ran 40+ A/B tests. Challenged the marketing attribution model, leading to a revised budget split." },
    ],
    skills: [
      { name: "SQL", category: "technical" },
      { name: "Python", category: "technical" },
      { name: "Excel", category: "technical" },
      { name: "Experiment design", category: "professional" },
      { name: "Tableau", category: "technical" },
    ],
    languages: [
      { language: "English", level: "Native" },
      { language: "German", level: "C1" },
    ],
    goals: ["leadership", "breadth"],
    motivations: ["impact", "learning", "responsibility"],
    strengths: [
      { evidence: "Designed and ran 40+ A/B experiments on checkout and pricing at Brightcart", dimension: "innovation", direction: "higher", source: "experience" },
      { evidence: "Challenged the attribution model used for marketing spend, leading to a revised budget split", dimension: "challenge", direction: "higher", source: "experience" },
    ],
    teamSize: "small",
    feedback: "direct",
    specialisation: "explore",
  },
  {
    email: "mateo@kindva.demo",
    name: "Mateo Rossi",
    headline: "UX researcher · mobility & public services",
    location: "Berlin, Germany",
    availability: "One month's notice",
    arrangement: "hybrid",
    arrangementImportance: "important",
    employmentTypes: ["full_time", "part_time"],
    industries: ["Design & research", "Public sector", "Software & technology"],
    intro:
      "I help teams understand the people they're designing for. I enjoy messy, collaborative work: workshops, synthesis walls and the occasional heated debate about what the data really says.",
    aiSummary:
      "UX researcher with three years in urban mobility. Plans and runs qualitative studies, usability tests and co-design workshops. Thrives in highly collaborative teams that debate openly, and would like to mentor junior researchers.",
    careerGoals: "Grow into a research lead who mentors others and shapes how teams learn from users.",
    targets: { collaboration: 0.9, autonomy: 0.6, structure: 0.8, pace: 0.8, innovation: 0.85, challenge: 0.85, atmosphere: 0.8, development: 0.8 },
    importance: { collaboration: "essential", challenge: "important", innovation: "important", atmosphere: "important", autonomy: "flexible", structure: "flexible", pace: "flexible", development: "flexible" },
    education: [{ institution: "Universität der Künste Berlin", qualification: "MA", subject: "Interaction Design", start: "2019-10", end: "2021-07" }],
    experience: [
      { kind: "work", organisation: "Kiez Mobility", title: "UX Researcher", start: "2021-09", description: "Research for a city e-bike and scooter service.", achievements: "Ran 60+ interviews; research led to a redesigned parking flow that reduced complaints by a third." },
      { kind: "volunteer", organisation: "CityLab Berlin", title: "Volunteer research facilitator", start: "2022-03", end: "2023-03" },
    ],
    skills: [
      { name: "User research", category: "professional" },
      { name: "Usability testing", category: "professional" },
      { name: "Interview facilitation", category: "professional" },
      { name: "Survey design", category: "professional" },
      { name: "Figma", category: "technical" },
    ],
    languages: [
      { language: "Italian", level: "Native" },
      { language: "English", level: "C2" },
      { language: "German", level: "B2" },
    ],
    goals: ["mentoring_others", "leadership"],
    motivations: ["impact", "creative", "learning"],
    strengths: [{ evidence: "Facilitated co-design workshops with residents and city officials", dimension: "collaboration", direction: "higher", source: "experience" }],
    teamSize: "medium",
    feedback: "direct",
  },
  {
    email: "sofia@kindva.demo",
    name: "Sofia Lindqvist",
    headline: "Project coordinator · events & operations",
    location: "Berlin, Germany",
    availability: "From March 2027",
    arrangement: "hybrid",
    arrangementImportance: "flexible",
    employmentTypes: ["full_time"],
    industries: ["Design & research", "Media & creative", "Consulting"],
    intro:
      "I turn good ideas into plans that actually happen. I've coordinated large events with many moving parts, and I love bringing calm and clarity to creative teams.",
    aiSummary:
      "Project coordinator with four years in events. Introduced shared planning processes and documentation that reduced set-up overruns. Prefers clear processes inside a warm, collaborative team, and wants to develop leadership skills.",
    careerGoals: "Move into operations leadership in a creative, collaborative organisation.",
    targets: { collaboration: 0.75, autonomy: 0.5, structure: 0.15, pace: 0.4, innovation: 0.45, challenge: 0.5, atmosphere: 0.7, development: 0.7 },
    importance: { structure: "important", atmosphere: "important", collaboration: "important", autonomy: "flexible", pace: "flexible", innovation: "flexible", challenge: "flexible", development: "important" },
    education: [{ institution: "Stockholm University", qualification: "BA", subject: "Business Administration", start: "2016-08", end: "2019-06" }],
    experience: [
      { kind: "work", organisation: "Nordlicht Events", title: "Project Coordinator", start: "2020-09", description: "Coordination of conferences with up to 3,000 attendees.", achievements: "Introduced a shared planning process and run-books that cut set-up overruns by around 40%." },
    ],
    skills: [
      { name: "Project management", category: "professional" },
      { name: "Process documentation", category: "professional" },
      { name: "Jira", category: "technical" },
      { name: "Stakeholder communication", category: "professional" },
      { name: "Professional Scrum Master I", category: "certification" },
    ],
    languages: [
      { language: "Swedish", level: "Native" },
      { language: "English", level: "C2" },
      { language: "German", level: "B1" },
    ],
    goals: ["leadership", "training"],
    motivations: ["responsibility", "progression", "recognition"],
    strengths: [{ evidence: "Introduced a shared planning process and run-books that cut event set-up overruns by around 40%", dimension: "structure", direction: "lower", source: "experience" }],
    teamSize: "medium",
    feedback: "gradual",
  },
  {
    email: "noah@kindva.demo",
    name: "Noah Schmidt",
    headline: "School leaver · looking for an IT apprenticeship",
    location: "Munich, Germany",
    availability: "From August 2027",
    arrangement: "flexible",
    arrangementImportance: "none",
    employmentTypes: ["apprenticeship", "internship"],
    industries: ["Software & technology", "Sustainability"],
    intro:
      "I finished my Abitur this year and I want to become a software developer. I've taught myself Python, fixed a lot of broken electronics at our local Repair Café and built a sensor dashboard at Jugend hackt.",
    aiSummary:
      "Recent school leaver (Abitur 2025) seeking an IT apprenticeship. Self-taught Python; built an air-quality dashboard at Jugend hackt and a timetable bot used by his school. Volunteers weekly at a Repair Café. Wants structured training and mentoring.",
    careerGoals: "Complete an apprenticeship as an application developer and build software that helps the environment.",
    targets: { collaboration: 0.6, autonomy: "unsure", structure: 0.4, pace: "depends", innovation: 0.7, challenge: "unsure", atmosphere: 0.7, development: 1 },
    importance: { development: "essential", collaboration: "flexible", structure: "flexible", innovation: "flexible", atmosphere: "important" },
    education: [{ institution: "Gymnasium München-Giesing", qualification: "Abitur", start: "2017-09", end: "2025-06", notes: "Advanced courses: Mathematics, Physics" }],
    experience: [
      { kind: "volunteer", organisation: "Repair Café Giesing", title: "Volunteer repairer", start: "2023-01", description: "Help visitors repair electronics every second Saturday." },
      { kind: "competition", organisation: "Jugend hackt 2024", title: "Air-quality sensor dashboard", start: "2024-10", end: "2024-10", achievements: "Team project; presented to a jury of 30 people." },
      { kind: "project", organisation: "Personal project", title: "Timetable bot for my school", start: "2024-02", description: "A Discord bot that posts timetable changes. Used by about 300 students." },
    ],
    skills: [
      { name: "Python", category: "technical" },
      { name: "HTML", category: "technical" },
      { name: "CSS", category: "technical" },
      { name: "Arduino", category: "technical" },
    ],
    languages: [
      { language: "German", level: "Native" },
      { language: "English", level: "B2" },
    ],
    goals: ["mentorship", "training", "technical_depth"],
    motivations: ["learning", "impact", "stability"],
    strengths: [],
    teamSize: "small",
  },
  {
    email: "elif@kindva.demo",
    name: "Elif Demir",
    headline: "Product designer at Atelier Loop",
    location: "Berlin, Germany",
    availability: "Not currently looking",
    arrangement: "hybrid",
    arrangementImportance: "important",
    employmentTypes: ["full_time"],
    industries: ["Design & research"],
    intro: "Product designer focused on public-sector services.",
    aiSummary: "Product designer with four years' experience in service design for public institutions.",
    careerGoals: "Lead design for a public-service product.",
    targets: { collaboration: 0.8, autonomy: 0.7, structure: 0.6, pace: 0.6, innovation: 0.8, challenge: 0.7, atmosphere: 0.7, development: 0.8 },
    importance: { collaboration: "important", innovation: "important" },
    education: [{ institution: "HfG Schwäbisch Gmünd", qualification: "BA", subject: "Interaction Design", start: "2015-10", end: "2019-07" }],
    experience: [{ kind: "work", organisation: "Atelier Loop", title: "Product Designer", start: "2026-08" }],
    skills: [
      { name: "Figma", category: "technical" },
      { name: "Service design", category: "professional" },
    ],
    languages: [
      { language: "German", level: "Native" },
      { language: "Turkish", level: "Native" },
      { language: "English", level: "C1" },
    ],
    goals: ["leadership", "mentoring_others"],
    motivations: ["impact", "creative"],
    strengths: [],
    employed: { companySlug: "atelier-loop", since: "2026-08-01" },
    status: "hidden",
  },
];

interface CompanySeed {
  slug: string;
  name: string;
  color: string;
  industry: string;
  location: string;
  size: string;
  website: string;
  tagline: string;
  description: string;
  mission: string;
  products: string;
  contact: string;
  owner: { email: string; name: string };
  dna: Record<string, number | null>;
  current: Record<string, number | null>;
  realityNote: string;
  importance: Partial<Record<DimensionKey, Importance>>;
  opportunities: GrowthKey[];
  team: {
    name: string;
    size: number;
    strengths: string;
    traits: Partial<Record<DimensionKey, number>>;
    needs: { dimension: DimensionKey; direction: "higher" | "lower"; note: string }[];
    skillGaps: { skill: string; note: string }[];
  };
}

const COMPANIES: CompanySeed[] = [
  {
    slug: "northvale",
    name: "Northvale Freight Systems",
    color: "#2F5D8A",
    industry: "Logistics & supply chain",
    location: "Hamburg, Germany",
    size: "1,000–5,000 employees",
    website: "https://northvale.example",
    tagline: "Freight that arrives when we said it would.",
    description:
      "Northvale plans and runs road and rail freight across Northern Europe for manufacturers and retailers. We are known for reliability: clear processes, careful planning and teams who know exactly what they own.",
    mission: "Make European freight predictable, efficient and lower-carbon.",
    products: "Contract logistics, rail-road intermodal transport, network planning services.",
    contact: "careers@northvale.example",
    owner: { email: "hr@northvale.demo", name: "Katrin Albers" },
    dna: { teamwork: 0.5, efficiency: 0.1, disagreement: 0.15, innovation: 0.5, perspectives: 0.15, structure: 0.1, autonomy: 0.5, development: 0.5, adaptability: 0.1 },
    current: { teamwork: 0.5, efficiency: 0.1, disagreement: 0.15, innovation: 0.15, perspectives: 0.15, structure: 0.1, autonomy: 0.1, development: 0.5, adaptability: 0.1 },
    realityNote:
      "We say we want more independence and gradual innovation, but day to day most analysts still work under close supervision and with established methods. We're working on it.",
    importance: { structure: "essential", atmosphere: "important", pace: "important", autonomy: "important", collaboration: "flexible", innovation: "flexible", challenge: "flexible", development: "flexible" },
    opportunities: ["training", "leadership", "international"],
    team: {
      name: "Operations Analytics",
      size: 7,
      strengths: "Reliable daily reporting, strong process discipline and deep knowledge of our carrier network.",
      traits: { collaboration: 0.5, autonomy: 0.3, structure: 0.1, pace: 0.15, innovation: 0.2, challenge: 0.15, atmosphere: 0.3, development: 0.45 },
      needs: [
        { dimension: "innovation", direction: "higher", note: "Our analysts mostly refine existing reports; we rarely test new approaches to routing or pricing." },
        { dimension: "challenge", direction: "higher", note: "Long-standing assumptions in network planning are seldom questioned." },
      ],
      skillGaps: [{ skill: "Python", note: "Most analysis happens in Excel; nobody on the team works confidently in Python." }],
    },
  },
  {
    slug: "atelier-loop",
    name: "Atelier Loop",
    color: "#B5573B",
    industry: "Design & research",
    location: "Berlin, Germany",
    size: "50–200 employees",
    website: "https://atelierloop.example",
    tagline: "We design public services people actually like using.",
    description:
      "Atelier Loop is a design and research studio working with cities, health insurers and public agencies. We prototype quickly, argue openly about evidence, and work in small mixed teams of researchers, designers and engineers.",
    mission: "Make public services humane, accessible and simple.",
    products: "Service design, user research, digital product development for the public sector.",
    contact: "jobs@atelierloop.example",
    owner: { email: "people@atelierloop.demo", name: "Jana Moreau" },
    dna: { teamwork: 0.9, efficiency: 0.9, disagreement: 0.9, innovation: 0.9, perspectives: 0.9, structure: 0.9, autonomy: 0.5, development: 0.9, adaptability: 0.9 },
    current: { teamwork: 0.9, efficiency: 0.9, disagreement: 0.9, innovation: 0.9, perspectives: 0.9, structure: 0.9, autonomy: 0.5, development: 0.5, adaptability: 0.9 },
    realityNote: "We want to invest more in long-term development, but with project deadlines it is currently a balance rather than a priority.",
    importance: { challenge: "essential", collaboration: "essential", innovation: "important", atmosphere: "important", structure: "flexible", autonomy: "flexible", pace: "flexible", development: "important" },
    opportunities: ["mentorship", "mentoring_others", "breadth", "client_facing", "leadership"],
    team: {
      name: "Product & Research",
      size: 11,
      strengths: "Fast prototyping, deep user insight, energetic debate and a very collaborative culture.",
      traits: { collaboration: 0.9, autonomy: 0.6, structure: 0.9, pace: 0.9, innovation: 0.9, challenge: 0.85, atmosphere: 0.8, development: 0.8 },
      needs: [{ dimension: "structure", direction: "lower", note: "We generate many ideas but lose momentum turning them into reliable plans and documented processes." }],
      skillGaps: [{ skill: "Project management", note: "Nobody on the team has formal project-management experience." }],
    },
  },
  {
    slug: "fjord-field",
    name: "Fjord & Field",
    color: "#3F6B4C",
    industry: "Software & technology",
    location: "Munich, Germany · Remote-first",
    size: "11–50 employees",
    website: "https://fjordfield.example",
    tagline: "Software for farms that regenerate the land.",
    description:
      "We're a 14-person software company building planning tools for regenerative agriculture. Everyone owns their work end to end, sets their own hours and writes things down. We meet in Munich once a month.",
    mission: "Give every farmer the tools to restore their soil.",
    products: "Field planning app, soil-carbon reporting, open agronomy data.",
    contact: "hello@fjordfield.example",
    owner: { email: "hello@fjordfield.demo", name: "Tobias Lind" },
    dna: { teamwork: 0.15, efficiency: 0.5, disagreement: 0.55, innovation: 0.5, perspectives: 0.55, structure: 0.9, autonomy: 0.9, development: 0.5, adaptability: 0.5 },
    current: { teamwork: 0.15, efficiency: 0.5, disagreement: 0.55, innovation: 0.5, perspectives: 0.55, structure: 0.9, autonomy: 0.9, development: 0.5, adaptability: 0.5 },
    realityNote: "",
    importance: { autonomy: "essential", collaboration: "important", structure: "important", innovation: "flexible", challenge: "flexible", atmosphere: "flexible", pace: "flexible", development: "flexible" },
    opportunities: ["ownership", "technical_depth", "mentorship", "training"],
    team: {
      name: "Engineering",
      size: 5,
      strengths: "Highly independent engineers with strong ownership and excellent written communication.",
      traits: { collaboration: 0.2, autonomy: 0.9, structure: 0.9, pace: 0.5, innovation: 0.55, challenge: 0.5, atmosphere: 0.45, development: 0.5 },
      needs: [{ dimension: "collaboration", direction: "higher", note: "We work so independently that pairing and knowledge-sharing rarely happen." }],
      skillGaps: [{ skill: "Accessibility (WCAG)", note: "Our farm app has known accessibility gaps and nobody specialises in this." }],
    },
  },
];

interface JobSeed {
  key: string;
  company: string;
  title: string;
  summary: string;
  description: string;
  responsibilities: string[];
  level: string;
  type: string;
  location: string;
  arrangement: string;
  salary?: [number, number, string?];
  deadlineDays?: number;
  status?: "open" | "closed";
  requirements: { kind: "skill" | "qualification" | "language"; name: string; required: boolean }[];
  opportunities: GrowthKey[];
  overrides?: Partial<Record<DimensionKey, [number, Importance]>>;
  daysAgo: number;
}

const JOBS: JobSeed[] = [
  {
    key: "nv-analyst",
    company: "northvale",
    title: "Operations Analyst",
    summary: "Turn network data into decisions that keep 9,000 weekly shipments on time.",
    description:
      "You'll join our Operations Analytics team of seven and own reporting and analysis for our intermodal network. The work is well-defined and highly visible: planners use your numbers every morning.",
    responsibilities: ["Own daily and weekly performance reporting for the intermodal network", "Analyse delays and recommend process improvements", "Work with planners to define KPIs", "Maintain data quality in our SQL warehouse"],
    level: "mid",
    type: "full_time",
    location: "Hamburg",
    arrangement: "hybrid",
    salary: [52000, 62000],
    deadlineDays: -30,
    requirements: [
      { kind: "skill", name: "SQL", required: true },
      { kind: "skill", name: "Excel", required: true },
      { kind: "language", name: "German (B2)", required: true },
      { kind: "skill", name: "Python", required: false },
      { kind: "skill", name: "Power BI", required: false },
    ],
    opportunities: ["training"],
    daysAgo: 12,
  },
  {
    key: "nv-coordinator",
    company: "northvale",
    title: "Logistics Process Coordinator",
    summary: "Keep our Hamburg hub running smoothly with clear, reliable processes.",
    description: "A structured coordination role at our Hamburg rail hub, with a 12-month training programme.",
    responsibilities: ["Coordinate daily hub operations", "Maintain standard operating procedures", "Support carriers with booking issues"],
    level: "junior",
    type: "full_time",
    location: "Hamburg",
    arrangement: "onsite",
    salary: [42000, 48000],
    requirements: [
      { kind: "skill", name: "Excel", required: true },
      { kind: "language", name: "German (C1)", required: true },
      { kind: "skill", name: "SAP", required: false },
      { kind: "qualification", name: "Logistics", required: false },
    ],
    opportunities: ["training", "mentorship"],
    daysAgo: 20,
  },
  {
    key: "al-uxr",
    company: "atelier-loop",
    title: "Junior UX Researcher",
    summary: "Help design public services by understanding the people who use them.",
    description: "You'll work in a mixed project team, planning and running research with residents, case workers and officials. A senior researcher will mentor you.",
    responsibilities: ["Plan and run interviews and usability tests", "Synthesise findings with the team", "Present insights to clients", "Co-facilitate design workshops"],
    level: "junior",
    type: "full_time",
    location: "Berlin",
    arrangement: "hybrid",
    salary: [45000, 52000],
    requirements: [
      { kind: "skill", name: "User research", required: true },
      { kind: "language", name: "English (C1)", required: true },
      { kind: "skill", name: "Usability testing", required: false },
      { kind: "language", name: "German (B2)", required: false },
    ],
    opportunities: ["mentorship", "client_facing"],
    daysAgo: 6,
  },
  {
    key: "al-ops",
    company: "atelier-loop",
    title: "Product Operations Coordinator",
    summary: "Bring calm, clear planning to a fast-moving, idea-rich studio.",
    description:
      "Our teams are great at generating ideas and less great at turning them into reliable plans. This role exists to change that: you'll design the processes that help a creative team deliver.",
    responsibilities: ["Set up planning and delivery rhythms across projects", "Document processes and decisions", "Coordinate resourcing across teams", "Run retrospectives"],
    level: "mid",
    type: "full_time",
    location: "Berlin",
    arrangement: "hybrid",
    salary: [50000, 58000],
    requirements: [
      { kind: "skill", name: "Project management", required: true },
      { kind: "skill", name: "Jira", required: false },
      { kind: "skill", name: "Scrum", required: false },
    ],
    opportunities: ["leadership", "ownership"],
    overrides: { structure: [0.2, "essential"] },
    daysAgo: 4,
  },
  {
    key: "al-tech",
    company: "atelier-loop",
    title: "Creative Technologist",
    summary: "Prototype ideas in code, fast, alongside designers and researchers.",
    description: "Build interactive prototypes for user testing and client workshops, from clickable flows to working web apps.",
    responsibilities: ["Build interactive prototypes in React", "Pair with designers during discovery", "Help teams test ideas with real users"],
    level: "mid",
    type: "full_time",
    location: "Berlin",
    arrangement: "hybrid",
    salary: [55000, 65000],
    requirements: [
      { kind: "skill", name: "TypeScript", required: true },
      { kind: "skill", name: "React", required: true },
      { kind: "skill", name: "Creative coding", required: false },
    ],
    opportunities: ["breadth", "client_facing"],
    daysAgo: 9,
  },
  {
    key: "al-designer",
    company: "atelier-loop",
    title: "Product Designer",
    summary: "Design services for cities and public agencies.",
    description: "Position filled.",
    responsibilities: ["Design end-to-end service journeys"],
    level: "mid",
    type: "full_time",
    location: "Berlin",
    arrangement: "hybrid",
    salary: [55000, 64000],
    status: "closed",
    requirements: [{ kind: "skill", name: "Figma", required: true }],
    opportunities: ["leadership"],
    daysAgo: 190,
  },
  {
    key: "ff-fullstack",
    company: "fjord-field",
    title: "Full-stack Developer",
    summary: "Own features end to end in our farm-planning app. Fully remote.",
    description:
      "We're looking for an engineer who likes autonomy: you'll pick up problems, write a short proposal, and ship. Mostly TypeScript and React on the front end, Postgres and a little Python on the back end.",
    responsibilities: ["Design and ship features end to end", "Write short technical proposals", "Talk directly with farmers about what they need", "Review code from teammates"],
    level: "junior",
    type: "full_time",
    location: "Remote (EU)",
    arrangement: "remote",
    salary: [58000, 72000],
    requirements: [
      { kind: "skill", name: "TypeScript", required: true },
      { kind: "skill", name: "React", required: true },
      { kind: "skill", name: "PostgreSQL", required: false },
      { kind: "skill", name: "Python", required: false },
    ],
    opportunities: ["ownership", "technical_depth", "mentorship"],
    daysAgo: 15,
  },
  {
    key: "ff-apprentice",
    company: "fjord-field",
    title: "Apprentice Application Developer",
    summary: "A three-year apprenticeship (Fachinformatiker/in) with a dedicated mentor.",
    description:
      "Learn software development properly: vocational school plus real work on our product, with a senior engineer as your mentor. No prior professional experience needed; curiosity is.",
    responsibilities: ["Learn our stack with a mentor", "Ship small features from your first month", "Attend vocational school"],
    level: "entry",
    type: "apprenticeship",
    location: "Munich",
    arrangement: "hybrid",
    salary: [1150, 1350, "month"],
    requirements: [
      { kind: "language", name: "German (B2)", required: true },
      { kind: "skill", name: "Python", required: false },
      { kind: "skill", name: "HTML", required: false },
    ],
    opportunities: ["mentorship", "training", "technical_depth"],
    overrides: { collaboration: [0.6, "important"] },
    daysAgo: 2,
  },
];

const POSTS: { company: string; kind: string; title: string; body: string; style: string; caption?: string; video?: boolean; job?: string; daysAgo: number }[] = [
  { company: "northvale", kind: "tour", title: "Inside our Hamburg control tower", body: "Every morning at 7:30 our planners review the night's network in one room. Here's what that looks like, and why it's quieter than you'd think.", style: "blueprint", caption: "Control tower · 2:14 workplace tour", video: true, daysAgo: 3 },
  { company: "northvale", kind: "achievement", title: "98.2% on-time delivery in 2026", body: "Reliability is a team sport. This year our intermodal network hit its best result yet. Thank you to every planner, driver and analyst.", style: "stat", caption: "98.2%", daysAgo: 10 },
  { company: "northvale", kind: "job", title: "We're hiring an Operations Analyst", body: "Join our Operations Analytics team in Hamburg. Clear ownership, real impact on 9,000 weekly shipments.", style: "job", job: "nv-analyst", daysAgo: 12 },
  { company: "northvale", kind: "employee", title: "Meet Henrik, rail planner for 11 years", body: "“What I value here: you always know who decides what. That makes the hard days easier.”", style: "quote", daysAgo: 18 },
  { company: "atelier-loop", kind: "behind_scenes", title: "Our synthesis wall, week three", body: "Two hundred sticky notes, four researchers, one very strong disagreement about what 'easy' means. This is how we work.", style: "grid", caption: "Project Kiezamt · research synthesis", daysAgo: 1 },
  { company: "atelier-loop", kind: "culture", title: "Disagree early, ship together", body: "We have a rule: if you think an idea is wrong, say so in the first meeting, not the last. Here's how we keep debates useful and kind.", style: "wave", daysAgo: 7 },
  { company: "atelier-loop", kind: "job", title: "Junior UX Researcher, with a mentor from day one", body: "Help us design services for Berlin's residents. You'll learn alongside senior researchers on real projects.", style: "job", job: "al-uxr", daysAgo: 6 },
  { company: "atelier-loop", kind: "event", title: "Open studio evening, 15 January", body: "Come see what we're working on, meet the team, and ask anything. Drinks, prototypes and honest answers.", style: "event", caption: "15 Jan · Berlin-Kreuzberg", daysAgo: 5 },
  { company: "atelier-loop", kind: "project", title: "Redesigning a residence-permit appointment", body: "We cut a 14-step booking process to 5. Here's the research that got us there.", style: "flow", daysAgo: 22 },
  { company: "fjord-field", kind: "culture", title: "How a remote team of 14 makes decisions", body: "Every decision starts with a one-page proposal anyone can comment on for 48 hours. Then the owner decides. No meetings required.", style: "doc", daysAgo: 2 },
  { company: "fjord-field", kind: "employee", title: "Meet Ines, engineer & part-time farmer", body: "“I write code in the morning and check my soil sensors in the afternoon. Nobody here counts hours; we care about outcomes.”", style: "quote", daysAgo: 9 },
  { company: "fjord-field", kind: "job", title: "Apprenticeship: learn to build software with us", body: "Three years, a dedicated mentor, and real work on a product farmers use. No experience required.", style: "job", job: "ff-apprentice", daysAgo: 2 },
  { company: "fjord-field", kind: "tour", title: "Our monthly meet-up on a farm near Munich", body: "Once a month we work together in person, usually somewhere with mud. Here's a short tour of the last one.", style: "field", caption: "Monthly meet-up · 1:38", video: true, daysAgo: 14 },
];

export async function seedDatabase(db: Db) {
  clock = Date.now();
  const pw = hashPassword(DEMO_PASSWORD);
  await db.tx(async () => {
    const companyIds: Record<string, string> = {};
    const teamIds: Record<string, string> = {};
    const employerUserIds: Record<string, string> = {};

    /* Companies */
    for (const c of COMPANIES) {
      const cid = uid();
      companyIds[c.slug] = cid;
      await db.run(
        `INSERT INTO companies (id,name,slug,brand_color,industry,location,size_band,website,tagline,description,mission,products,contact_email,reality_note,onboarding_step,status,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,7,'published',?,?)`,
        cid, c.name, c.slug, c.color, c.industry, c.location, c.size, c.website, c.tagline, c.description, c.mission, c.products, c.contact, c.realityNote || null, daysAgo(200), daysAgo(3),
      );
      const userId = uid();
      employerUserIds[c.slug] = userId;
      await db.run(
        "INSERT INTO users (id,email,password_hash,role,full_name,email_verified_at,is_demo,created_at) VALUES (?,?,?,?,?,?,1,?)",
        userId, c.owner.email, pw, "employer", c.owner.name, daysAgo(200), daysAgo(200),
      );
      await db.run("INSERT INTO account_settings (user_id, updated_at) VALUES (?,?)", userId, daysAgo(200));
      await db.run("INSERT INTO company_members (company_id,user_id,role,created_at) VALUES (?,?,?,?)", cid, userId, "owner", daysAgo(200));

      for (const layer of ["valued", "current"] as const) {
        const answers = layer === "valued" ? c.dna : c.current;
        for (const q of WORKPLACE_DNA) await db.run("INSERT INTO company_dna_answers (company_id,layer,question_id,value,updated_at) VALUES (?,?,?,?,?)", cid, layer, q.id, answers[q.id] ?? null, daysAgo(30));
        const values = deriveDnaValues(answers);
        for (const k of DIMENSION_KEYS) {
          await db.run(
            "INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,reason,source,updated_at) VALUES (?,?,?,?,?,?,?,?)",
            layer === "valued" ? "company_valued" : "company_current", cid, k, values[k] ?? null, layer === "valued" ? (c.importance[k] ?? "flexible") : null, values[k] == null ? "no_preference" : null, "employer_reported", daysAgo(30),
          );
        }
      }
      for (const g of c.opportunities) await db.run("INSERT INTO company_opportunities (company_id,growth_key) VALUES (?,?)", cid, g);

      const tid = uid();
      teamIds[c.slug] = tid;
      await db.run("INSERT INTO team_profiles (id,company_id,name,size,strengths,source,updated_at) VALUES (?,?,?,?,?,'illustrative',?)", tid, cid, c.team.name, c.team.size, c.team.strengths, daysAgo(30));
      for (const [k, v] of Object.entries(c.team.traits)) await db.run("INSERT INTO team_traits (team_id,dimension,value) VALUES (?,?,?)", tid, k, v);
      for (const n of c.team.needs) await db.run("INSERT INTO team_needs (id,team_id,kind,dimension,direction,note) VALUES (?,?,'working_style',?,?,?)", uid(), tid, n.dimension, n.direction, n.note);
      for (const s of c.team.skillGaps) await db.run("INSERT INTO team_needs (id,team_id,kind,skill,note) VALUES (?,?,'skill',?,?)", uid(), tid, s.skill, s.note);
    }

    /* Jobs */
    const jobIds: Record<string, string> = {};
    for (const j of JOBS) {
      const jid = uid();
      jobIds[j.key] = jid;
      const deadline = j.deadlineDays !== undefined ? daysAgo(j.deadlineDays).slice(0, 10) : null;
      await db.run(
        `INSERT INTO jobs (id,company_id,title,summary,description,responsibilities,experience_level,employment_type,location,work_arrangement,salary_min,salary_max,salary_currency,salary_period,deadline,status,team_id,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'EUR',?,?,?,?,?,?)`,
        jid, companyIds[j.company], j.title, j.summary, j.description, j.responsibilities.join("\n"), j.level, j.type, j.location, j.arrangement,
        j.salary?.[0] ?? null, j.salary?.[1] ?? null, j.salary?.[2] ?? "year", deadline, j.status ?? "open", teamIds[j.company], daysAgo(j.daysAgo), daysAgo(j.daysAgo),
      );
      for (const r of j.requirements) await db.run("INSERT INTO job_requirements (id,job_id,kind,name,required) VALUES (?,?,?,?,?)", uid(), jid, r.kind, r.name, r.required ? 1 : 0);
      for (const g of j.opportunities) await db.run("INSERT INTO job_opportunities (job_id,growth_key) VALUES (?,?)", jid, g);
      for (const [k, [v, imp]] of Object.entries(j.overrides ?? {}))
        await db.run("INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,source,updated_at) VALUES ('job',?,?,?,?,'employer_reported',?)", jid, k, v, imp, daysAgo(j.daysAgo));
    }

    /* Posts */
    for (const p of POSTS) {
      await db.run(
        "INSERT INTO company_posts (id,company_id,kind,title,body,media_style,media_caption,is_video,job_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        uid(), companyIds[p.company], p.kind, p.title, p.body, p.style, p.caption ?? null, p.video ? 1 : 0, p.job ? jobIds[p.job] : null, daysAgo(p.daysAgo, 9 + (p.daysAgo % 8)),
      );
    }

    /* Candidates */
    const cand: Record<string, { userId: string; candId: string; name: string }> = {};
    for (const c of CANDIDATES) {
      const userId = uid();
      const candId = uid();
      const key = c.email.split("@")[0];
      cand[key] = { userId, candId, name: c.name };
      await db.run("INSERT INTO users (id,email,password_hash,role,full_name,email_verified_at,is_demo,created_at) VALUES (?,?,?,?,?,?,1,?)", userId, c.email, pw, "candidate", c.name, daysAgo(60), daysAgo(60));
      await db.run("INSERT INTO account_settings (user_id, updated_at) VALUES (?,?)", userId, daysAgo(60));
      await db.run(
        `INSERT INTO candidate_profiles (id,user_id,headline,location,contact_email,phone,availability,work_arrangement,work_arrangement_importance,intro,ai_summary,ai_summary_approved_at,career_goals,team_size_pref,feedback_style,specialisation_pref,cv_file_name,status,onboarding_step,published_at,employment_status,employer_company_id,employed_since,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,7,?,?,?,?,?,?)`,
        candId, userId, c.headline, c.location, c.email, c.phone ?? null, c.availability, c.arrangement, c.arrangementImportance, c.intro, c.aiSummary, daysAgo(40), c.careerGoals,
        c.teamSize ?? null, c.feedback ?? null, c.specialisation ?? null, `${c.name.replace(" ", "_")}_CV.pdf`, c.status ?? "published", daysAgo(40),
        c.employed ? "employed" : "seeking", c.employed ? companyIds[c.employed.companySlug] : null, c.employed?.since ?? null, daysAgo(60), daysAgo(5),
      );
      for (const t of c.employmentTypes) await db.run("INSERT INTO candidate_tags (candidate_id,kind,value) VALUES (?,'employment_type',?)", candId, t);
      for (const t of c.industries) await db.run("INSERT INTO candidate_tags (candidate_id,kind,value) VALUES (?,'industry',?)", candId, t);
      for (const [i, e] of c.education.entries()) await db.run("INSERT INTO candidate_education (id,candidate_id,institution,qualification,subject,start_date,end_date,notes,sort) VALUES (?,?,?,?,?,?,?,?,?)", uid(), candId, e.institution, e.qualification, e.subject ?? null, e.start ?? null, e.end ?? null, e.notes ?? null, i);
      for (const [i, e] of c.experience.entries()) await db.run("INSERT INTO candidate_experience (id,candidate_id,kind,organisation,title,start_date,end_date,description,achievements,sort) VALUES (?,?,?,?,?,?,?,?,?,?)", uid(), candId, e.kind, e.organisation, e.title, e.start ?? null, e.end ?? null, e.description ?? null, e.achievements ?? null, i);
      for (const s of c.skills) await db.run("INSERT INTO candidate_skills (id,candidate_id,name,category) VALUES (?,?,?,?)", uid(), candId, s.name, s.category);
      for (const l of c.languages) await db.run("INSERT INTO candidate_languages (id,candidate_id,language,level) VALUES (?,?,?,?)", uid(), candId, l.language, l.level);
      for (const g of c.goals) await db.run("INSERT INTO candidate_goals (candidate_id,goal_key) VALUES (?,?)", candId, g);
      for (const [i, m] of c.motivations.entries()) await db.run("INSERT INTO candidate_motivations (candidate_id,motivation_key,rank) VALUES (?,?,?)", candId, m, i + 1);
      for (const s of c.strengths) await db.run("INSERT INTO candidate_strengths (id,candidate_id,evidence,dimension,direction,source) VALUES (?,?,?,?,?,?)", uid(), candId, s.evidence, s.dimension, s.direction, s.source);

      const answers = answersFromTargets(c.targets);
      for (const a of answers) await db.run("INSERT INTO questionnaire_answers (candidate_id,question_id,value,special,updated_at) VALUES (?,?,?,?,?)", candId, a.question_id, a.value, a.special, daysAgo(40));
      const derived = deriveDimensionValues(answers);
      for (const k of DIMENSION_KEYS) {
        const d = derived[k];
        await db.run(
          "INSERT INTO preferences (owner_type,owner_id,dimension,value,importance,reason,source,updated_at) VALUES ('candidate',?,?,?,?,?,'questionnaire',?)",
          candId, k, d?.value ?? null, c.importance[k] ?? (d?.value == null ? null : "flexible"), d?.value == null ? (d?.reason ?? "unanswered") : null, daysAgo(40),
        );
      }
    }

    /* Applications, conversations, messages, notifications */
    const app = async (who: string, jobKey: string, statuses: [string, number][], shared = DEFAULT_SHARED) => {
      const aid = uid();
      const created = daysAgo(statuses[0][1]);
      const last = statuses[statuses.length - 1];
      await db.run(
        "INSERT INTO applications (id,job_id,candidate_id,status,consent_at,retention_until,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",
        aid, jobIds[jobKey], cand[who].candId, last[0], created, null, created, daysAgo(last[1]),
      );
      for (const s of shared) await db.run("INSERT INTO application_shared_sections (application_id,section) VALUES (?,?)", aid, s);
      for (const [st, d] of statuses) await db.run("INSERT INTO application_status_history (id,application_id,status,created_at) VALUES (?,?,?,?)", uid(), aid, st, daysAgo(d));
      await db.run(
        "INSERT INTO consent_records (id,user_id,purpose,target_type,target_id,granted,details,created_at) VALUES (?,?,?,?,?,1,?,?)",
        uid(), cand[who].userId, "application_share", "application", aid, `Shared: ${shared.join(", ")}`, created,
      );
      return aid;
    };

    const convo = async (who: string, company: string, jobKey: string, applicationId: string | null, msgs: { from: "c" | "e"; body: string; d: number; h: number; kind?: string; meta?: object }[], readAll = true) => {
      const cid = uid();
      const lastMsg = msgs[msgs.length - 1];
      await db.run("INSERT INTO conversations (id,company_id,candidate_id,application_id,job_id,created_at,last_message_at) VALUES (?,?,?,?,?,?,?)",
        cid, companyIds[company], cand[who].candId, applicationId, jobIds[jobKey], daysAgo(msgs[0].d, msgs[0].h), daysAgo(lastMsg.d, lastMsg.h));
      const eUser = employerUserIds[company];
      await db.run("INSERT INTO conversation_participants (conversation_id,user_id,last_read_at) VALUES (?,?,?)", cid, cand[who].userId, readAll ? daysAgo(lastMsg.d, lastMsg.h + 1) : daysAgo(msgs[0].d, msgs[0].h));
      await db.run("INSERT INTO conversation_participants (conversation_id,user_id,last_read_at) VALUES (?,?,?)", cid, eUser, daysAgo(lastMsg.d, lastMsg.h + 1));
      for (const m of msgs)
        await db.run("INSERT INTO messages (id,conversation_id,sender_user_id,kind,body,meta_json,created_at) VALUES (?,?,?,?,?,?,?)",
          uid(), cid, m.from === "c" ? cand[who].userId : eUser, m.kind ?? "text", m.body, m.meta ? JSON.stringify(m.meta) : null, daysAgo(m.d, m.h));
      return cid;
    };

    const notify = async (userId: string, type: string, title: string, body: string, link: string, d: number, read = true) =>
      await db.run("INSERT INTO notifications (id,user_id,type,title,body,link,read_at,created_at) VALUES (?,?,?,?,?,?,?,?)", uid(), userId, type, title, body, link, read ? daysAgo(d - 0.1) : null, daysAgo(d));

    const lenaFF = await app("lena", "ff-fullstack", [["submitted", 9], ["viewed", 8], ["in_review", 6]]);
    const lenaFFConv = await convo("lena", "fjord-field", "ff-fullstack", lenaFF, [
      { from: "e", body: "Hi Lena, thanks for applying! Your transit app caught our attention. We love people who build things on their own initiative.", d: 6, h: 9 },
      { from: "c", body: "Thank you, Tobias! It started as a weekend project and somehow grew. I'd love to hear more about how the team works day to day.", d: 6, h: 11 },
      { from: "e", body: "Mostly async: we write short proposals, comment for 48 hours, and then the owner decides. Would you be up for a 45-minute video call to talk it through?", d: 5, h: 10 },
      { from: "e", body: "Interview invitation", d: 1, h: 14, kind: "interview_invite", meta: { title: "Intro call with Tobias (co-founder)", when: daysAgo(-3, 13), durationMin: 45, location: "Video call (link shared on confirmation)", status: "pending" } },
    ], false);
    void lenaFFConv;
    await app("lena", "al-tech", [["submitted", 2]]);

    const jonasApp = await app("jonas", "nv-analyst", [["submitted", 11], ["viewed", 10], ["in_review", 8], ["interview_requested", 4]]);
    await convo("jonas", "northvale", "nv-analyst", jonasApp, [
      { from: "e", body: "Hello Mr Weber, thank you for your application. We'd like to invite you to a first interview at our Hamburg office.", d: 4, h: 9 },
      { from: "e", body: "Interview invitation", d: 4, h: 9, kind: "interview_invite", meta: { title: "First interview: Operations Analyst", when: daysAgo(-5, 10), durationMin: 60, location: "Northvale HQ, Hamburg (Am Sandtorkai)", status: "accepted" } },
      { from: "c", body: "Thank you, I've accepted the invitation. Looking forward to it.", d: 3, h: 16 },
    ]);
    await app("amara", "nv-analyst", [["submitted", 7], ["viewed", 5]]);
    const mateoApp = await app("mateo", "al-uxr", [["submitted", 5], ["viewed", 4], ["in_review", 3]]);
    await convo("mateo", "atelier-loop", "al-uxr", mateoApp, [
      { from: "e", body: "Ciao Mateo! Your CityLab volunteering is exactly the kind of thing we love. Quick question: would you be open to a role that's partly client-facing?", d: 3, h: 12 },
      { from: "c", body: "Absolutely. Presenting research to clients is one of my favourite parts of the job.", d: 3, h: 15 },
    ]);
    await app("sofia", "al-ops", [["submitted", 1]]);
    await app("noah", "ff-apprentice", [["submitted", 1]]);
    const elifApp = await app("elif", "al-designer", [["submitted", 180], ["viewed", 178], ["in_review", 175], ["interview_requested", 170], ["offer_received", 160], ["accepted", 158]]);
    void elifApp;

    // Notifications — candidates
    await notify(cand.lena.userId, "interview_invite", "Interview invitation from Fjord & Field", "Intro call with Tobias (co-founder). Please respond.", `/candidate/messages/${lenaFFConv}`, 1, false);
    await notify(cand.lena.userId, "status_changed", "Application in review", "Your application for Full-stack Developer is now in review.", "/candidate/applications", 6, false);
    await notify(cand.lena.userId, "recommendation", "A new company may suit you", "Atelier Loop is hiring a Creative Technologist. See why it may match the way you work.", "/candidate/companies/atelier-loop", 9);
    await notify(cand.lena.userId, "application_submitted", "Application submitted", "Your application for Creative Technologist was sent to Atelier Loop.", "/candidate/applications", 2);
    await notify(cand.jonas.userId, "interview_invite", "Interview invitation from Northvale", "First interview: Operations Analyst", "/candidate/messages", 4);
    await notify(cand.elif.userId, "checkin", "Your December check-in is ready", "Two minutes to reflect on how things are going. Private unless you choose to share.", "/candidate/growth/checkin", 0, false);

    // Notifications — employers
    const nvU = employerUserIds.northvale;
    const alU = employerUserIds["atelier-loop"];
    const ffU = employerUserIds["fjord-field"];
    await notify(nvU, "new_application", "New application: Amara Okafor", "Operations Analyst", "/employer/applications", 7, false);
    await notify(nvU, "recommendation", "A complementary candidate for Operations Analytics", "Amara Okafor brings experience with experimentation your team documented as a gap.", "/employer/candidates", 6, false);
    await notify(nvU, "interview_response", "Jonas Weber accepted your interview invitation", "First interview: Operations Analyst", "/employer/messages", 3);
    await notify(alU, "new_application", "New application: Sofia Lindqvist", "Product Operations Coordinator", "/employer/applications", 1, false);
    await notify(alU, "new_application", "New application: Lena Hoffmann", "Creative Technologist", "/employer/applications", 2, false);
    await notify(alU, "new_message", "New message from Mateo Rossi", "Absolutely. Presenting research to clients is one of my favourite parts…", "/employer/messages", 3);
    await notify(ffU, "new_application", "New application: Noah Schmidt", "Apprentice Application Developer", "/employer/applications", 1, false);
    await notify(ffU, "new_message", "Lena Hoffmann replied", "Thank you, Tobias! It started as a weekend project…", "/employer/messages", 6);

    // Saved candidates
    await db.run("INSERT INTO saved_candidates (company_id,candidate_id,saved_by,created_at) VALUES (?,?,?,?)", companyIds.northvale, cand.amara.candId, nvU, daysAgo(6));

    // Employee check-ins (Elif) — private by default
    const checkins = [
      { period: "2026-09", d: 100, answers: { aligned: 4, autonomy: 3, learning: 5, environment: 4, goalsChanged: "no", skill: "Facilitating workshops" }, note: "First month is intense but good. Need to say no more often." },
      { period: "2026-10", d: 70, answers: { aligned: 4, autonomy: 4, learning: 4, environment: 3, goalsChanged: "no", skill: "Facilitating workshops" }, note: "Too many meetings this month. Blocked Thursday mornings for focus work." },
      { period: "2026-11", d: 40, answers: { aligned: 5, autonomy: 4, learning: 4, environment: 4, goalsChanged: "a_little", skill: "Leading a small project" }, note: "Led my first client workshop! Want more of this.", shared: "I'd like opportunities to lead client workshops and, eventually, a small project." },
    ];
    for (const c of checkins)
      await db.run(
        "INSERT INTO checkins (id,candidate_id,period,answers_json,private_note,shared_summary,shared_with_company_id,shared_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        uid(), cand.elif.candId, c.period, JSON.stringify(c.answers), c.note, c.shared ?? null, c.shared ? companyIds["atelier-loop"] : null, c.shared ? daysAgo(c.d) : null, daysAgo(c.d),
      );
    await db.run("INSERT INTO personal_goals (id,candidate_id,title,progress,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)", uid(), cand.elif.candId, "Lead a client workshop on my own", 60, "active", daysAgo(90), daysAgo(40));
    await db.run("INSERT INTO personal_goals (id,candidate_id,title,progress,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)", uid(), cand.elif.candId, "Complete an accessibility certification", 25, "active", daysAgo(80), daysAgo(40));
    await db.run("INSERT INTO personal_goals (id,candidate_id,title,progress,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)", uid(), cand.elif.candId, "Learn the Berlin public-procurement process", 100, "done", daysAgo(100), daysAgo(60));

    // A data-access log entry so the privacy page has something real to show
    await db.run("INSERT INTO data_access_log (id,actor_user_id,company_id,candidate_id,action,created_at) VALUES (?,?,?,?,?,?)", uid(), ffU, companyIds["fjord-field"], cand.lena.candId, "viewed_application_profile", daysAgo(8));
    await db.run("INSERT INTO data_access_log (id,actor_user_id,company_id,candidate_id,action,created_at) VALUES (?,?,?,?,?,?)", uid(), alU, companyIds["atelier-loop"], cand.lena.candId, "viewed_profile", daysAgo(9));
  });
}
