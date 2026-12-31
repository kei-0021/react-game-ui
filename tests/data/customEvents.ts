// tests/data/customEvents.ts
import type { Socket } from 'socket.io';
import type { RoomState } from '../../src/index.js';
import { getNumberRaceWinnerBonus, setNumberRaceWinnerBonus } from './numberRaceSettings.js';

export function customEvents(activeRooms: Map<string, RoomState> = new Map()) {
  const getJoinedNumberRaceRoom = (socket: Socket, roomId: string) => {
    const state = activeRooms.get(roomId);
    if (
      !socket.rooms.has(roomId) ||
      !state ||
      state.gameId !== 'numberrace' ||
      !state.players.some((player) => player.socketId === socket.id)
    ) {
      return undefined;
    }
    return state;
  };

  return {
    'numberrace:bonus:get': (socket: Socket, data: { roomId: string }) => {
      if (!data?.roomId || !getJoinedNumberRaceRoom(socket, data.roomId)) return;
      socket.emit('numberrace:bonus:update', {
        roomId: data.roomId,
        bonusPoints: getNumberRaceWinnerBonus(data.roomId),
      });
    },
    'numberrace:bonus:set': (socket: Socket, data: { roomId: string; bonusPoints: number }) => {
      if (!data?.roomId || !Number.isSafeInteger(data.bonusPoints) || data.bonusPoints < 0) {
        return;
      }

      const state = getJoinedNumberRaceRoom(socket, data.roomId);
      if (!state || state.players.some((player) => player.isHolding)) return;

      setNumberRaceWinnerBonus(data.roomId, data.bonusPoints);
      const update = { roomId: data.roomId, bonusPoints: data.bonusPoints };
      socket.emit('numberrace:bonus:update', update);
      socket.to(data.roomId).emit('numberrace:bonus:update', update);
    },
    'custom:events:1': (socket: Socket) => {
      console.log('Custom Events 1 triggered', socket.id);
    },
    'custom:events:2': (socket: Socket) => {
      console.log('Custom Events 1 triggered', socket.id);
    },
  };
}
