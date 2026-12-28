import { DEFAULT_FEED_LIMIT, MAX_FEED_LIMIT, type ReportTargetType } from "./types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ISO_TIMESTAMP_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

export function isValidIsoTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ISO_TIMESTAMP_REGEX.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}

export function isValidReportTargetType(value: unknown): value is ReportTargetType {
  return value === "question" || value === "answer";
}

export function countCodePoints(text: string): number {
  return Array.from(text).length;
}

export function validateTextInput(
  value: unknown,
  maxLength: number,
  label: string
): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof value !== "string") {
    return { ok: false, error: `${label} must be text.` };
  }

  const normalized = value.replace(/\r\n?/g, "\n").trim();
  const length = countCodePoints(normalized);

  if (length === 0) {
    return { ok: false, error: `${label} cannot be empty.` };
  }

  if (length > maxLength) {
    return {
      ok: false,
      error: `${label} must be ${maxLength} characters or fewer.`,
    };
  }

  return { ok: true, text: normalized };
}

export function parseFeedLimit(raw: string | null): number {
  if (!raw) return DEFAULT_FEED_LIMIT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_FEED_LIMIT;
  return Math.min(parsed, MAX_FEED_LIMIT);
}

export interface FeedCursor {
  createdAt: string;
  id: string;
}

export function encodeCursor(createdAt: string, id: string): string {
  return Buffer.from(`${createdAt}|${id}`, "utf8").toString("base64url");
}

export function decodeCursor(raw: string | null): FeedCursor | null {
  if (!raw) return null;

  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const separatorIndex = decoded.indexOf("|");
    if (separatorIndex <= 0) return null;

    const createdAt = decoded.slice(0, separatorIndex);
    const id = decoded.slice(separatorIndex + 1);

    if (!ISO_TIMESTAMP_REGEX.test(createdAt) || Number.isNaN(Date.parse(createdAt))) {
      return null;
    }

    if (!isValidUuid(id)) {
      return null;
    }

    return { createdAt, id };
  } catch {
    return null;
  }
}
