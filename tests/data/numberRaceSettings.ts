const DEFAULT_WINNER_BONUS = 5;
const winnerBonusByRoom = new Map<string, number>();

export const getNumberRaceWinnerBonus = (roomId: string): number =>
  winnerBonusByRoom.get(roomId) ?? DEFAULT_WINNER_BONUS;

export const setNumberRaceWinnerBonus = (roomId: string, value: number): void => {
  winnerBonusByRoom.set(roomId, value);
};
