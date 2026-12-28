export const QUESTION_MAX_LENGTH = 280;
export const ANSWER_MAX_LENGTH = 500;

export const QUESTION_EDIT_WINDOW_MINUTES = 15;
export const QUESTION_EDIT_WINDOW_MS = QUESTION_EDIT_WINDOW_MINUTES * 60 * 1000;

export const QUESTIONS_PER_HOUR_LIMIT = 5;
export const ANSWERS_PER_HOUR_LIMIT = 20;
export const POLL_PER_HOUR_LIMIT = 600;

export const AUTO_HIDE_REPORT_THRESHOLD = 3;

export const DEFAULT_FEED_LIMIT = 20;
export const MAX_FEED_LIMIT = 50;

export type ReportTargetType = "question" | "answer";

/** Public question representation — never includes asker_hash or hidden. */
export interface QuestionDTO {
  id: string;
  text: string;
  answers_private: boolean;
  created_at: string;
  edited_at: string | null;
  is_mine: boolean;
  /** null when answers_private is true and the viewer is not the asker. */
  answer_count: number | null;
}

/** Public answer representation — never includes answerer_hash or hidden. */
export interface AnswerDTO {
  id: string;
  question_id: string;
  text: string;
  created_at: string;
  edited_at: string | null;
  is_mine: boolean;
}

export interface QuestionListResponse {
  questions: QuestionDTO[];
  next_cursor: string | null;
}

export interface QuestionPollResponse {
  count: number;
  questions: QuestionDTO[];
}

export interface QuestionDetailResponse {
  question: QuestionDTO;
  answers: AnswerDTO[];
}

export interface ReportResponse {
  reported: true;
  already_reported: boolean;
  hidden: boolean;
}
