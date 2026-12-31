import type { Socket } from 'socket.io';
import { expect, test, vi } from 'vitest';
import type { RoomState } from '../../src/index.js';
import { customEvents } from '../data/customEvents.js';

test('winner bonus is room-scoped, synchronized, and only accepts room members', () => {
  const roomState = {
    gameId: 'numberrace',
    players: [{ socketId: 'socket-1', isHolding: false }],
  } as unknown as RoomState;
  const events = customEvents(new Map([['room-1', roomState]])) as Record<string, (socket: Socket, data: any) => void>;
  const roomEmits: { event: string; data: unknown }[] = [];
  const socket = {
    id: 'socket-1',
    rooms: new Set(['room-1']),
    emit: vi.fn(),
    to: vi.fn(() => ({ emit: (event: string, data: unknown) => roomEmits.push({ event, data }) })),
  } as unknown as Socket;

  events['numberrace:bonus:get'](socket, { roomId: 'room-1' });
  expect(socket.emit).toHaveBeenLastCalledWith('numberrace:bonus:update', { roomId: 'room-1', bonusPoints: 5 });

  events['numberrace:bonus:set'](socket, { roomId: 'room-1', bonusPoints: 12 });
  expect(socket.emit).toHaveBeenLastCalledWith('numberrace:bonus:update', { roomId: 'room-1', bonusPoints: 12 });
  expect(roomEmits).toEqual([{ event: 'numberrace:bonus:update', data: { roomId: 'room-1', bonusPoints: 12 } }]);

  events['numberrace:bonus:get'](socket, { roomId: 'room-1' });
  expect(socket.emit).toHaveBeenLastCalledWith('numberrace:bonus:update', { roomId: 'room-1', bonusPoints: 12 });

  events['numberrace:bonus:get'](socket, { roomId: 'room-2' });
  expect(socket.emit).toHaveBeenCalledTimes(3);

  roomState.players[0].isHolding = true;
  events['numberrace:bonus:set'](socket, { roomId: 'room-1', bonusPoints: 20 });
  expect(roomEmits).toHaveLength(1);
});
