export const ONBOARDING_STEPS = [
  { n: 1, slug: "basics", title: "The basics", short: "Basics", intro: "A few practical details so we only show you relevant opportunities." },
  { n: 2, slug: "background", title: "Your professional background", short: "Background", intro: "Education, experience, skills and anything else you've done. Little experience is completely fine: projects, volunteering and competitions count." },
  { n: 3, slug: "working-style", title: "Your Working Style", short: "Working style", intro: "There are no right answers. These questions describe the environment you work best in. They don't measure ability or personality, and your individual answers are never shown to employers." },
  { n: 4, slug: "priorities", title: "What matters most", short: "Priorities", intro: "Not every preference matters equally. Tell us what's essential and where you're flexible. This changes how matches are calculated." },
  { n: 5, slug: "interview", title: "A short conversation", short: "Conversation", intro: "Some things a CV can't capture. Answer in your own words; you'll review and edit everything before it's used." },
  { n: 6, slug: "review", title: "Review your profile", short: "Review", intro: "This is how employers will see you. Edit anything, hide sections, and publish when you're ready." },
] as const;

export const EMPLOYER_STEPS = [
  { n: 1, slug: "company", title: "Your company", short: "Company", intro: "The essentials candidates want to know first." },
  { n: 2, slug: "dna", title: "Your Workplace DNA", short: "Workplace DNA", intro: "Help KINDVA understand what your company values. There's no ideal answer; different teams need different people." },
  { n: 3, slug: "priorities", title: "What matters most", short: "Priorities", intro: "Weight each dimension. Matching uses these weights, so different priorities produce different recommendations." },
  { n: 4, slug: "reality", title: "How you currently work", short: "Reality", intro: "Stated values and day-to-day reality can differ. Being honest here leads to better matches and fewer surprises. This is shown to candidates as self-reported." },
  { n: 5, slug: "team", title: "Your team", short: "Team", intro: "Describe what the team already brings, and where another perspective could help. Use aggregated, illustrative information only, never an individual's private data." },
  { n: 6, slug: "job", title: "Your first role", short: "Job", intro: "Publish a role. You can add job-specific working requirements that differ from your overall culture." },
] as const;
