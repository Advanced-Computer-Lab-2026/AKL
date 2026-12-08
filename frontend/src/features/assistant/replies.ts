import type { AssistantPage, AssistantReply } from "./types";

/**
 * No'ta's answers until the AI backend exists. They are worked out here in the
 * browser from the user's own pages, so they are always true; nothing is made up
 * about the user's schedule. Swap `getReply` for an API call once there is one.
 */

/** Extra words people use for a page, keyed by a word in its label. */
const SYNONYMS: Record<string, readonly string[]> = {
  schedule: ["timetable", "class", "lecture", "calendar"],
  dashboard: ["home", "overview"],
  course: ["subject", "module"],
  financ: ["pay", "payment", "fee", "money", "balance", "wallet"],
  graduation: ["graduate", "grad"],
  transcript: ["grade", "gpa", "result"],
  tutorial: ["switch", "swap", "group"],
  notification: ["alert", "inbox", "message"],
  profile: ["account", "password", "setting"],
  exam: ["exit"],
};

const IGNORED_LABEL_WORDS = new Set(["my", "the", "and"]);

const stem = (word: string) => word.toLowerCase().replace(/s$/, "");

function keywordsFor(label: string): string[] {
  const lower = label.toLowerCase();
  const own = lower
    .split(/\s+/)
    .filter((w) => w.length > 2 && !IGNORED_LABEL_WORDS.has(w))
    .map(stem);
  const extra = Object.entries(SYNONYMS)
    .filter(([key]) => lower.includes(key))
    .flatMap(([, words]) => words);
  return [...own, ...extra];
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The page whose label (or synonyms) shares the most words with the question. */
export function findPage(
  question: string,
  pages: readonly AssistantPage[],
): AssistantPage | null {
  const q = question.toLowerCase();
  let best: AssistantPage | null = null;
  let bestScore = 0;
  for (const page of pages) {
    const score = keywordsFor(page.label).filter((kw) =>
      new RegExp(`\\b${escapeRegExp(kw)}s?\\b`).test(q),
    ).length;
    if (score > bestScore) {
      best = page;
      bestScore = score;
    }
  }
  return best;
}

function listPages(pages: readonly AssistantPage[]) {
  const labels = pages.slice(0, 4).map((p) => p.label);
  if (labels.length < 2) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} or ${labels.at(-1)}`;
}

export function greetingFor(firstName: string): AssistantReply {
  return {
    text: `Hi ${firstName}, I am No'ta! Ask me where to find something in Jadwal and I will take you there.`,
    mood: "ok",
  };
}

export function getReply(
  question: string,
  pages: readonly AssistantPage[],
  firstName: string,
): AssistantReply {
  const q = question.trim().toLowerCase();

  if (/^(hi|hey|hello|salam|yo|good (morning|afternoon|evening))\b/.test(q)) {
    return { text: `Hi ${firstName}! What are you looking for?`, mood: "ok" };
  }
  if (/\b(thanks?|thx|shukran|great|nice|love)\b/.test(q)) {
    return { text: "Anytime!", mood: "ok" };
  }
  if (/\b(what can you do|help|who are you|what are you)\b/.test(q)) {
    return {
      text: `I am No'ta, the Jadwal assistant.\nFor now I can point you to pages like ${listPages(pages)}.\nMy AI brain is not connected yet, so I cannot read your schedule or answer questions about it.`,
      mood: "plain",
    };
  }

  const page = findPage(q, pages);
  if (page) {
    return {
      text: `You will find that under ${page.label}.`,
      mood: "ok",
      link: { label: `Open ${page.label}`, to: page.to },
    };
  }

  return {
    text: "I cannot answer that one yet. My AI brain is not connected, so for now I can only point you to pages.\nTry asking where something is, like your schedule or your courses.",
    mood: "bad",
  };
}
