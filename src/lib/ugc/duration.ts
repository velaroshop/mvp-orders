import { countWords, splitSentences } from "./normalize";
import type { ModelProfile } from "./types";

export type SentenceTiming = { text: string; words: number; from: number; to: number };

export type DurationResult = {
  words: number;
  sentences: SentenceTiming[];
  speechSeconds: number;
  durationS: number;
  /** The line cannot fit in the longest clip the model makes */
  tooLong: boolean;
  /** Words that fit in the longest clip, for the error message */
  targetWords: number;
};

const START_S = 0.5;
const PAUSE_S = 0.4;
const TAIL_S = 1.0;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Estimated start/end of each spoken sentence: 0.5 s before the first word, 0.4 s between sentences */
export function timeSentences(texts: string[], profile: ModelProfile): SentenceTiming[] {
  const sentences: SentenceTiming[] = [];
  let cursor = START_S;
  for (const text of texts) {
    const words = countWords(text);
    const from = cursor;
    const to = cursor + words / profile.wordsPerSecond;
    sentences.push({ text, words, from: round1(from), to: round1(to) });
    cursor = to + PAUSE_S;
  }
  return sentences;
}

/**
 * Duration of a shot from its line: 0.5 s before the first word, ~2.8 words/s (see the model profile), 0.4 s between sentences
 * and 1 s free at the end (the model cuts a line that runs to the last frame). Clamped to the model's range.
 */
export function computeDuration(line: string, profile: ModelProfile, forcedS?: number): DurationResult {
  const wps = profile.wordsPerSecond;
  const sentences = timeSentences(splitSentences(line), profile);
  const words = sentences.reduce((n, s) => n + s.words, 0);
  const speechSeconds = sentences.length === 0 ? 0 : words / wps + PAUSE_S * (sentences.length - 1);
  const auto =
    sentences.length === 0
      ? profile.minDurationS
      : Math.min(profile.maxDurationS, Math.max(profile.minDurationS, Math.ceil(START_S + speechSeconds + TAIL_S)));
  const durationS = forcedS ? Math.min(profile.maxDurationS, Math.max(profile.minDurationS, forcedS)) : auto;
  return {
    words,
    sentences,
    speechSeconds: round1(speechSeconds),
    durationS,
    tooLong: speechSeconds + START_S + TAIL_S > profile.maxDurationS + 1e-9,
    targetWords: Math.floor((profile.maxDurationS - START_S - TAIL_S) * wps),
  };
}

/**
 * The pace (words per minute) that matches a generated clip: `endS` is when the last word ended, counted from the
 * start of the clip. Same model as computeDuration: 0.5 s before the first word, 0.4 s between sentences.
 * Returns null when the numbers do not make sense.
 */
export function calibrateWpm(line: string, endS: number): number | null {
  const sentences = splitSentences(line);
  const words = sentences.reduce((n, s) => n + countWords(s), 0);
  const speaking = endS - START_S - PAUSE_S * Math.max(0, sentences.length - 1);
  if (words === 0 || !(speaking > 0.5)) return null;
  return Math.round(((words / speaking) * 60) / 5) * 5;
}
