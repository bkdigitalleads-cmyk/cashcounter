// Checks on how a few screens are wired (read as text, since they need React Native to run).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('trial wait: the App Store answer about a free trial has a time limit on every screen that asks', () => {
  const trial = read('src/trial.ts');
  assert.match(trial, /const TRIAL_WAIT_MS = 5000;/);
  assert.match(trial, /export function withTrialWait<T>\(answer: Promise<T>, none: T\): Promise<T> \{\s*return Promise\.race\(/);
  assert.match(read('src/screens/Intro.tsx'), /return withTrialWait\(offerPromise, null\);/);
  assert.match(read('src/screens/Paywall.tsx'), /await withTrialWait\(getTrialEligibleIds\([^;]*\), new Set<string>\(\)\)/);
});

test('tills: changing the currency of the till being counted asks before it clears the count, as Settings does', () => {
  const s = read('src/screens/Tills.tsx');
  assert.match(s, /if \(till && currency !== till\.currency && data\.draft\.tillId === till\.id && !isBlank\(data\.draft\)\) \{\s*Alert\.alert\('Clear the count on screen\?'/);
  assert.match(s, /\{ text: 'Cancel', style: 'cancel' \}, \{ text: 'Clear and change', style: 'destructive', onPress: store \}/);
  // The same question, in the same words, as the one in Settings.
  assert.match(read('src/screens/Settings.tsx'), /Clear the count on screen\?/);
});

test('a new count after a saved one takes its expected amount from the rule in count.ts', () => {
  const data = read('src/data.tsx');
  assert.match(data, /const freshFor = \(t: Till, prev\?: Expected\): Draft => emptyDraft\(t\.id, t\.currency, nextExpected\(prev, t\.float\)\);/);
  assert.match(data, /const next = freshFor\(t, d\.expected\);/, 'used after Save count');
});

