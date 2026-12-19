// Core rules shared by the Worker (which is the source of truth) and the
// client (which uses them for instant feedback before asking the server).

export type Mark = 'correct' | 'present' | 'absent';

export type GameStatus = 'playing' | 'won' | 'lost';

/**
 * Scores a guess against the answer. Handles repeated letters the usual way:
 * exact matches are marked first, then remaining letters are marked present
 * only while unmatched copies remain in the answer.
 */
export function evaluate(guess: string, answer: string): Mark[] {
  const g = [...guess];
  const a = [...answer];
  if (g.length !== a.length) throw new Error('Guess and answer lengths differ');
  const marks: Mark[] = g.map(() => 'absent');
  const remaining = new Map<string, number>();
  for (let i = 0; i < a.length; i++) {
    if (g[i] === a[i]) marks[i] = 'correct';
    else remaining.set(a[i], (remaining.get(a[i]) ?? 0) + 1);
  }
  for (let i = 0; i < g.length; i++) {
    if (marks[i] === 'correct') continue;
    const left = remaining.get(g[i]) ?? 0;
    if (left > 0) {
      marks[i] = 'present';
      remaining.set(g[i], left - 1);
    }
  }
  return marks;
}

export type HardModeViolation =
  | { kind: 'position'; letter: string; position: number }
  | { kind: 'include'; letter: string; count: number };

/**
 * Hard mode: every revealed hint must be used in later guesses.
 * Green letters must stay in place, and yellow letters must be reused
 * (as many copies as have been revealed). Returns the first rule broken.
 */
export function checkHardMode(
  previous: { guess: string; marks: Mark[] }[],
  next: string,
): HardModeViolation | null {
  const n = [...next];
  const required = new Map<string, number>();
  for (const { guess, marks } of previous) {
    const g = [...guess];
    const counts = new Map<string, number>();
    for (let i = 0; i < g.length; i++) {
      if (marks[i] === 'correct' && n[i] !== g[i]) {
        return { kind: 'position', letter: g[i], position: i };
      }
      if (marks[i] !== 'absent') counts.set(g[i], (counts.get(g[i]) ?? 0) + 1);
    }
    for (const [letter, count] of counts) {
      if (count > (required.get(letter) ?? 0)) required.set(letter, count);
    }
  }
  for (const [letter, count] of required) {
    if (n.filter((c) => c === letter).length < count) return { kind: 'include', letter, count };
  }
  return null;
}

export function describeViolation(v: HardModeViolation): string {
  const L = v.letter.toLocaleUpperCase();
  if (v.kind === 'position') return `Letter ${v.position + 1} must be ${L}`;
  return v.count > 1 ? `Guess must contain ${v.count} × ${L}` : `Guess must contain ${L}`;
}

import { splitHangul } from './hangul';
import { digraphChar, DIGRAPHS, getLanguage } from './languages';

const alphabets = new Map<string, Set<string>>();

/**
 * Normalises typed text into a lowercase word for a language. Letters in the
 * language's alphabet are kept; any other accented letter is folded to its
 * base letter ("é" -> "e" in French, but "ñ" stays "ñ" in Spanish), so players
 * can type with or without accents on their phone's keyboard. Anything else
 * is dropped.
 */
export function normalizeWord(input: string, lang: string): string {
  let alphabet = alphabets.get(lang);
  if (!alphabet) {
    alphabet = new Set(getLanguage(lang)?.alphabet ?? 'abcdefghijklmnopqrstuvwxyz');
    alphabets.set(lang, alphabet);
  }
  const fold = getLanguage(lang)?.fold;
  if (getLanguage(lang)?.hangul) input = splitHangul(input);
  let out = '';
  for (let ch of input.normalize('NFC').toLocaleLowerCase(lang)) {
    ch = fold?.[ch] ?? ch;
    if (alphabet.has(ch)) {
      out += ch;
      continue;
    }
    const base = ch.normalize('NFD').replace(/\p{M}/gu, '');
    if (alphabet.has(base)) out += base;
  }
  return joinDigraphs(out, getLanguage(lang)?.digraphs);
}

/** Welsh "llwyd" -> ["ll", "w", "y", "d"] as single characters, reading left to right. */
function joinDigraphs(word: string, digraphs: string[] | undefined): string {
  if (!digraphs) return word;
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const pair = word.slice(i, i + 2);
    if (digraphs.includes(pair)) {
      out += digraphChar(pair);
      i++;
    } else out += word[i];
  }
  return out;
}

/** A tile's letter as people write it: the digraph for Welsh ll and friends, otherwise itself. */
export function displayLetter(ch: string): string {
  const i = ch.charCodeAt(0) - 0xe000;
  return ch.length === 1 && i >= 0 && i < DIGRAPHS.length ? DIGRAPHS[i] : ch;
}

/** A normalised word written out in ordinary letters (digraphs expanded), e.g. for a text field. */
export const expandWord = (word: string) => [...word].map(displayLetter).join('');

export function statusAfter(marks: Mark[][], maxGuesses: number): GameStatus {
  const last = marks.at(-1);
  if (last && last.every((m) => m === 'correct')) return 'won';
  return marks.length >= maxGuesses ? 'lost' : 'playing';
}

/**
 * The letter a hint gives away: one that is in the answer but that no guess
 * has turned yellow or green yet. If every letter has shown up somewhere,
 * one that isn't green in its own column yet. Only the letter is given, not
 * where it goes. Works per tile, so a Welsh digraph or a Korean jamo is one
 * letter. `pick` chooses among the candidates (random on the server).
 */
export function hintLetter(answer: string, guesses: string[], pick: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  const a = [...answer];
  const found = new Set<string>();
  const placed = new Set<number>();
  for (const guess of guesses) {
    if ([...guess].length !== a.length) continue;
    const marks = evaluate(guess, answer);
    [...guess].forEach((ch, i) => {
      if (marks[i] !== 'absent') found.add(ch);
      if (marks[i] === 'correct') placed.add(i);
    });
  }
  let options = [...new Set(a.filter((ch) => !found.has(ch)))];
  if (!options.length) options = [...new Set(a.filter((_, i) => !placed.has(i)))];
  if (!options.length) options = [...new Set(a)];
  return options[Math.min(options.length - 1, Math.max(0, pick(options.length)))];
}
