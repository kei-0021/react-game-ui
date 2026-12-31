export const MAX_PLAYER_NAME_LENGTH = 32;

const PLAYER_NAME_STORAGE_KEY = 'react-game-ui:player-name';

export function getStoredPlayerName(): string {
  if (typeof localStorage === 'undefined') return '';

  try {
    return (localStorage.getItem(PLAYER_NAME_STORAGE_KEY) ?? '').slice(0, MAX_PLAYER_NAME_LENGTH).trim();
  } catch {
    return '';
  }
}

export function storePlayerName(playerName: string): boolean {
  if (typeof localStorage === 'undefined') return false;

  try {
    const value = playerName.slice(0, MAX_PLAYER_NAME_LENGTH);
    if (value.trim()) {
      localStorage.setItem(PLAYER_NAME_STORAGE_KEY, value);
    } else {
      localStorage.removeItem(PLAYER_NAME_STORAGE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}
