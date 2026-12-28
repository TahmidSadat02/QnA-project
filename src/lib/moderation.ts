/**
 * Single configurable banned-words file for Enigma QnA.
 *
 * Edit the arrays below to add or remove blocked words and phrases.
 * Entries work for both Bangla script (Unicode) and Banglish (Bengali in
 * Latin letters), as well as optional English spam/abuse terms.
 *
 * Note: keep entries lowercase for Latin scripts. Multi-word phrases are
 * supported (e.g., "bkash hack" or "বিকাশ হ্যাক").
 */

/** Bangla script (বাংলা) blocked words and phrases. */
export const BANNED_BANGLA_WORDS: readonly string[] = [
  // Common abusive / harassment terms (customize for your community)
  "হারামি",
  "হারামজাদা",
  "কুত্তা",
  "কুত্তার বাচ্চা",
  "শুয়োর",
  "শুয়োরের বাচ্চা",
  "মাগি",
  "খানকি",
  "বেশ্যা",
  "মাদারচোদ",
  "বাইনচোদ",
  "চোদা",
  "চুদ",
  "ভোদা",
  // Scam / spam phrases
  "বিকাশ হ্যাক",
  "নগদ হ্যাক",
  "টাকা দ্বিগুণ",
  "অনলাইন ক্যাসিনো",
  "ফ্রি টাকা",
];

/** Banglish (Bengali written in Latin letters) blocked words and phrases. */
export const BANNED_BANGLISH_WORDS: readonly string[] = [
  // Common abusive / harassment terms (customize for your community)
  "harami",
  "haramjada",
  "kutta",
  "kuttar baccha",
  "shuor",
  "shuyor",
  "magi",
  "khanki",
  "beshya",
  "besha",
  "madarchod",
  "maderchod",
  "bainchod",
  "banchod",
  "choda",
  "chud",
  "bhoda",
  "voda",
  "khankirpola",
  // Scam / spam phrases
  "bkash hack",
  "nagad hack",
  "taka double",
  "free taka",
  "online casino",
];

/** Optional extra Latin/English spam or abuse terms. */
export const BANNED_ENGLISH_WORDS: readonly string[] = [
  // Add English words/phrases here if needed.
];

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\u2060\uFEFF]/g;

/** Canonicalize precomposed vs. decomposed Bangla nukta characters. */
function normalizeBanglaChars(value: string): string {
  return value
    .replace(/\u09A1\u09BC/g, "\u09DC") // ড + ় -> ড়
    .replace(/\u09A2\u09BC/g, "\u09DD") // ঢ + ় -> ঢ়
    .replace(/\u09AF\u09BC/g, "\u09DF"); // য + ় -> য়
}

function normalizeCommon(input: string): string {
  return normalizeBanglaChars(input.normalize("NFC"))
    .replace(ZERO_WIDTH_REGEX, "")
    .toLowerCase();
}

function normalizeLeetspeak(input: string): string {
  return input
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/@/g, "a")
    .replace(/\$/g, "s");
}

function collapseSeparatedLetters(input: string): string {
  return input.replace(
    /(^|[^a-z0-9])([a-z])(?:[._*-]+([a-z])){2,}(?=$|[^a-z0-9])/g,
    (match, prefix: string) => {
      const bare = match.slice(prefix.length).replace(/[._*-]+/g, "");
      return `${prefix}${bare}`;
    }
  );
}

function collapseRepeats(input: string, minRun: 2 | 3): string {
  const regex = minRun === 3 ? /(.)\1{2,}/g : /(.)\1+/g;
  return input.replace(regex, "$1");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Unicode-aware boundary match for Bangla script.
 * JS `\b` only treats ASCII `[A-Za-z0-9_]` as word characters, so Bangla
 * words must be delimited by string edges, whitespace, punctuation, or symbols.
 */
function matchesUnicodeWord(text: string, term: string): boolean {
  const normalizedTerm = normalizeCommon(term).trim();
  if (!normalizedTerm) return false;

  const pattern = normalizedTerm
    .split(/\s+/)
    .map(escapeRegExp)
    .join("[\\s\\p{P}\\p{S}]+");

  const regex = new RegExp(
    `(?:^|[\\s\\p{P}\\p{S}])${pattern}(?:$|[\\s\\p{P}\\p{S}])`,
    "u"
  );
  return regex.test(text);
}

function matchesLatinWord(variants: readonly string[], term: string): boolean {
  const normalizedTerm = term.trim().toLowerCase();
  if (!normalizedTerm) return false;

  const exactPattern = normalizedTerm
    .split(/\s+/)
    .map(escapeRegExp)
    .join("[\\s\\p{P}\\p{S}]+");
  const exactRegex = new RegExp(`(?:^|[^a-z0-9])${exactPattern}(?:$|[^a-z0-9])`, "u");

  if (variants.some((variant) => exactRegex.test(variant))) {
    return true;
  }

  // For longer terms (>= 5 chars), also match when repeated letters vary
  // (e.g., "kuutaa" or "haraamii"), without widening short words like "bal".
  if (normalizedTerm.replace(/\s+/g, "").length >= 5) {
    const squeezedTerm = collapseRepeats(normalizedTerm, 2);
    const squeezedPattern = squeezedTerm
      .split(/\s+/)
      .map(escapeRegExp)
      .join("[\\s\\p{P}\\p{S}]+");
    const squeezedRegex = new RegExp(
      `(?:^|[^a-z0-9])${squeezedPattern}(?:$|[^a-z0-9])`,
      "u"
    );

    if (variants.some((variant) => squeezedRegex.test(collapseRepeats(variant, 2)))) {
      return true;
    }
  }

  return false;
}

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

const BLOCKED_MESSAGE =
  "This text contains language that is not allowed on Enigma QnA.";

export function checkContentModeration(text: string): ModerationResult {
  const normalized = normalizeCommon(text);

  for (const term of BANNED_BANGLA_WORDS) {
    if (matchesUnicodeWord(normalized, term)) {
      return { allowed: false, reason: BLOCKED_MESSAGE };
    }
  }

  const leetspeak = normalizeLeetspeak(normalized);
  const deobfuscated = collapseSeparatedLetters(leetspeak);
  const latinVariants = [
    normalized,
    leetspeak,
    deobfuscated,
    collapseRepeats(deobfuscated, 3),
  ];

  const latinTerms = [...BANNED_BANGLISH_WORDS, ...BANNED_ENGLISH_WORDS];
  for (const term of latinTerms) {
    if (matchesLatinWord(latinVariants, term)) {
      return { allowed: false, reason: BLOCKED_MESSAGE };
    }
  }

  return { allowed: true };
}
