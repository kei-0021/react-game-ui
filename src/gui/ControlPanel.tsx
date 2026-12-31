// src/gui/ControlPanel.tsx
import { ComponentId, DeckId, DraggableData, DraggableId, GameParam, TokenStoreId } from '@/index.js';
import { ComponentInfo } from '@/types/component.js';
import { Instruction } from '@/types/instruction.js';
import { GameParamUpdateData, PlayerAvatarUpdateData } from '@/types/socketData.js';
import { clearStoredPlayerAvatar, getStoredPlayerAvatar, storePlayerAvatar } from '@/utils/player-avatar.js';
import { getStoredPlayerName, MAX_PLAYER_NAME_LENGTH, storePlayerName } from '@/utils/player-name.js';
import { useEffect, useId, useMemo, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import type { Socket } from 'socket.io-client';
import { ComponentFactory } from './ComponentFactory.js';
import styles from './ControlPanel.module.css';
import { GameFactory } from './GameFactory.js';
import { LogicFactory } from './LogicFactory.js';

type ControlPanelTab = 'player' | 'games' | 'settings';

const CONTROL_PANEL_TABS: { id: ControlPanelTab; label: string }[] = [
  { id: 'player', label: 'プレイヤー設定' },
  { id: 'games', label: 'ゲーム作成・削除' },
  { id: 'settings', label: 'ゲーム設定' },
];

/**
 * ゲームの設定管理およびリアルタイム更新を行う。
 * 新規ゲームの作成、既存ゲームのパラメータ（プレイヤー数、初期手札、トークン）、
 * およびゲーム内コンポーネント（ダイスやボード等）の動的な追加・削除を管理する。
 * @param {Socket} props.socket - サーバー通信用の Socket.io クライアントインスタンス
 * @param {GameParam[]} props.GameParam - サーバーから取得した全ゲーム情報の配列
 * @param {containerRef}
 * @param {boolean} props.isOpen - パネルの開閉状態
 * @param {function} props.onToggle - パネルの開閉状態を切り替えるコールバック関数
 */
export const ControlPanel = ({
  socket,
  GameParam,
  containerRef,
  isOpen,
  onToggle,
  playerName,
  onPlayerNameChange,
}: {
  socket: Socket;
  GameParam: GameParam[];
  containerRef: React.RefObject<HTMLElement | null>;
  isOpen: boolean;
  onToggle: () => void;
  playerName?: string;
  onPlayerNameChange?: (playerName: string) => void;
}) => {
  const [selectedGameId, setSelectedGameId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ControlPanelTab>('player');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string>(() => getStoredPlayerAvatar() ?? '');
  const [avatarError, setAvatarError] = useState('');
  const [localPlayerName, setLocalPlayerName] = useState(() => getStoredPlayerName());
  const [playerNameError, setPlayerNameError] = useState('');
  const controlPanelId = useId();
  const currentPlayerName = playerName ?? localPlayerName;

  // 各種パラメータの状態
  const [maxPlayers, setMaxPlayers] = useState(1);
  const [initialHand, setInitialHand] = useState<Record<string, number>>({});
  const [initialTokens, setInitialTokens] = useState<Record<string, number>>({});

  // 現在の座標状態を管理
  const [draggables, setDraggables] = useState<Record<DraggableId, DraggableData>>({});
  const [localComponents, setLocalComponents] = useState<ComponentInfo[]>([]);

  // ロジックセクションの状態管理
  const [logicSync, setLogicSync] = useState({ isDirty: false, data: [] as Instruction[] });

  const [initialValues, setInitialValues] = useState({
    maxPlayers: 1,
    initialHand: {} as Record<string, number>,
    initialTokens: {} as Record<string, number>,
    draggables: {} as Record<DraggableId, DraggableData>,
    components: [] as ComponentInfo[],
  });

  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // ゲーム選択の初期化
  useEffect(() => {
    if (GameParam.length > 0 && !selectedGameId) {
      setSelectedGameId(GameParam[0].gameId);
    }
  }, [GameParam, selectedGameId]);

  /** 現在選択されているゲームのオブジェクトをメモ化 */
  const selectedGame = useMemo(() => GameParam.find((g) => g.gameId === selectedGameId), [selectedGameId, GameParam]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentTabIndex: number) => {
    let nextTabIndex: number;
    if (event.key === 'ArrowRight') {
      nextTabIndex = (currentTabIndex + 1) % CONTROL_PANEL_TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextTabIndex = (currentTabIndex - 1 + CONTROL_PANEL_TABS.length) % CONTROL_PANEL_TABS.length;
    } else if (event.key === 'Home') {
      nextTabIndex = 0;
    } else if (event.key === 'End') {
      nextTabIndex = CONTROL_PANEL_TABS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = CONTROL_PANEL_TABS[nextTabIndex];
    setActiveTab(nextTab.id);
    document.getElementById(`${controlPanelId}-tab-${nextTab.id}`)?.focus();
  };

  const handleAvatarFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAvatarError('PNG、JPEG、WebP形式の画像を選択してください。');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('画像は5MB以下にしてください。');
      return;
    }

    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is unavailable');

      const scale = Math.max(128 / bitmap.width, 128 / bitmap.height);
      const width = bitmap.width * scale;
      const height = bitmap.height * scale;
      context.drawImage(bitmap, (128 - width) / 2, (128 - height) / 2, width, height);

      const nextAvatarDataUrl = canvas.toDataURL('image/png');
      if (!storePlayerAvatar(nextAvatarDataUrl)) throw new Error('Avatar could not be stored');

      setAvatarDataUrl(nextAvatarDataUrl);
      setAvatarError('');
      socket.emit('player:avatar:update', { avatarDataUrl: nextAvatarDataUrl } as PlayerAvatarUpdateData);
    } catch {
      setAvatarError('画像を読み込めませんでした。別の画像を選択してください。');
    } finally {
      bitmap?.close();
    }
  };

  const handleAvatarRemove = () => {
    if (!clearStoredPlayerAvatar()) {
      setAvatarError('アイコンを削除できませんでした。');
      return;
    }

    setAvatarDataUrl('');
    setAvatarError('');
    socket.emit('player:avatar:update', { avatarDataUrl: null } as PlayerAvatarUpdateData);
  };

  const handlePlayerNameChange = (nextName: string) => {
    setLocalPlayerName(nextName);
    if (!storePlayerName(nextName)) {
      setPlayerNameError('プレイヤー名を保存できませんでした。');
      return;
    }

    setPlayerNameError('');
    onPlayerNameChange?.(nextName.slice(0, MAX_PLAYER_NAME_LENGTH).trim());
  };

  /** 変更検知フラグ（Dirtyチェック） */
  const isMaxPlayersDirty = maxPlayers !== initialValues.maxPlayers;
  const isHandDirty = JSON.stringify(initialHand) !== JSON.stringify(initialValues.initialHand);
  const isTokensDirty = JSON.stringify(initialTokens) !== JSON.stringify(initialValues.initialTokens);
  const isComponentsDirty = JSON.stringify(localComponents) !== JSON.stringify(initialValues.components);
  const isDraggablesDirty = JSON.stringify(draggables) !== JSON.stringify(initialValues.draggables);

  /** 選択ゲームが切り替わった際のフォーム値の同期 */
  useEffect(() => {
    if (selectedGame && !isSaving) {
      const configMaxPlayers = selectedGame.maxPlayers ?? 1;
      const configInitialHand = selectedGame.initialHand ?? {};
      const configInitialTokens = selectedGame.initialTokens ?? {};
      const configDraggables = selectedGame.draggables ?? {};
      const configComponents = selectedGame.components ?? [];

      setInitialValues({
        maxPlayers: configMaxPlayers,
        initialHand: { ...configInitialHand },
        initialTokens: { ...configInitialTokens },
        draggables: { ...configDraggables },
        components: [...configComponents],
      });

      // 他の項目も含め、未編集の場合のみ外部データを反映
      if (!isComponentsDirty && !isMaxPlayersDirty && !isHandDirty && !isTokensDirty && !isDraggablesDirty) {
        setMaxPlayers(configMaxPlayers);
        setInitialHand({ ...configInitialHand });
        setInitialTokens({ ...configInitialTokens });
        setLocalComponents([...configComponents]);
        setDraggables({ ...configDraggables });
      }
    }
  }, [selectedGame, isSaving, isComponentsDirty, isMaxPlayersDirty, isHandDirty, isTokensDirty, isDraggablesDirty]);

  /** Socket通信のイベントリスナー設定 */
  useEffect(() => {
    const onUpdated = (data: { success: boolean }) => {
      if (data.success) {
        setIsSaving(false);
        setShowSuccess(true);

        // 成功した現在の値を初期値として再設定
        setInitialValues({
          maxPlayers,
          initialHand: { ...initialHand },
          initialTokens: { ...initialTokens },
          draggables: { ...draggables },
          components: [...localComponents],
        });

        setTimeout(() => setShowSuccess(false), 2000);
      }
    };

    socket.on('game-param:updated', onUpdated);
    return () => {
      socket.off('game-param:updated', onUpdated);
    };
  }, [socket, maxPlayers, initialHand, initialTokens, localComponents, draggables]);

  /** 変更箇所を抽出し、サーバーへ一括送信する */
  const handleSave = () => {
    if (!socket.connected || !selectedGameId) return;

    const newParam: Partial<GameParam> = {};
    if (isMaxPlayersDirty) newParam.maxPlayers = maxPlayers;
    if (isHandDirty) newParam.initialHand = initialHand;
    if (isTokensDirty) newParam.initialTokens = initialTokens;
    if (isDraggablesDirty) newParam.draggables = draggables;
    if (logicSync.isDirty) newParam.onCardPlay = logicSync.data;
    if (isComponentsDirty) newParam.components = localComponents;

    setIsSaving(true);
    socket.emit('game-param:update', {
      gameId: selectedGameId,
      newParam,
    } as GameParamUpdateData);
  };

  const handleAddComponent = (newComponent: ComponentInfo, additionalParams?: any) => {
    if (!selectedGameId) return;

    setLocalComponents((prevComponents) => {
      const updatedComponents = [...prevComponents, newComponent];

      setDraggables((prevDraggables) => {
        const updatedDraggables = {
          ...prevDraggables,
          ...(additionalParams?.draggables || {}),
        };

        socket.emit('game-param:update', {
          gameId: selectedGameId,
          newParam: {
            ...additionalParams,
            draggables: updatedDraggables,
            components: updatedComponents,
          },
        } as GameParamUpdateData);

        return updatedDraggables;
      });

      return updatedComponents;
    });
  };

  // コンポーネント削除ハンドラ
  const handleDeleteComponent = (compId: ComponentId, additionalParams?: any) => {
    const updatedComponents = localComponents.filter((comp) => comp.id !== compId);

    // 削除時は Factory から渡された「削除済みリスト」でステートも上書き
    const updatedDraggables = additionalParams?.draggables ?? draggables;

    setLocalComponents(updatedComponents);
    setDraggables(updatedDraggables);

    socket.emit('game-param:update', {
      gameId: selectedGameId,
      newParam: {
        ...additionalParams,
        draggables: updatedDraggables,
        components: updatedComponents,
      },
    } as GameParamUpdateData);
  };

  return (
    <>
      <button className={styles.hamburger} onClick={onToggle}>
        {isOpen ? '✕' : '☰'}
      </button>

      <div className={`${styles.wrapper} ${isOpen ? styles.open : ''}`}>
        <div className={styles.scrollContainer}>
          <h3 className={styles.title}>コントロールパネル</h3>

          <div className={styles.tabList} role="tablist" aria-label="コントロールパネルの設定">
            {CONTROL_PANEL_TABS.map((tab, tabIndex) => (
              <button
                key={tab.id}
                id={`${controlPanelId}-tab-${tab.id}`}
                className={`${styles.tabButton} ${activeTab === tab.id ? styles.tabButtonActive : ''}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`${controlPanelId}-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, tabIndex)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ゲームの箱（作成・選択・削除）を管理 */}
          <section
            id={`${controlPanelId}-panel-games`}
            className={styles.tabPanel}
            role="tabpanel"
            aria-labelledby={`${controlPanelId}-tab-games`}
            hidden={activeTab !== 'games'}
          >
            <GameFactory
              socket={socket}
              GameParam={GameParam}
              selectedGameId={selectedGameId}
              onSelect={setSelectedGameId}
            />
          </section>

          <section
            id={`${controlPanelId}-panel-player`}
            className={styles.tabPanel}
            role="tabpanel"
            aria-labelledby={`${controlPanelId}-tab-player`}
            hidden={activeTab !== 'player'}
          >
            <section className={styles.playerNameSection} aria-labelledby={`${controlPanelId}-player-name-title`}>
              <h4 id={`${controlPanelId}-player-name-title`} className={styles.avatarTitle}>
                プレイヤー名
              </h4>
              <input
                id={`${controlPanelId}-player-name`}
                className={styles.playerNameInput}
                type="text"
                value={currentPlayerName}
                maxLength={MAX_PLAYER_NAME_LENGTH}
                autoComplete="nickname"
                onChange={(event) => handlePlayerNameChange(event.target.value)}
              />
              {playerNameError && (
                <p className={styles.avatarError} role="alert">
                  {playerNameError}
                </p>
              )}
            </section>
            <section className={styles.avatarSection} aria-labelledby={`${controlPanelId}-avatar-title`}>
              <h4 id={`${controlPanelId}-avatar-title`} className={styles.avatarTitle}>
                プレイヤーアイコン
              </h4>
              <div className={styles.avatarControls}>
                <div className={styles.avatarPreview}>
                  {avatarDataUrl ? <img src={avatarDataUrl} alt="アップロードしたアイコン" /> : <span>?</span>}
                </div>
                <div className={styles.avatarActions}>
                  <label className={styles.avatarUploadButton} htmlFor="player-avatar-upload">
                    画像を選択
                  </label>
                  <input
                    id="player-avatar-upload"
                    className={styles.avatarFileInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarFileChange}
                  />
                  <button
                    className={styles.avatarResetButton}
                    type="button"
                    onClick={handleAvatarRemove}
                    disabled={!avatarDataUrl}
                  >
                    削除
                  </button>
                </div>
              </div>
              <p className={styles.avatarHint}>未設定時は、スコアボードで名前の頭文字を表示します。</p>
              {avatarError && (
                <p className={styles.avatarError} role="alert">
                  {avatarError}
                </p>
              )}
            </section>
          </section>

          <section
            id={`${controlPanelId}-panel-settings`}
            className={styles.tabPanel}
            role="tabpanel"
            aria-labelledby={`${controlPanelId}-tab-settings`}
            hidden={activeTab !== 'settings'}
          >
            <ComponentFactory
              onAdd={handleAddComponent}
              onDelete={handleDeleteComponent}
              existingComponents={localComponents}
              fullGameParam={selectedGame}
              containerRef={containerRef}
            />

            <hr className={styles.divider} />

            {/* 各種ゲームパラメータ調整エリア */}
            {selectedGame && (
              <>
                {/* 最大プレイヤー数設定 */}
                {selectedGame.maxPlayers !== undefined && (
                  <div className={styles.field}>
                    <div className={styles.rangeHeader}>
                      <div className={styles.label}>
                        最大プレイヤー数: {isMaxPlayersDirty && <span className={styles.dirtyLabel}>(変更あり)</span>}
                      </div>
                      <span className={styles.rangeValue}>{maxPlayers}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      className={styles.slider}
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    />
                  </div>
                )}

                {/* 手札設定 */}
                {Object.entries(initialHand).map(([deckId, count]) => (
                  <div key={`hand-${deckId}`} className={styles.rangeField}>
                    <div className={styles.rangeHeader}>
                      <div className={styles.label}>
                        <strong>Hand: {deckId}</strong>
                        {initialValues.initialHand[deckId as DeckId] !== count && (
                          <span className={styles.dirtyLabel}>(変更あり)</span>
                        )}
                      </div>
                      <span className={styles.rangeValue}>{count}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      className={styles.slider}
                      value={count}
                      onChange={(e) => {
                        setInitialHand({
                          ...initialHand,
                          [deckId]: Number(e.target.value),
                        });
                      }}
                    />
                  </div>
                ))}

                {/* トークン設定 */}
                {Object.entries(initialTokens).map(([tokenId, count]) => (
                  <div key={`token-${tokenId}`} className={styles.rangeField}>
                    <div className={styles.rangeHeader}>
                      <div className={styles.label}>
                        <strong>Token: {tokenId}</strong>
                        {initialValues.initialTokens[tokenId as TokenStoreId] !== count && (
                          <span className={styles.dirtyLabel}>(変更あり)</span>
                        )}
                      </div>
                      <span className={styles.rangeValue}>{count}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      className={styles.slider}
                      value={count}
                      onChange={(e) => {
                        setInitialTokens({
                          ...initialTokens,
                          [tokenId]: Number(e.target.value),
                        });
                      }}
                    />
                  </div>
                ))}
              </>
            )}

            <hr className={styles.divider} />

            {/* ロジック設定 */}
            <LogicFactory
              selectedGame={selectedGame}
              isSaving={isSaving}
              onSync={(isDirty, data) => setLogicSync({ isDirty, data })}
            />
            <hr className={styles.divider} />

            {/* 保存・反映ボタン */}
            <button
              className={styles.saveButton}
              onClick={handleSave}
              disabled={
                !socket.connected ||
                isSaving ||
                (!isMaxPlayersDirty &&
                  !isHandDirty &&
                  !isTokensDirty &&
                  !isComponentsDirty &&
                  !isDraggablesDirty &&
                  !logicSync.isDirty)
              }
            >
              {isSaving ? '保存中...' : showSuccess ? '完了' : '変更箇所のみ反映'}
            </button>
          </section>
        </div>
      </div>
    </>
  );
};
