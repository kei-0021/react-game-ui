// NumberRaceのルーム画面

/// <reference types="vite/client" />
import { useCallback, useEffect, useState } from 'react';
import {
  GameTurnUpdateData,
  getStoredPlayerAvatar,
  Player,
  PlayerId,
  PlayField,
  RoomJoinData,
  ScoreBoard,
  useSocket,
} from 'react-game-ui';
import { useNavigate, useParams } from 'react-router-dom';
import './NumberRaceRoom.css';

const SERVER_URL = 'http://127.0.0.1:4000';
const NUMBER_CARD_IMAGES: Record<string, string> = {
  '1': new URL('../../src/assets/number/card_01.png', import.meta.url).href,
  '2': new URL('../../src/assets/number/card_02.png', import.meta.url).href,
  '3': new URL('../../src/assets/number/card_03.png', import.meta.url).href,
  '4': new URL('../../src/assets/number/card_04.png', import.meta.url).href,
  '5': new URL('../../src/assets/number/card_05.png', import.meta.url).href,
  '6': new URL('../../src/assets/number/card_06.png', import.meta.url).href,
  '7': new URL('../../src/assets/number/card_07.png', import.meta.url).href,
  '8': new URL('../../src/assets/number/card_08.png', import.meta.url).href,
  '9': new URL('../../src/assets/number/card_09.png', import.meta.url).href,
  '10': new URL('../../src/assets/number/card_10.png', import.meta.url).href,
};
const NUMBER_CARD_BACK_IMAGE = new URL('../../src/assets/number/card_back.png', import.meta.url).href;

export function NumberRaceRoom() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const socket = useSocket(SERVER_URL);

  const [userName, setUserName] = useState<string>('');
  const [isJoining, setIsJoining] = useState<boolean>(false);
  const [hasJoined, setHasJoined] = useState<boolean>(false);

  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [winnerBonus, setWinnerBonus] = useState<number>(5);
  const [winnerBonusDraft, setWinnerBonusDraft] = useState('5');
  const [roundSummary, setRoundSummary] = useState<string>('');
  const [gameResult, setGameResult] = useState<{ winners: string[]; scores: { name: string; score: number }[] } | null>(
    null,
  );
  const hasSubmitted = players.some((player) => player.id === myPlayerId && player.isHolding);
  const canSubmit = players.length >= 2 && !gameResult && !hasSubmitted;

  const GAME_ID = 'numberrace';

  const handleJoinRoom = useCallback(() => {
    if (!socket || !roomId || userName.trim() === '' || isJoining) return;

    setIsJoining(true);
    setGameResult(null);
    setRoundSummary('');
    socket.emit('room:join', {
      roomId,
      gameId: GAME_ID,
      playerName: userName.trim(),
      avatarDataUrl: getStoredPlayerAvatar(),
    } as RoomJoinData);
  }, [socket, roomId, userName, isJoining]);

  useEffect(() => {
    if (!socket || !roomId) return;

    const onClientReady = (id: PlayerId) => {
      setMyPlayerId(id);
      setHasJoined(true);
      setIsJoining(false);
      socket.emit('client:ready', roomId);
      socket.emit('numberrace:bonus:get', { roomId });
    };

    const handlePlayersUpdate = (updatedPlayers: Player[]) => {
      setPlayers(
        updatedPlayers.map((player) => ({
          ...player,
          cards: player.cards.map((card) => ({
            ...card,
            frontImage: NUMBER_CARD_IMAGES[card.name] ?? card.frontImage,
            backImage: NUMBER_CARD_BACK_IMAGE,
          })),
        })),
      );
    };

    const handleGameTurn = (data: GameTurnUpdateData) => {
      setCurrentRound(Math.max(1, data.currentRoundIndex + 1));
    };

    const handleSystemMessage = (data: { message: string }) => {
      setRoundSummary(data.message);
    };

    const handleGameEnd = (result: { winners: string[]; scores: { name: string; score: number }[] }) => {
      setGameResult(result);
    };

    const handleWinnerBonusUpdate = (data: { roomId: string; bonusPoints: number }) => {
      if (data.roomId !== roomId || !Number.isSafeInteger(data.bonusPoints) || data.bonusPoints < 0) return;
      setWinnerBonus(data.bonusPoints);
      setWinnerBonusDraft(String(data.bonusPoints));
    };

    socket.on('client:ready-to-sync', onClientReady);
    socket.on('players:update', handlePlayersUpdate);
    socket.on('game:turn', handleGameTurn);
    socket.on('system:message', handleSystemMessage);
    socket.on('game:end', handleGameEnd);
    socket.on('numberrace:bonus:update', handleWinnerBonusUpdate);

    return () => {
      socket.off('client:ready-to-sync', onClientReady);
      socket.off('players:update', handlePlayersUpdate);
      socket.off('game:turn', handleGameTurn);
      socket.off('system:message', handleSystemMessage);
      socket.off('game:end', handleGameEnd);
      socket.off('numberrace:bonus:update', handleWinnerBonusUpdate);
    };
  }, [socket, roomId]);

  const isWinnerBonusLocked = !!gameResult || players.some((player) => player.isHolding);
  const parsedWinnerBonus = Number(winnerBonusDraft);
  const canSaveWinnerBonus =
    winnerBonusDraft.trim() !== '' && Number.isSafeInteger(parsedWinnerBonus) && parsedWinnerBonus >= 0;

  const handleWinnerBonusSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomId || !canSaveWinnerBonus || isWinnerBonusLocked) return;
    socket!.emit('numberrace:bonus:set', { roomId, bonusPoints: parsedWinnerBonus });
  };

  if (!roomId) return <p>⚠️ ルームIDがURLから取得できません</p>;
  if (!socket) return <p>サーバーに接続中...</p>;

  if (!hasJoined) {
    return (
      <main className="numberrace-room numberrace-join-screen">
        <form
          className="numberrace-join-form"
          onSubmit={(event) => {
            event.preventDefault();
            handleJoinRoom();
          }}
        >
          <p className="numberrace-join-room-id">NumberRace / Room ID: {roomId}</p>
          <h1>ルーム参加</h1>
          <label htmlFor="numberrace-player-name">プレイヤー名</label>
          <input
            id="numberrace-player-name"
            className="numberrace-name-input"
            type="text"
            placeholder="名前を入力"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            disabled={isJoining}
            autoFocus
          />
          <div className="numberrace-join-actions">
            <button className="numberrace-join-button" type="submit" disabled={userName.trim() === '' || isJoining}>
              {isJoining ? '参加中...' : 'ルームに参加'}
            </button>
            <button className="numberrace-exit-button" type="button" onClick={() => navigate('/')}>
              ロビーへ戻る
            </button>
          </div>
        </form>
      </main>
    );
  }

  return (
    <div className="numberrace-room">
      <header className="numberrace-room-header">
        <div>
          <h1>NumberRace</h1>
          <p>数字レース / Room ID: {roomId}</p>
        </div>
        <button className="numberrace-exit-button" onClick={() => navigate('/')}>
          退出してロビーへ戻る
        </button>
      </header>
      <details className="game-rules" open>
        <summary>ルール</summary>
        <p>山札は1〜10の数字カードが各3枚、計30枚です。各プレイヤーに3枚配られます。</p>
        <p>毎ラウンド、手札から1枚を選んで伏せて提出してください。</p>
        <p>
          全員が提出すると同時に公開。数字 × ラウンド数が得点になり、単独首位は{winnerBonus}
          点ボーナス、同値首位はボーナスなしです。
        </p>
        <p>3ラウンド終了時に合計得点が最も高い人の勝ちです。自分の手札は自分だけに見えます。</p>
      </details>
      <div className="round-display">ラウンド {currentRound} / 3</div>
      <form className="winner-bonus-setting" onSubmit={handleWinnerBonusSubmit}>
        <label htmlFor="numberrace-winner-bonus">単独首位ボーナス</label>
        <input
          id="numberrace-winner-bonus"
          type="number"
          min="0"
          step="1"
          value={winnerBonusDraft}
          onChange={(event) => setWinnerBonusDraft(event.target.value)}
          disabled={isWinnerBonusLocked}
        />
        <span>点</span>
        <button
          type="submit"
          disabled={isWinnerBonusLocked || !canSaveWinnerBonus || parsedWinnerBonus === winnerBonus}
        >
          適用
        </button>
      </form>
      {players.length < 2 && <p className="game-status">対戦開始には、もう1人の参加が必要です。</p>}
      {players.length >= 2 && !gameResult && (
        <p className="game-status">
          {hasSubmitted ? '提出済みです。全員の提出を待っています。' : 'カードを1枚選んで「提出」してください。'}
          {'　'}提出状況: {players.filter((player) => player.isHolding).length}/{players.length}
        </p>
      )}
      {roundSummary && (
        <p className="round-summary" aria-live="polite">
          {roundSummary}
        </p>
      )}
      <div className="numberrace-playfield">
        <PlayField
          socket={socket}
          roomId={roomId}
          deckId="numberDeck"
          title="提出カード"
          players={players}
          myPlayerId={myPlayerId as PlayerId | null}
          layoutMode="grid"
          dropAction="hold"
          cardImageMap={NUMBER_CARD_IMAGES}
          cardBackImage={NUMBER_CARD_BACK_IMAGE}
          showCardPreview={false}
          size={{ width: 72, height: 96 }}
          width={900}
          height={340}
        />
      </div>
      {gameResult && (
        <section className="game-result" aria-live="polite">
          <h2>{gameResult.winners.length > 1 ? '引き分け' : 'ゲーム終了'}</h2>
          <p>勝者: {gameResult.winners.join('、')}</p>
          <ul>
            {gameResult.scores.map(({ name, score }) => (
              <li key={name}>
                {name}: {score}点
              </li>
            ))}
          </ul>
        </section>
      )}
      <ScoreBoard
        className="numberrace-scoreboard"
        socket={socket}
        roomId={roomId}
        players={players}
        showCardPreview={false}
        allowCardDrag
        currentPlayerId={null}
        myPlayerId={myPlayerId}
        playCardButton={[false, false]}
        holdButton={[true, true]}
        holdButtonText="選択カードを伏せて提出する"
        playCardLimit={1}
        turnSkipButton={[false, false]}
        enabled={canSubmit}
      />
    </div>
  );
}
