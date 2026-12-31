const PLAYER_AVATAR_STORAGE_KEY = 'react-game-ui:player-avatar';
const MAX_PLAYER_AVATAR_DATA_URL_LENGTH = 200_000;
const PLAYER_AVATAR_DATA_URL_PATTERN = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;

export function isValidPlayerAvatarDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= MAX_PLAYER_AVATAR_DATA_URL_LENGTH &&
    PLAYER_AVATAR_DATA_URL_PATTERN.test(value)
  );
}

export function getStoredPlayerAvatar(): string | undefined {
  if (typeof localStorage === 'undefined') return undefined;

  try {
    const avatarDataUrl = localStorage.getItem(PLAYER_AVATAR_STORAGE_KEY);
    return isValidPlayerAvatarDataUrl(avatarDataUrl) ? avatarDataUrl : undefined;
  } catch {
    return undefined;
  }
}

export function storePlayerAvatar(avatarDataUrl: string): boolean {
  if (typeof localStorage === 'undefined' || !isValidPlayerAvatarDataUrl(avatarDataUrl)) return false;

  try {
    localStorage.setItem(PLAYER_AVATAR_STORAGE_KEY, avatarDataUrl);
    return true;
  } catch {
    return false;
  }
}

export function clearStoredPlayerAvatar(): boolean {
  if (typeof localStorage === 'undefined') return false;

  try {
    localStorage.removeItem(PLAYER_AVATAR_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
