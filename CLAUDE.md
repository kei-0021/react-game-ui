# リポジトリガイド

## プロジェクト概要

本リポジトリは、マルチプレイのカードゲーム・ボードゲーム向けReact UIコンポーネントと、ExpressおよびSocket.IOを用いたゲームサーバーを提供します。`tests/` ディレクトリにはVite開発アプリとルーム設定例が含まれます。

## アーキテクチャ

- `src/components/` には、デッキ、ボード、ダイス、トークン、タイマー、スコアボードなどの再利用可能なゲームUIが含まれます。
- `src/types/gameParam.ts` はゲームプリセットの契約である `GameParam` を定義します。`ComponentInfo[]` は設定から描画されるコンポーネントを表します。
- `src/dynamic/DynamicComponent.tsx` は、設定されたコンポーネント種別を具体的なUIコンポーネントへマッピングします。
- `src/server/listener/` はSocket.IOイベントを処理します。状態変更は `RoomManager` または `src/server/logic/` 配下の責務別マネージャーで行い、`src/types/socketData.ts` の既存イベントペイロード型に従ってください。
- `src/server/emitter/sync-state.ts` は初期ルーム状態をクライアントへ送信します。`src/server/server.ts` はExpressとSocket.IOを初期化し、`src/server/live-server.ts` は開発中のゲームプリセット更新をサポートします。
- `src/server/server-io-utils.ts` は、`RoomConfig`、JSONの検証・読み込み、プリセット構築用の `SetupHelper` ユーティリティを提供します。
- `tests/server/` と `tests/rooms/` には、サーバープリセットとクライアントルーム画面の動作例があります。

## 変更ガイドライン

- 既存のTypeScript、React、CSS Modulesのパターンに従ってください。ソースのインポートではTypeScriptファイルからのインポートを含め、`.js` 拡張子がよく使われます。
- クライアントとサーバー間でSocket.IOのイベント名およびペイロード型を一致させてください。変更する挙動の近くにテストを追加または更新してください。
- 新しいゲームプリセットには `setup` 関数を持つ `RoomConfig` を使用してください。サンプルプリセットを参照してください。
- READMEやdocsの記述と実装が異なる場合は、ソースコードと型定義を正としてください。公開APIや挙動を変更した場合は、関連する `docs/` の説明・例も更新してください。
- `GameServer` は現在 `gameParams: Record<GameId, GameParam>` を必須とします。
- 公開コンポーネントのPropsを追加・変更した場合は、JSDocに各Propの意味と既定挙動を記載し、対応する `docs/` の使い方とサンプルコードも更新してください。
- コンポーネントの挙動を変更した場合は、対応する `docs/` の使い方とサンプルコードも更新してください。
- 無関係なリファクタリングは避け、既存のユーザー変更を上書きしないでください。

## よく使うコマンド

- `pnpm test`：Vitestを実行します。
- `pnpm run format:check`：ファイルを書き換えずにフォーマットをチェックします。
- `pnpm run server`：サンプルゲームサーバーを起動します。
- `pnpm run dev:multi`：サーバーとVite開発アプリを同時に起動します。
- `RG_UI_BASE_DIR=tests pnpm run dev:multi`：サンプルアプリを起動し、ゲーム作成・削除CLIの対象を `tests/` 配下にします。
- `pnpm run build`：パッケージをビルドしますが、先にソースファイルのフォーマットと `dist` の削除を行います。これらの副作用を意図する場合のみ実行してください。
