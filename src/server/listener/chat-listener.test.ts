import type { Player, RoomState } from '@/index.js';
import type { Server, Socket } from 'socket.io';
import { expect, test, vi } from 'vitest';
import { registerChatListeners } from './chat-listener.js';

test('chat messages are attributed to room players and history is limited to 100 messages', () => {
  const player = {
    id: 'room-1_p1',
    name: 'Player One',
    socketId: 'socket-1',
  } as Player;
  const state = { roomId: 'room-1', players: [player], chatHistory: [] } as unknown as RoomState;
  const listeners = new Map<string, (data: any) => void>();
  const emitted: { event: string; data: any }[] = [];
  const socket = {
    id: 'socket-1',
    on: vi.fn((event: string, callback: (data: any) => void) => listeners.set(event, callback)),
    emit: vi.fn((event: string, data: any) => emitted.push({ event, data })),
  } as unknown as Socket;
  const io = {
    to: vi.fn(() => ({ emit: (event: string, data: any) => emitted.push({ event, data }) })),
  } as unknown as Server;

  registerChatListeners(socket, io, new Map([['room-1', state]]));
  listeners.get('chat:send')?.({ roomId: 'room-1', message: '  Hello!  ' });
  listeners.get('chat:history:get')?.({ roomId: 'room-1' });

  expect(state.chatHistory).toHaveLength(1);
  expect(state.chatHistory[0]).toMatchObject({
    playerId: player.id,
    playerName: player.name,
    message: 'Hello!',
  });
  expect(emitted).toContainEqual({ event: 'chat:message', data: state.chatHistory[0] });
  expect(emitted).toContainEqual({ event: 'chat:history', data: state.chatHistory });

  for (let index = 0; index < 101; index += 1) {
    listeners.get('chat:send')?.({ roomId: 'room-1', message: `Message ${index}` });
  }
  expect(state.chatHistory).toHaveLength(100);
  expect(state.chatHistory[0].message).toBe('Message 1');

  const unauthorizedListeners = new Map<string, (data: any) => void>();
  const unauthorizedSocket = {
    id: 'socket-2',
    on: vi.fn((event: string, callback: (data: any) => void) => unauthorizedListeners.set(event, callback)),
  } as unknown as Socket;
  registerChatListeners(unauthorizedSocket, io, new Map([['room-1', state]]));
  unauthorizedListeners.get('chat:send')?.({ roomId: 'room-1', message: 'Not a player' });

  expect(state.chatHistory).toHaveLength(100);
  expect(state.chatHistory[0].message).toBe('Message 1');
});
