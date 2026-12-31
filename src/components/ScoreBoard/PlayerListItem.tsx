// src/components/ScoreBoard/PlayerListItem.tsx
import { Player } from '@/types/player.js';
import { TokenData } from '@/types/token.js';
import type { DragEvent } from 'react';
import * as React from 'react';
import { Socket } from 'socket.io-client';
import { CardData } from '../../types/card.js';
import { CardId, PlayerId, RoomId } from '../../types/definition.js';
import type { Resource } from '../../types/resource.js';
import { Card } from '../Card/Card.js';
import { Token } from '../Token/Token.js';
import playerListItemStyles from './PlayerListItem.module.css';

type PlayerListItemProps = {
  socket: Socket;
  roomId: RoomId;
  player: Player;
  currentPlayerId: PlayerId | null | undefined;
  myPlayerId: PlayerId | null;
  playCardButton: [boolean, boolean];
  selectedCards: CardId[];
  heldCards: CardId[];
  toggleCardSelection: (cardId: string, isOwner: boolean) => void;
  size: { width: number; height: number };
  isDebug?: boolean;
  enabled: boolean;
  showCardPreview: boolean;
  allowCardDrag: boolean;
};

export const PlayerListItem = React.memo(
  ({
    socket,
    roomId,
    player,
    currentPlayerId,
    myPlayerId,
    playCardButton,
    selectedCards,
    heldCards,
    toggleCardSelection,
    size,
    isDebug,
    enabled,
    showCardPreview,
    allowCardDrag,
  }: PlayerListItemProps) => {
    const isActive = player.id === currentPlayerId;
    const playerColor = (player as any).color || '#aaaaaa';
    const playerInitial = Array.from(player.name.trim())[0] || '?';
    const isOwner = player.id === myPlayerId;
    const [showPlay] = playCardButton;

    // --- スコアエフェクト用ステート ---
    const [scoreDiff, setScoreDiff] = React.useState<number | null>(null);
    const [isScoreUpdating, setIsScoreUpdating] = React.useState(false);
    const prevScoreRef = React.useRef(player.score);

    if (!myPlayerId) return;

    React.useEffect(() => {
      const prevScore = prevScoreRef.current;
      if (prevScore !== player.score) {
        const diff = player.score - prevScore;
        setScoreDiff(diff);
        setIsScoreUpdating(true);

        // バーストに合わせて短くクリア (600ms)
        const timer = setTimeout(() => {
          setScoreDiff(null);
          setIsScoreUpdating(false);
        }, 600);

        prevScoreRef.current = player.score;
        return () => clearTimeout(timer);
      }
    }, [player.score]);
    // ----------------------------

    const handleAddScore = (points: number) => {
      socket.emit('player:add-score', {
        roomId,
        targetPlayerId: player.id,
        points,
      });
    };

    // トークン移動
    const handleTokenDragStart = (e: DragEvent<HTMLDivElement>, token: TokenData) => {
      e.dataTransfer.setData('tokenId', token.id);
      e.dataTransfer.setData('source', 'ScoreBoard');
      e.dataTransfer.setData('playerId', myPlayerId);
      e.dataTransfer.effectAllowed = 'move';
    };

    const customStyles = {
      '--player-color': playerColor,
      '--player-color-bg': playerColor.replace('hsl', 'hsla').replace(')', ', 0.3)'),
      '--player-color-glow': playerColor.replace('hsl', 'hsla').replace(')', ', 0.5)'),
    } as React.CSSProperties;

    return (
      <li
        className={`${playerListItemStyles.playerItem} ${isActive ? playerListItemStyles.activePlayer : ''}`}
        style={customStyles}
      >
        <div className={playerListItemStyles.playerHeader}>
          <div className={playerListItemStyles.playerIdentity}>
            <span
              className={playerListItemStyles.playerAvatar}
              style={{ backgroundColor: playerColor }}
              aria-hidden="true"
            >
              {player.avatarDataUrl ? (
                <img className={playerListItemStyles.playerAvatarImage} src={player.avatarDataUrl} alt="" />
              ) : (
                playerInitial
              )}
            </span>
            <span className={playerListItemStyles.playerName}>
              {isActive && 'ᐅ '}
              {isOwner && '★ ME '}
              {player.name}
            </span>
          </div>

          {/* スコア表示 */}
          <div className={playerListItemStyles.scoreArea}>
            <div
              className={playerListItemStyles.scoreWrapper}
              style={{ position: 'relative', display: 'inline-block' }}
            >
              <span className={playerListItemStyles.playerScore}>スコア: {player.score}</span>

              {scoreDiff !== null && (
                <span
                  className={`
      ${playerListItemStyles.scoreChange} 
      ${scoreDiff > 0 ? playerListItemStyles.plus : playerListItemStyles.minus}
    `}
                >
                  {scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}
                </span>
              )}
            </div>
            {isDebug && (
              <div className={playerListItemStyles.debugScoreButtons}>
                <button
                  onClick={() => handleAddScore(-1)}
                  disabled={!enabled}
                  className={playerListItemStyles.debugBtn}
                >
                  -
                </button>
                <button onClick={() => handleAddScore(1)} disabled={!enabled} className={playerListItemStyles.debugBtn}>
                  +
                </button>
              </div>
            )}
          </div>
        </div>

        {/* リソース表示 */}
        {player.resources?.length > 0 && (
          <div className={playerListItemStyles.resourceSection}>
            <div className={playerListItemStyles.resourceList}>
              {player.resources.map((resource: Resource) => (
                <span key={resource.resourceId} className={playerListItemStyles.resourceBadge}>
                  {resource.icon} {resource.name}: {resource.currentValue} / {resource.maxValue}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* トークン表示 */}
        <div className={playerListItemStyles.tokenList}>
          {Object.entries(player.tokens || {}).map(([tokenId, token]) => (
            <Token key={tokenId} token={token} isDraggable={isOwner} onDragStart={handleTokenDragStart} />
          ))}
        </div>

        {/* カード表示 */}
        {player.isHolding && <p className={playerListItemStyles.isHoldMessage}>カードをホールドしています</p>}
        <div className={playerListItemStyles.cardList}>
          {player.cards.map((card: CardData) => {
            const isSelected = selectedCards.includes(card.id);
            const isHeld = heldCards.includes(card.id);
            const canSeeFront = !!card.isFaceUp || isOwner;

            return (
              <div
                key={card.id}
                // ホールド中、オーナーでない場合、カードプレイボタンがない場合はドラッグ不可
                draggable={isOwner && !isHeld && enabled && (showPlay || allowCardDrag)}
                onDragStart={(e) => {
                  if (!isOwner || isHeld || (!showPlay && !allowCardDrag)) return;
                  e.dataTransfer.setData('cardId', card.id);
                  e.dataTransfer.setData('deckId', card.deckId);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                className={`
                  ${playerListItemStyles.cardBase} 
                  ${isSelected ? playerListItemStyles.cardSelected : ''}
                `}
                style={
                  {
                    // ホールド中は禁止マーク、オーナーなら掴める、それ以外はデフォルト
                    cursor: isHeld ? 'not-allowed' : isOwner && enabled ? 'grab' : 'default',
                    border: card.isFaceUp ? '3px solid #00ffff' : '1px solid #ccc',
                    boxShadow: card.isFaceUp ? '0 0 10px #00ffff' : 'none',
                    opacity: !enabled || isHeld ? 0.7 : 1,
                    padding: 0,
                    overflow: 'visible',
                    position: 'relative',
                    display: 'flex',
                    width: size.width,
                    height: size.height,
                    alignItems: 'stretch',
                    justifyContent: 'stretch',
                    gap: '10px',
                  } as React.CSSProperties
                }
              >
                {/* カードのメインコンテンツ */}
                <Card
                  card={card}
                  canSeeFront={canSeeFront}
                  onClick={() => !isHeld && enabled && toggleCardSelection(card.id, isOwner)}
                  size={size}
                  showPreview={showCardPreview}
                />

                {/* 鍵マークのオーバーレイ表示 */}
                {isHeld && <div className={playerListItemStyles.cardIsHeld}>🔐</div>}
              </div>
            );
          })}
        </div>
      </li>
    );
  },
);
