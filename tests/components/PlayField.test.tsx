// @vitest-environment jsdom

import { fireEvent, render } from '@testing-library/react';
import type { Socket } from 'socket.io-client';
import { expect, test, vi } from 'vitest';
import { PlayField } from '../../src/components/PlayField.js';

test('PlayField with dropAction hold submits a dropped card as held', () => {
  const socket = {
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
  } as unknown as Socket;
  const { container } = render(
    <PlayField
      socket={socket}
      roomId="room-1"
      deckId="numberDeck"
      players={[]}
      myPlayerId="player-1"
      dropAction="hold"
    />,
  );
  const dropTarget = container.querySelector('section > div');

  expect(dropTarget).not.toBeNull();
  fireEvent.drop(dropTarget as HTMLElement, {
    dataTransfer: {
      getData: (key: string) => ({ cardId: 'card-1', deckId: 'numberDeck' })[key as 'cardId' | 'deckId'] ?? '',
    },
  });

  expect(socket.emit).toHaveBeenCalledWith('card:hold', {
    roomId: 'room-1',
    playerId: 'player-1',
    cardIdsbyDeck: { numberDeck: ['card-1'] },
  });
});
