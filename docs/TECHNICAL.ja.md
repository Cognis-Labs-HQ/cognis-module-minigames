# 技術情報

Module TemplateはComposerページ、認証付きAPI、インストール済みコマンド、段階的な保存フローを持つアカウント別一覧を実装します。新しい外部モジュールを作るための動作する出発点です。

## インターフェース

`/showcase` はログイン済みユーザーに翻訳済みのフォームと一覧を表示します。`GET /api/v1/modules/module-template/items` は認証済みアカウントの項目を新しい順で `{data: [{id, title, createdAt}]}` として返します。同じルートへの `POST` は `{title}` を受け取り、`201` と `{data: {id, title, ownerId}}` を返します。

ctx機能 `module-template:listItems(ownerId)` も同じサービスを使い、呼び出し側が検証済みアカウントIDを渡します。`module-template:listItems` と `module-template:createItems` は `validate`、`execute`、`present` の各段階を実行します。タイトルは前後の空白を除いて1～120文字が必要です。不正なJSON、ボディ形状、サイズ、タイトルは `400`、ID不在は `403`、想定外の失敗は安全な `500` です。JSONは16 KiBまでです。

### インストール済みコマンドの構文

```text
cognisctl modules:module-template:list
cognisctl modules:module-template:create <title>
```

## 設定

管理者用の設定フォームはありません。`auth:requireAuth` と `db:executor` が必須で、Composer、ナビゲーション、ログ、通知に必要なブラウザー機能もマニフェストに宣言します。`module_template_items` はホストのデータベース機能で `id`、`title`、`owner_id`、`created_at` を保存し、UUIDは暗号学的に生成します。

## 動作

`bootstrap.js` はモジュールのスコープでUI、API、一覧機能を登録します。各保存処理の前にスキーマを初期化します。固定表示の単一Composerカードは `max: "full"` を使い、レスポンシブ配置、文字サイズ、テーマはComposerが管理します。マウント時に前の処理を中断し、ホストのページシグナルを受け継ぎ、退出時にリクエストとリスナーを終了します。作成成功後は一覧を更新して翻訳済み通知を表示します。

無効化では登録を解除し、保存済み項目は維持します。`uninstallModule(ctx, {deleteContent})` は明示的な指定時だけ項目を消去します。派生製品ではテンプレートのUUIDを一度だけ置き換え、ID、名前空間、画像、メタデータを更新し、その後の製品UUIDは維持します。テンプレート自体に変更履歴は作らず、派生製品では翻訳済みの単一ブランチ履歴を使用します。

## セキュリティ

HTTPルートはリクエストの指定ではなく検証済みクレームから `ownerId` を取得し、一覧は常にその所有者で絞ります。機能の呼び出し側は信頼されたサーバー連携で、検証済みの所有者を渡す必要があります。クエリーは注入された実行機能とモジュール専用テーブルを使い、個別DBドライバーをインポートしません。表示するタイトルはエスケープし、ログや利用者向けのエラーはホスト機能を使用します。

## リファレンス

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/bootstrap.js)
- [Cognis](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/modules/external/TECHNICAL.en.md)

- [api/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/index.js)
- [api/routes/items/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/routes/items/index.js)
- [api/store.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/store.js)
- [ui/app.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/ui/app.js)
- [cli/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/cli/index.js)

- [ホストのモジュール・文書標準](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/standard/TECHNICAL.ja.md)
