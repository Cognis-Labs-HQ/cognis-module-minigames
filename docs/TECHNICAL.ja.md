# ゲームパック仕様

一覧の読み込み時にバージョン付きの公開 CTX パックを検出するため、モジュールの起動順序は問いません。

## インターフェース

一覧は `/games`、プレイ画面は `/games/{module}/{game}/{mode}` です。認証が必要な API は答えを除くメタデータを返します。`?game=minigames/roman` を付けると個別の全データを取得できます。

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`, `ui:navbarLinks`, `ui:tutorials`

## 設定

提供元のマニフェストの `capabilities` に実際のモジュール ID を使って機能を追加し、起動時に JSON ファイルを公開します。ゲームの UUID への依存は不要です。

```json
{
    "games": [
        {
            "id": "kana",
            "title": "Hiragana",
            "pairs": [
                ["あ", "a"],
                ["い", "i"],
                ["う", "u"]
            ]
        }
    ]
}
```

```js
import pack from "./games.json" with { type: "json" };

export function bootstrapModule(ctx) {
    const id = ctx.moduleId + ":gamePack";
    ctx.getCapability("system:contracts").define(id, {
        version: 1,
        kind: "object",
        members: { games: "object" },
        description: "Hiragana practice",
    });
    ctx.contributePublicCapability(id, pack);
}
```

固定 ID には英小文字、数字、ハイフンを使います。各パックに一意の ID を持つゲームを1～100件、各ゲームに問題と答えがそれぞれ重複しないペアを2～1000組登録します。タイトルは文字列または英語を含む言語別の値です。タグは検索に使われます。出題数は2からペア数までで、既定値は10問、10組未満なら全問です。

`"modes": ["choice", "recall", "match"], "rounds": 3, "tags": ["日本語"]`

## 動作

標準形式は他の答えから選択肢を生成します。入力問題は前後の空白を除いて NFC で正規化し、完全一致で判定します。ペア探しは最大4組を表示します。形式ごとに検索可能なカードが作られます。無効化すると登録は解除されます。進行中のプレイは手元のコピーを使います。

語彙、読み方、単位換算にはペアを再利用します。並べ替えや聞き取りには処理方式、操作画面、スキーマ、翻訳済みガイド、テストを一緒に追加します。互換性のないデータには新しい契約バージョンを使います。

## セキュリティ

ログインした全員に公開できる教材だけを登録してください。答えはブラウザーに届き、得点は端末内に留まります。API は認証を確認し、不正なパックを除外します。マークアップは文字列として表示します。

## リファレンス

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/bootstrap.js)
- [api/catalog/validate.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/catalog/validate.js)
- [ui/games/engine.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/engine.js)
- [ui/navbar.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/navbar.js)
- [data/games/schema.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/schema.json)
- [data/games/english.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/english.json)
- [data/games/japanese.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/japanese.json)
