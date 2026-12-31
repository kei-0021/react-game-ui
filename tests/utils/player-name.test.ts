// @vitest-environment jsdom

import { beforeEach, expect, test } from 'vitest';
import { getStoredPlayerName, MAX_PLAYER_NAME_LENGTH, storePlayerName } from '../../src/utils/player-name.js';

beforeEach(() => {
  localStorage.clear();
});

test('stores a trimmed player name for later room entry', () => {
  expect(storePlayerName('  Seabird  ')).toBe(true);
  expect(getStoredPlayerName()).toBe('Seabird');
});

test('limits stored player names and clears blank values', () => {
  const longName = 'n'.repeat(MAX_PLAYER_NAME_LENGTH + 5);
  expect(storePlayerName(longName)).toBe(true);
  expect(getStoredPlayerName()).toBe('n'.repeat(MAX_PLAYER_NAME_LENGTH));

  expect(storePlayerName('   ')).toBe(true);
  expect(getStoredPlayerName()).toBe('');
});
