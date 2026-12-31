// tests/server/numberRaceConfig.ts

import { CardData, GameParam } from 'react-game-ui';
import { RoomConfig, SetupHelper } from 'react-game-ui/server-io-utils';
import { getNumberRaceWinnerBonus } from '../data/numberRaceSettings.js';

export const numberRaceConfig: RoomConfig = {
  gameId: 'numberrace',
  dataFiles: {
    cards: './data/numberCards.json',
  },
  setup: async (loadedData: Record<string, any>): Promise<GameParam> => {
    const helper = new SetupHelper();

    const defaults: Partial<CardData> = {
      location: 'deck',
      drawCondition: ['hand', 'back'],
      playLocation: 'field',
      rotation: 0,
    };

    const numberCards = helper.initializeCards(helper.assertCards(loadedData.cards), defaults);

    return {
      gameId: 'numberrace',
      gameIcon: '🔢',
      maxPlayers: 4,
      holdCardsOnField: true,
      initialHand: { numberDeck: 3 },
      initialDecks: [
        {
          deckId: 'numberDeck',
          name: '数字カード',
          cards: numberCards,
          backColor: '#000000',
        },
      ],
      onAllPlayersCardHold: (state, manager) => {
        const round = Math.max(1, state.currentRoundIndex + 1);
        const plays = state.players.map((player) => {
          const cardId = Object.values(state.holdCards[player.id] ?? {}).flat()[0];
          const card = cardId
            ? Object.values(state.decks)
                .flat()
                .find((item) => item.id === cardId)
            : undefined;

          return { player, card, value: Number(card?.name) || 0 };
        });
        const highestValue = Math.max(...plays.map((play) => play.value));
        const highestCount = plays.filter((play) => play.value === highestValue).length;

        const results = plays.map(({ player, card, value }) => {
          const bonus = value === highestValue && highestCount === 1 ? getNumberRaceWinnerBonus(state.roomId) : 0;
          const points = value * round + bonus;
          manager.addScore(player.id, points);
          return `${player.name}: ${card?.name ?? '-'} × ${round} + ${bonus} = ${points}点`;
        });

        manager.emitSystemMessage(`ラウンド${round}公開: ${results.join(' / ')}`, 0, true);
        manager.unholdCards();
        manager.updateRound();
      },
      checkGameEnd: (state) => state.players.length >= 2 && state.players.every((player) => player.cards.length === 0),
      onGameEnd: (state) => {
        const highScore = Math.max(...state.players.map((player) => player.score ?? 0));
        return {
          winners: state.players.filter((player) => (player.score ?? 0) === highScore).map((player) => player.name),
          scores: state.players.map(({ name, score }) => ({ name, score: score ?? 0 })),
        };
      },
      components: [],
    };
  },
};
