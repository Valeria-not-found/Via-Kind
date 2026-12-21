/**
 * Monthly employee check-in: short, optional and employee-first.
 * Answers are private to the employee. Nothing here produces a score for employers.
 */
export type CheckinQuestion =
  | { id: string; type: "scale"; prompt: string; low: string; high: string }
  | { id: string; type: "choice"; prompt: string; options: { value: string; label: string }[] }
  | { id: string; type: "text"; prompt: string; placeholder: string };

export const CHECKIN_QUESTIONS: CheckinQuestion[] = [
  { id: "aligned", type: "scale", prompt: "How aligned does your current role feel with your goals?", low: "Not at all", high: "Very aligned" },
  { id: "autonomy", type: "scale", prompt: "Do you have the right amount of independence?", low: "Too little / too much", high: "About right" },
  { id: "learning", type: "scale", prompt: "Have you been learning something new?", low: "Not really", high: "A lot" },
  { id: "environment", type: "scale", prompt: "Does the working environment suit you?", low: "Not well", high: "Very well" },
  { id: "support", type: "scale", prompt: "Do you feel supported when you need help?", low: "Rarely", high: "Always" },
  {
    id: "goalsChanged",
    type: "choice",
    prompt: "Have your preferences or goals changed?",
    options: [
      { value: "no", label: "No" },
      { value: "a_little", label: "A little" },
      { value: "yes", label: "Yes, noticeably" },
    ],
  },
  { id: "skill", type: "text", prompt: "Which skill would you like to develop next?", placeholder: "e.g. Facilitating workshops" },
];

export const CHECKIN_PERIOD_LABEL = (period: string) =>
  new Date(`${period}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
