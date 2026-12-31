import type { Server, Socket } from 'socket.io';
import { expect, test, vi } from 'vitest';
import type { CardData, GameParam, Player, RoomState } from '../../src/index.js';
import { registerDeckListeners } from '../../src/server/listener/deck-listener.js';
import { RoomManager } from '../../src/server/room-manager.js';

test('held cards appear face down with their identity masked until reveal', () => {
  const firstPlayer = {
    id: 'room-1_p1',
    name: 'One',
    socketId: 'socket-1',
    color: '#123456',
    cards: [],
    isHolding: false,
    tokens: [],
    resources: [],
    score: 0,
  } as Player;
  const secondPlayer = {
    ...firstPlayer,
    id: 'room-1_p2',
    socketId: 'socket-2',
    cards: [],
  } as Player;
  const card = {
    id: '7-1',
    deckId: 'numberDeck',
    name: '7',
    ownerId: firstPlayer.id,
    location: 'hand',
    drawCondition: ['hand', 'back'],
    playLocation: 'field',
    isFaceUp: false,
    backColor: '#000000',
  } as CardData;
  const secondCard = {
    ...card,
    id: '3-1',
    name: '3',
    ownerId: secondPlayer.id,
  };
  firstPlayer.cards = [card];
  secondPlayer.cards = [secondCard];
  const roomState = {
    gameId: 'numberrace',
    roomId: 'room-1',
    players: [firstPlayer, secondPlayer],
    decks: { numberDeck: [card, secondCard] },
    playFieldCards: { numberDeck: [] },
    discardPile: { numberDeck: [] },
    holdCards: {},
    maxZIndex: 0,
  } as unknown as RoomState;
  const param = {
    gameId: 'numberrace',
    gameIcon: '',
    holdCardsOnField: true,
    onAllPlayersCardHold: (_state, manager) => manager.unholdCards(),
    components: [],
  } as GameParam;
  const emitted: { event: string; data: any }[] = [];
  const io = {
    to: vi.fn(() => ({ emit: (event: string, data: any) => emitted.push({ event, data }) })),
  } as unknown as Server;
  const listeners = new Map<string, (data: any) => void>();
  const socket = {
    id: 'socket-1',
    on: vi.fn((event: string, callback: (data: any) => void) => listeners.set(event, callback)),
  } as unknown as Socket;

  registerDeckListeners(socket, io, { numberrace: param }, new Map([['room-1', roomState]]));
  const secondListeners = new Map<string, (data: any) => void>();
  const secondSocket = {
    id: 'socket-2',
    on: vi.fn((event: string, callback: (data: any) => void) => secondListeners.set(event, callback)),
  } as unknown as Socket;
  registerDeckListeners(secondSocket, io, { numberrace: param }, new Map([['room-1', roomState]]));
  listeners.get('card:hold')?.({
    roomId: 'room-1',
    playerId: firstPlayer.id,
    cardIdsbyDeck: { numberDeck: [card.id] },
  });

  const deckUpdate = emitted.find((entry) => entry.event === 'deck:update:numberDeck')?.data;
  const heldCard = deckUpdate?.playFieldCards[0];
  const clientState = new RoomManager(io, param, roomState).getClientState();
  expect(roomState.players[0].cards).toHaveLength(0);
  expect(roomState.playFieldCards.numberDeck[0].isFaceUp).toBe(false);
  expect(heldCard).toMatchObject({ isFaceUp: false, name: '', description: undefined, frontImage: undefined });
  expect(heldCard.id).not.toBe(card.id);
  expect(clientState.decks.numberDeck[0].name).toBe('');
  expect(clientState.holdCards[firstPlayer.id].numberDeck[0]).not.toBe(card.id);

  secondListeners.get('card:hold')?.({
    roomId: 'room-1',
    playerId: secondPlayer.id,
    cardIdsbyDeck: { numberDeck: [secondCard.id] },
  });

  expect(roomState.playFieldCards.numberDeck).toHaveLength(2);
  expect(roomState.playFieldCards.numberDeck.every((item) => item.isFaceUp)).toBe(true);
  expect(roomState.holdCards).toEqual({});
  expect(roomState.decks.numberDeck[0].name).toBe('7');
});
