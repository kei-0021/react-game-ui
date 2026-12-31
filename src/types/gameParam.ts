// src/types/server/gameParam.ts

import type { RoomManager } from '@/server/room-manager.js';
import type { CellData } from './cell.js';
import type { ComponentInfo } from './component.js';
import type { DeckData } from './deck.js';
import type { BoardId, DeckId, DiceId, DraggableId, GameId, PlayerId, TokenId } from './definition.js';
import { Dice } from './Dice.js';
import type { DraggableData } from './draggable.js';
import type { Instruction } from './instruction.js';
import type { Phase } from './phase.js';
import type { Resource } from './resource.js';
import type { RoomState } from './roomState.js';
import type { CardPlayData, DeckDrawData } from './socketData.js';
import { TokenData } from './token.js';
import type { TokenStoreData } from './tokenStore.js';

/**
 * ゲームルーム作成時の初期設定パラメータ。
 * @param gameId - ゲームを一意に識別するID。
 * @param gameIcon - ロビーで表示するゲームのアイコン。
 * @param maxPlayers - 最大プレイヤー数（任意）。
 * @param initialDecks - デッキの初期構成リスト。
 * @param initialHand - デッキごとの初期手札の枚数設定。
 * @param initialResources - プレイヤーの初期リソース。
 * @param initialTokenStores - 共有トークンの保管場所。
 * @param initialTokens - トークンごとの初期配布個数設定。
 * @param initialBoard - ボードの初期レイアウト。
 * @param shuffleAndReconnectBoard - シャッフルと再接続を利用するボードとその戦略関数。
 * @param initialTokensOnBoard - ボード上のトークン。
 * @param draggable - ドラッグ可能オブジェクト。
 * @param dice - ダイス。
 * @param initialPhase - 初期フェーズ。
 * @param cardEffects - カードの特殊効果定義。
 * @param cellEffects - セルの特殊効果定義。
 * @param onDeckDraw - デッキからカードを引いた時のカスタムフック。
 * @param onCardPlay - カードプレイ時のカスタムフック。
 * @param onAllPlayersCardHold - 全てのプレイヤーがホールドした時のカスタムフック。
 * @param holdCardsOnField - ホールドしたカードを解決前に裏向きでプレイフィールドへ置く。
 * @param onTokenMove - 盤面上でトークンを動かした時のカスタムフック。
 * @param onDiceRoll - ダイスを振った時のカスタムフック。
 * @param onNextRound - 次のラウンドへ進んだ時のカスタムフック。
 * @param checkGameEnd - 終了判定ロジック。
 * @param onGameEnd - リザルト生成ロジック。
 * @param components - クライアントサイドで表示するコンポーンネント一覧。
 */
export type GameParam = {
  gameId: GameId;
  gameIcon: string;
  maxPlayers?: number;
  initialDecks?: DeckData[];
  initialHand?: Record<DeckId, number>;
  initialResources?: Resource[];
  initialTokenStores?: TokenStoreData[];
  initialTokens?: Record<TokenId, number>;
  initialBoard?: Record<BoardId, CellData[]>;
  shuffleAndReconnectBoard?: Record<BoardId, (cells: CellData[]) => CellData[]>;
  initialTokensOnBoard?: Record<DeckId, TokenData[]>;
  draggables?: Record<DraggableId, DraggableData>;
  dice?: Record<DiceId, Dice>;
  initialPhase?: Phase;
  cardEffects?: Record<string, any>;
  cellEffects?: Record<string, (manager: RoomManager, player: PlayerId) => void>;
  onDeckDraw?: (state: RoomState, manager: RoomManager, data: DeckDrawData) => void;
  onCardPlay?: ((state: RoomState, manager: RoomManager, data: CardPlayData) => void | Instruction[]) | Instruction[];
  onAllPlayersCardHold?: (state: RoomState, manager: RoomManager) => void;
  holdCardsOnField?: boolean;
  onTokenMove?: (state: RoomState, manager: RoomManager, newLocation: any) => void;
  onDiceRoll?: (value: number, manager: RoomManager) => void;
  onNextRound?: (state: RoomState, manager: RoomManager) => void;
  checkGameEnd?: (state: RoomState) => boolean;
  onGameEnd?: (state: RoomState) => any;
  components: ComponentInfo[];
};
