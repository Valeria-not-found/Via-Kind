/** Profile sections a candidate can hide, and choose to share per application. */
export const PROFILE_SECTIONS = [
  "intro",
  "ai_summary",
  "experience",
  "projects",
  "education",
  "skills",
  "languages",
  "goals",
  "working_style",
  "contact",
] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

export const SECTION_LABEL: Record<ProfileSection, string> = {
  intro: "Introduction",
  ai_summary: "Professional summary",
  experience: "Experience",
  projects: "Projects & additional experience",
  education: "Education",
  skills: "Skills & certifications",
  languages: "Languages",
  goals: "Career & development goals",
  working_style: "Working-style profile (dimension summary only)",
  contact: "Contact details",
};

export const SECTION_HELP: Record<ProfileSection, string> = {
  intro: "Your own words about who you are professionally.",
  ai_summary: "The summary you reviewed and approved after the interview.",
  experience: "Jobs and internships.",
  projects: "Projects, volunteering, competitions and activities.",
  education: "Schools, universities and qualifications.",
  skills: "Technical and professional skills, certifications.",
  languages: "Languages and proficiency.",
  goals: "What you want to learn and where you want to grow.",
  working_style:
    "Your position on each working-style dimension and how important it is to you. Your individual questionnaire answers are never shared.",
  contact: "Email address and phone number.",
};

/** Sections shared by default when applying (the candidate can change this per application). */
export const DEFAULT_SHARED: ProfileSection[] = [
  "intro",
  "ai_summary",
  "experience",
  "projects",
  "education",
  "skills",
  "languages",
  "goals",
  "working_style",
];

export const APPLICATION_STATUSES = [
  "submitted",
  "viewed",
  "in_review",
  "interview_requested",
  "offer_received",
  "accepted",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  submitted: "Submitted",
  viewed: "Viewed",
  in_review: "In review",
  interview_requested: "Interview requested",
  offer_received: "Offer received",
  accepted: "Accepted",
  rejected: "Not progressing",
  withdrawn: "Withdrawn",
};

/** Statuses an employer may set. Candidates may only withdraw (or accept an offer). */
export const EMPLOYER_SETTABLE: ApplicationStatus[] = ["viewed", "in_review", "interview_requested", "offer_received", "rejected"];

export const EXPERIENCE_KIND_LABEL = {
  work: "Work",
  internship: "Internship",
  volunteer: "Voluntary work",
  project: "Personal project",
  competition: "Competition",
  activity: "Extracurricular activity",
} as const;
export type ExperienceKind = keyof typeof EXPERIENCE_KIND_LABEL;
