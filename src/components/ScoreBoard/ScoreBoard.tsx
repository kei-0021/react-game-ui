// src/components/ScoreBoard/ScoreBoard.tsx
import { CardLocation } from '@/types/cardLocation.js';
import { Player } from '@/types/player.js';
import { CardFlipData, CardHoldData, CardPlayData, GameNextRoundData, GameNextTrunData } from '@/types/socketData.js';
import * as React from 'react';
import { Socket } from 'socket.io-client';
import { CardId, PlayerId, RoomId } from '../../types/definition.js';
import { PlayerListItem } from './PlayerListItem.js';
import scoreBoardStyles from './ScoreBoard.module.css';

type ScoreBoardProps = {
  socket: Socket;
  roomId: RoomId;
  players: Player[];
  className?: string;
  betweenPlayers?: React.ReactNode;
  showCardPreview?: boolean;
  allowCardDrag?: boolean;
  currentPlayerId?: PlayerId | null;
  myPlayerId: PlayerId | null;
  playCardLimit?: number;
  playCardButton?: [boolean, boolean];
  holdButton?: [boolean, boolean];
  holdButtonText?: string;
  flipButton?: [boolean, boolean];
  turnSkipButton?: [boolean, boolean];
  roundSkipButton?: [boolean, boolean];
  size?: { width: number; height: number };
  isDebug?: boolean;
  enabled?: boolean;
};

/**
 * スコアボードコンポーネント
 * プレイヤーの一覧、現在のターン、各プレイヤーのスコアやトークン数を表示する
 * 各ボタンのプロパティは [表示/非表示, 有効/無効] のタプル形式で受け取り、
 * 個別の有効フラグが `enabled` (全体設定) よりも優先して適用される。
 * @param {Socket} socket - Socket.ioのインスタンス
 * @param {RoomId} roomId - 現在のルームID
 * @param {Player[]} players - ルームに参加しているプレイヤーのリスト
 * @param {string} [className] - ルート要素に追加するCSSクラス
 * @param {React.ReactNode} [betweenPlayers] - myPlayerId指定時、自分以外と自分の表示の間に挿入する要素。自分の表示は下に分離される
 * @param {boolean} [showCardPreview=true] - カードホバー時のプレビューを表示するか
 * @param {boolean} [allowCardDrag=false] - プレイボタンを表示しない場合も自分のカードをドラッグ可能にするか
 * @param {PlayerId | null} myPlayerId - ローカルプレイヤーのID
 * @param {PlayerId | null} [currentPlayerId] - 現在の手番のプレイヤーID
 * @param {number} [playCardLimit] - 1ターンにプレイ可能なカードの上限枚数
 * @param {[boolean, boolean]} [playCardButton=[true, true]] - カードプレイボタンの [表示, 有効]
 * @param {[boolean, boolean]} [holdButton=[false, true]] - カードホールドボタンの [表示, 有効]
 * @param {string} [holdButtonText='選択カードをホールドする'] - カードホールドボタンのラベル
 * @param {[boolean, boolean]} [flipButton=[false, true]] - カードをひっくり返すボタンの [表示, 有効]
 * @param {[boolean, boolean]} [turnSkipButton=[false, true]] - ターンスキップボタンの [表示, 有効]
 * @param {[boolean, boolean]} [roundSkipButton=[false, true]] - ラウンドスキップボタンの [表示, 有効]
 * @param {{width: number, height: number}} [size={width: 90, height: 120}] - カードのサイズ
 * @param {boolean} [isDebug=false] - スコアを手動で増減できるようにするかどうか (デバッグ用)
 * @param {boolean} [enabled=true] - 各種操作が全体的に有効かどうかのフラグ (個別設定がない場合のデフォルト)
 */
export function ScoreBoard({
  socket,
  roomId,
  myPlayerId,
  currentPlayerId,
  players,
  className,
  betweenPlayers,
  showCardPreview = true,
  allowCardDrag = false,
  playCardLimit,
  playCardButton = [true, true],
  holdButton = [false, true],
  holdButtonText = '選択カードをホールドする',
  flipButton = [false, true],
  turnSkipButton = [false, true],
  roundSkipButton = [false, true],
  size = { width: 90, height: 120 },
  isDebug = false,
  enabled = true,
}: ScoreBoardProps) {
  const displayedPlayers: Player[] = React.useMemo(() => {
    return (players || []).map((p: Player) => ({
      ...p,
      score: p.score ?? 0,
      cards: p.cards ?? [],
      resources: p.resources ?? [],
      tokens: p.tokens ?? [],
    }));
  }, [players]);

  const shouldSeparateSelf = betweenPlayers !== undefined && myPlayerId !== null;
  const otherPlayers = shouldSeparateSelf
    ? displayedPlayers.filter((player) => player.id !== myPlayerId)
    : displayedPlayers;
  const selfPlayer = shouldSeparateSelf ? displayedPlayers.find((player) => player.id === myPlayerId) : undefined;

  const [selectedCards, setSelectedCards] = React.useState<CardId[]>([]);
  const [heldCards, setHeldCards] = React.useState<CardId[]>([]);

  const toggleCardSelection = React.useCallback((cardId: CardId, isOwner: boolean) => {
    if (!isOwner) return;
    setSelectedCards((prev) => (prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]));
  }, []);

  const playSelectedCards = React.useCallback(
    ({ isHold = false } = {}) => {
      if (selectedCards.length === 0 || !myPlayerId) return;
      if (playCardLimit !== undefined && selectedCards.length > playCardLimit) return;

      const myPlayer = displayedPlayers.find((p) => p.id === myPlayerId);
      if (!myPlayer) return;

      const cardsByDeck: Record<string, string[]> = {};
      let targetPlayLocation: CardLocation | undefined;

      if (isHold && myPlayer.isHolding == true) return;

      selectedCards.forEach((cardId) => {
        const card = myPlayer.cards.find((c) => c.id === cardId);
        if (!card) return;
        if (!targetPlayLocation) targetPlayLocation = card.playLocation as CardLocation;
        if (!cardsByDeck[card.deckId]) cardsByDeck[card.deckId] = [];
        cardsByDeck[card.deckId].push(card.id);
        if (isHold) setHeldCards((prev) => [...prev, card.id]);
      });

      if (isHold == true) {
        socket.emit('card:hold', { roomId: roomId, playerId: myPlayerId, cardIdsbyDeck: cardsByDeck } as CardHoldData);
        setSelectedCards([]);
        return;
      }

      if (!targetPlayLocation) return;
      const finalLocation: CardLocation = targetPlayLocation;

      Object.entries(cardsByDeck).forEach(([deckId, cardIds]) => {
        socket.emit('card:play', {
          roomId,
          deckId,
          cardIds,
          playerId: myPlayerId,
          playLocation: finalLocation,
          coordinate: { x: 50, y: 50 },
        } as CardPlayData);
      });

      setSelectedCards([]);
    },
    [selectedCards, myPlayerId, displayedPlayers, socket, roomId, playCardLimit],
  );

  const flipSelectedCards = React.useCallback(() => {
    if (selectedCards.length === 0 || !myPlayerId) return;
    socket.emit('card:flip', { roomId, playerId: myPlayerId, cardIds: selectedCards } as CardFlipData);
    setSelectedCards([]);
  }, [selectedCards, myPlayerId, socket, roomId]);

  // 各ボタンの状態を分解
  const [showPlay, canPlay] = playCardButton;
  const [showHold, canHold] = holdButton;
  const [showFlip, canFlip] = flipButton;
  const [showTurnSkip, canTurnSkip] = turnSkipButton;
  const [showRoundSkip, canRoundSkip] = roundSkipButton;

  // 無効判定ロジック：個別設定がある場合はそちらを優先、なければ全体のenabledを参照
  const isPlayDisabled = (canPlay !== undefined ? !canPlay : !enabled) || selectedCards.length === 0;
  const isHoldDisabled = (canHold !== undefined ? !canHold : !enabled) || selectedCards.length === 0;
  const isFlipDisabled = (canFlip !== undefined ? !canFlip : !enabled) || selectedCards.length === 0;
  const isTurnSkipDisabled = canTurnSkip !== undefined ? !canTurnSkip : !enabled;
  const isRoundSkipDisabled = canRoundSkip !== undefined ? !canRoundSkip : !enabled;

  const isOverLimit = playCardLimit !== undefined && selectedCards.length > playCardLimit;

  const renderPlayer = (player: Player) => (
    <PlayerListItem
      socket={socket}
      roomId={roomId}
      key={player.id}
      player={player}
      currentPlayerId={currentPlayerId}
      myPlayerId={myPlayerId}
      playCardButton={playCardButton}
      selectedCards={selectedCards}
      heldCards={heldCards}
      toggleCardSelection={toggleCardSelection}
      size={size}
      isDebug={isDebug}
      enabled={enabled}
      showCardPreview={showCardPreview}
      allowCardDrag={allowCardDrag}
    />
  );

  return (
    <div className={[scoreBoardStyles.scoreBoardContainer, className].filter(Boolean).join(' ')}>
      <ul className={scoreBoardStyles.playerList}>{otherPlayers.map(renderPlayer)}</ul>

      {shouldSeparateSelf && betweenPlayers}

      {selfPlayer && <ul className={scoreBoardStyles.playerList}>{renderPlayer(selfPlayer)}</ul>}

      <div className={scoreBoardStyles.buttonArea}>
        {isOverLimit && (
          <p className={scoreBoardStyles.limitMessage}>一度に出せるカードは {playCardLimit} 枚までです</p>
        )}

        <div className={scoreBoardStyles.buttonGroup}>
          {showPlay && (
            <button onClick={() => playSelectedCards()} disabled={isPlayDisabled || isOverLimit}>
              選択カードを出す
            </button>
          )}
          {showHold && (
            <button onClick={() => playSelectedCards({ isHold: true })} disabled={isHoldDisabled || isOverLimit}>
              {holdButtonText}
            </button>
          )}
          {showFlip && (
            <button onClick={flipSelectedCards} disabled={isFlipDisabled}>
              選択カードをひっくり返す
            </button>
          )}
          {showTurnSkip && (
            <button
              onClick={() => socket.emit('game:next-turn', { roomId } as GameNextTrunData)}
              disabled={isTurnSkipDisabled}
            >
              ターンをスキップ
            </button>
          )}
          {showRoundSkip && (
            <button
              onClick={() => socket.emit('game:next-round', { roomId } as GameNextRoundData)}
              disabled={isRoundSkipDisabled}
            >
              ラウンドをスキップ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
