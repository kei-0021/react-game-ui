# コンポーネントの使い方

ゲームUIコンポーネントはSocket.IO経由でルーム状態を同期します。ルームに参加済みの`socket`と`roomId`を渡してください。サンプルの接続・参加処理は[`tests/rooms/NumberRaceRoom.tsx`](../tests/rooms/NumberRaceRoom.tsx)を参照してください。

## Deck

`Deck`は山札の表示、ドロー、シャッフル、リセットを行います。`deckId`はサーバーの`GameParam.initialDecks`に登録したデッキIDと一致させます。手札にドローする場合は`currentPlayerId`と`myPlayerId`を渡して手番を判定できるようにします。

```tsx
<Deck
  socket={socket}
  roomId={roomId}
  deckId="numberDeck"
  title="数字カード"
  currentPlayerId={currentPlayerId}
  myPlayerId={myPlayerId}
  alwaysDraw={false}
/>
```

`alwaysDraw`を`true`にすると、自分の手番以外でも手札にドローできます。サーバー側のデッキ設定例は[`tests/server/numberRaceConfig.ts`](../tests/server/numberRaceConfig.ts)にあります。

`CardData.frontImage`を設定すると表面に画像を表示できます。`backImage`を指定すると裏向きのカードにも画像を使えます。どちらも指定しない場合、裏面は`backColor`で表示されます。

## ScoreBoard

`ScoreBoard`はプレイヤー一覧やスコアを表示し、カードプレイやターン操作を提供します。`playCardLimit`で一度にプレイできるカード枚数を制限できます。ボタンの表示・有効状態は`[表示, 有効]`のタプルで個別に指定できます。
任意の`className`を渡すと、外側のコンテナにアプリ固有のスタイルを適用できます。
`holdButtonText`を指定すると、ホールド操作ボタンのラベルを変更できます。
`showCardPreview`を`false`にすると、カードにホバーしたときの拡大プレビューを無効にできます（既定値は`true`です）。
`allowCardDrag`を指定すると、プレイボタンを表示せずに自分のカードをドラッグ可能にできます。ドロップ先の`PlayField`は`dropAction="hold"`を指定すると、カードを通常プレイではなくホールドとして送信します。
`myPlayerId`が指定されているときに`betweenPlayers`へ要素を渡すと、ScoreBoard内を「自分以外のプレイヤー → betweenPlayers → 自分」の順に分けて表示します。未指定時は全プレイヤーを従来どおり一覧表示します。

```tsx
<ScoreBoard
  socket={socket}
  roomId={roomId}
  players={players}
  currentPlayerId={currentPlayerId}
  myPlayerId={myPlayerId}
  playCardLimit={2}
/>
```

`PlayField`の`dropAction`は既定で`"play"`です。`"hold"`にすると、ScoreBoardからドロップされたカードを伏せ提出として扱います。
`cardImageMap`はカード名ごとの表面画像、`cardBackImage`は裏向きカードの共通画像を指定します。`GameParam.holdCardsOnField`を有効にすると、ホールドしたカードを全員の提出前に裏向きでフィールドへ置き、解決時に公開できます。裏向き提出カードの同期データはカード名・ID・表面画像を伏せます。
`showCardPreview`を`false`にすると、PlayField上のカードにホバーしたときの拡大プレビューを無効にできます（既定値は`true`です）。

`autoNextTurnOnCardPlay`は`ScoreBoard`のPropsではありません。カードプレイ後の進行を変更する場合は、サーバー側の`GameParam.onCardPlay`など、実際のゲームロジックに設定してください。

## プレイヤーアイコン

ControlPanelの「プレイヤーアイコン」からPNG、JPEG、WebP画像をアップロードできます。元画像は5MBまでで、128×128のPNGに変換してこのブラウザーの`localStorage`へ保存します。未設定または削除後は、スコアボードに名前の頭文字を表示します。プレイ中に開いたControlPanelから変更した場合は、そのルーム内の自分のアイコンもすぐに更新されます。

ルーム参加時に`getStoredPlayerAvatar()`の戻り値を`RoomJoinData.avatarDataUrl`へ渡すと、アイコンがルーム内のプレイヤーへ同期されます。

```tsx
socket.emit('room:join', {
  roomId,
  gameId,
  playerName,
  avatarDataUrl: getStoredPlayerAvatar(),
});
```

ロビーのControlPanel「プレイヤー設定」で名前を設定すると、このブラウザーの`localStorage`に保存されます。ルームを作成・参加すると、保存した名前で自動的に入室します。

## Dice

`Dice`はクリック時にサーバーへロールを要求し、結果をルーム内で同期します。`diceId`はサーバーの`GameParam.dice`に登録したダイスのIDと一致させます。面数はコンポーネントPropsではなくサーバー設定で指定します。

サーバー設定:

```ts
dice: {
  d6: { id: 'd6', sides: 6, currentValue: 1 },
}
```

クライアント:

```tsx
<Dice socket={socket} roomId={roomId} diceId="d6" title="6面ダイス" />
```

## Timer

`Timer`の`initialDuration`は秒数です。`onFinish`はサーバーから終了イベントを受信したときに呼び出されます。

```tsx
<Timer socket={socket} roomId={roomId} initialDuration={30} onFinish={() => console.log('タイマー終了')} />
```

## ChatSection

`ChatSection`はルーム参加者間のテキストチャットを表示します。送信者名とアイコンはサーバーが参加中のプレイヤー情報から設定し、本文を枠付きで表示します。直近100件をルーム状態に保持し、メッセージは最大500文字です。

```tsx
<ChatSection socket={socket} roomId={roomId} />
```
