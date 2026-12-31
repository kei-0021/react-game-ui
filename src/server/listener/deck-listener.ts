// src/server/server-logic.ts
import { GameParam, RoomState } from '@/index.js';
import { GameId, RoomId } from '@/types/definition.js';
import {
  CardFlipData,
  CardHoldData,
  CardMoveFromFieldData,
  CardMoveOnFieldData,
  CardPlayData,
  DeckDrawData,
} from '@/types/socketData.js';
import { Server, Socket } from 'socket.io';
import { RoomManager } from '../room-manager.js';

/**
 * デッキ・カード操作専用のイベントリスナーを登録する。
 * 山札からのドロー、フィールドへのプレイ、カードの反転（フリップ）など、
 * プレイヤー対戦の核となるアクションを制御する。
 */
export function registerDeckListeners(
  socket: Socket,
  io: Server,
  gameParams: Record<GameId, GameParam>,
  activeRooms: Map<RoomId, RoomState>,
) {
  // カードを引く
  socket.on('deck:draw', (data: DeckDrawData) => {
    const { roomId, deckId, playerId, drawCondition } = data;

    const state = activeRooms.get(roomId);
    if (!state || playerId === null) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);

    if (playerId && state.holdCards[playerId]) {
      roomManager.server_log('card', `${playerId} はカードをホールドしているので、カードを引くことができません`);
      return;
    }

    roomManager.drawCard(deckId, drawCondition, playerId);

    // カスタムフック
    param?.onDeckDraw?.(state, roomManager, data);
  });

  // デッキシャッフル
  socket.on('deck:shuffle', ({ roomId, deckId }) => {
    const state = activeRooms.get(roomId);
    if (!state) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);

    roomManager.shuffleDeck(deckId);
    roomManager.emitDeckUpdate(deckId);
  });

  socket.on('deck:reset', ({ roomId, deckId }) => {
    const state = activeRooms.get(roomId);
    if (!state) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);

    roomManager.server_log('deck', `${deckId} を山札に戻した`);
    state.decks[deckId].forEach((c) => {
      if (c.location === 'discard') {
        c.location = 'deck';
        c.isFaceUp = false;
        c.ownerId = null;
      }
    });
    state.discardPile[deckId] = [];
    roomManager.shuffleDeck(deckId);
    roomManager.emitDeckUpdate(deckId);
  });

  // カードプレイ
  socket.on('card:play', (data: CardPlayData) => {
    const state = activeRooms.get(data.roomId);
    if (!state) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);
    roomManager.playCard(data);
  });

  // カードホールド
  socket.on('card:hold', ({ roomId, playerId, cardIdsbyDeck }: CardHoldData) => {
    const state = activeRooms.get(roomId);
    if (!state) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);

    const player = state.players.find((p) => p.id === playerId);
    if (!player || player.socketId !== socket.id || player.isHolding) return;

    const heldCardsByDeck: Record<string, string[]> = {};
    Object.entries(cardIdsbyDeck).forEach(([deckId, cardIds]) => {
      const ids = Array.isArray(cardIds) ? cardIds : [cardIds];
      const heldIds = param.holdCardsOnField
        ? roomManager.holdCardsOnField(player.id, deckId, ids)
        : ids.filter((cardId) =>
            player.cards.some((card) => card.id === cardId && card.deckId === deckId && card.ownerId === player.id),
          );
      if (heldIds.length === 0) return;

      heldCardsByDeck[deckId] = heldIds;
      roomManager.server_log('card', `${playerId} がカード [${heldIds}] をホールドしました`);
    });
    if (Object.keys(heldCardsByDeck).length === 0) return;

    state.holdCards[player.id] = heldCardsByDeck;
    player.isHolding = true;
    if (param.holdCardsOnField) {
      Object.keys(heldCardsByDeck).forEach((deckId) => roomManager.emitDeckUpdate(deckId));
    }
    roomManager.emitPlayerUpdate();

    // カスタムフック
    const onAllPlayersCardHold = param.onAllPlayersCardHold;
    if (onAllPlayersCardHold && state.players.every((p) => p.isHolding)) {
      onAllPlayersCardHold(state, roomManager);
    }
  });

  // カードをひっくり返す
  socket.on('card:flip', ({ roomId, playerId, cardIds }: CardFlipData) => {
    const state = activeRooms.get(roomId);
    if (!state) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);

    const p = state?.players.find((p) => p.id === playerId);
    if (p) {
      const ids = Array.isArray(cardIds) ? cardIds : [cardIds];
      p.cards.forEach((c) => {
        if (ids.includes(c.id)) {
          c.isFaceUp = !c.isFaceUp;
          roomManager.server_log('card', `${playerId} がカード ${c.id} をひっくり返しました`);
        }
      });
      roomManager.emitPlayerUpdate();
    }

    Object.entries(state.playFieldCards).forEach(([deckId, cards]) => {
      cards.forEach((c) => {
        if (cardIds.includes(c.id)) {
          c.isFaceUp = !c.isFaceUp;
          roomManager.server_log('card', `${playerId} がカード ${c.id} をひっくり返しました`);
        }
      });
      roomManager.emitDeckUpdate(deckId);
    });
  });

  // カード位置同期
  socket.on('card:move-on-field', ({ roomId, deckId, cardId, coordinate, zIndex, rotation }: CardMoveOnFieldData) => {
    const state = activeRooms.get(roomId);
    if (!state) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);

    const card = state?.decks[deckId]?.find((c) => c.id === cardId);
    if (card) {
      card.coordinate = coordinate;
      if (zIndex) {
        card.zIndex = zIndex;
      }
      if (rotation) {
        card.rotation = rotation;
      }
      roomManager.emitDeckUpdate(deckId);
    }
  });

  // フィールドから「手札」または「捨て札」へ移動
  socket.on('card:move-from-field', (data: CardMoveFromFieldData) => {
    const { roomId, deckId, cardId, playerId } = data;

    const state = activeRooms.get(roomId);
    if (!state) return;
    const param = gameParams[state.gameId];
    const roomManager = new RoomManager(io, param, state);

    roomManager.moveFromField(deckId, cardId, playerId);
  });
}
