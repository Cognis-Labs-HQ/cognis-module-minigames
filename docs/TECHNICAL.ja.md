# ゲームパック仕様

一覧の読み込み時にバージョン付きの公開 CTX パックを検出するため、モジュールの起動順序は問いません。

## インターフェース

一覧は `/games`、プレイ画面は `/games/{module}/{game}/{mode}` です。認証が必要な API は答えを除くメタデータを返します。`?game=minigames/roman` を付けると個別の全データを取得できます。

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`
- `ui:navbarLinks`, `ui:tutorials`
- `POST /api/v1/modules/minigames/rooms` → `minigames:room` (JSON)
- `create` (key, mode, difficulty, style), `join`, `start`, `poll`, `answer` (round, value), `boost` (round), `leave`
- `{"action":"create","key":"minigames/roman","mode":"choice","difficulty":"easy","style":"race"}`
- `POST /api/v1/modules/minigames/participation` → `share:liveGuest`, `share:resolveUserAccess`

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

モジュール境界でホストの翻訳 API を統一し、カタログ、ロビー、共有参加画面、ガイドで translate を使用します。両方のホスト API で選択言語と未定義キーのエラーを維持します。

回答可能な同じラウンド中に他の参加者を退出させると、回答画面やタイマーを再生成せずに戦略操作と順位表示を更新します。ラウンドの変更や回答送信時には古い回答画面を切り替えます。

通常画面と共有ルームの砦ガイドでは、ロビーの役割ボタンと各波の回答前の行動ボタンを強調します。役割は試合中に維持されますが、行動は回答を送信する前に選択します。ガイドは試合を一時停止しません。

通常画面と共有ルームの陣取りガイドでは選択可能な六角形のマスを強調します。招待の取り消しは新規参加を拒否しますが、席が保持されている認証済み参加者は猶予期間内なら新たな共有許可なしで復帰できます。強制退出または期限切れの席には復帰できません。

共有参加画面は ui:tutorials の allowGuest を用い、自動開始を無効にしてガイドを登録します。手順は表示中の参加者用操作に限定し、自由に操作できます。完了は認証済みアカウントのみホストが保存します。同じラウンド内での戦略更新では回答画面を再生成せず、戦略と順位表示を更新します。一時的な通信エラーは通知せず記録し、復帰不能なエラーを報告します。

プレイガイドは開始、正解の表示、ラウンドの進行、結果の表示を各ステップ内で待ちます。正解確認後の操作をスキップすると、残りの問題に関する案内も省略されます。

変更しないゲーム配列を公開します。検証はパック単位です。同じペアで複数の形式を使えます。解答は UTF-16 で orbit が最大16単位、tiles が2～32単位です。文字タイルでは書記素を分割しません。標準の謎解きには形式一覧に定義された港の対象を使います。

主催者は共有からユーザーやゲストを招待し、参加者がそろったら開始します。 ルームコードは60秒以内に自分の席へ戻る場合だけ使えます。 主催者が60秒以内に戻らなければルームは閉じます。 (2–8 / 4–24 / 2–24)

独自の謎解きではモジュールの ui フォルダーに画像を置き、ゲームにシーンを追加します。対象名は答えと一致させます。長方形は中心の x、中心の y、幅、高さを百分率で指定します。画像内に2～64個の対象を置けます。外部 URL は使えません。

```json
{
    "id": "desk",
    "title": "Desk",
    "modes": ["mystery"],
    "pairs": [
        ["Read", "book"],
        ["Write", "pen"]
    ],
    "scene": {
        "image": "art/desk.webp",
        "targets": { "book": [50, 50, 20, 10], "pen": [20, 10, 10, 10] }
    }
}
```

語彙、読み方、単位換算にはペアを再利用します。並べ替えや聞き取りには処理方式、操作画面、スキーマ、翻訳済みガイド、テストを一緒に追加します。互換性のないデータには新しい契約バージョンを使います。

### 内蔵の六つのゲーム

次の 6 つのデッキはゲームの有効化時に自動で読み込まれます。 [workshop.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/workshop.json)

- **かなパトロール** (`orbit`, `memory`, `choice`) 瞬間記憶で字形を覚えてから、対応するひらがなを撃ちます。むずかしい設定では選択肢が増え、時間が短くなります。
- **元素ラボ** (`verdict`, `recall`, `orbit`) 元素の名前と記号の組み合わせを判定し、大文字と小文字を区別して入力します。知らない記号では仲間に時間を追加できます。
- **搭乗口** (`tiles`, `recall`, `match`) 空港コードを3文字で組み立てます。つづりの対戦の前にペア探しで目的地を確認できます。
- **タイムカプセル** (`choice`, `verdict`, `recall`) 出来事と年の組み合わせを他の年と比べて判断します。次に選択肢なしで年を入力します。
- **方位チーム** (`match`, `choice`, `orbit`) 角度と方位を組み合わせてから、時間内に協力して進路を選びます。近い方位に注意が必要です。
- **夜の港で探そう** (`mystery`) 内蔵の港の絵で日本語のヒントを使います。かんたん設定では対象に枠が付き、協力では先に解答した人が仲間の時間を延ばせます。

## セキュリティ

ログインした全員が利用できる練習教材だけを公開してください。ゲームのリンクから解答を取得できるため、練習用です。成績、XP、長期記録は保存しません。ルームのログにアカウント ID や解答を残しません。

共有の所有者は、ルームが満員または閉鎖済みでも、個別の招待を取り消せます。取り消しは新規参加を禁止しますが、有効な認証情報を持つ既存の参加者の席は削除しません。

## リファレンス

- [ui/reuse/rounds.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/reuse/rounds.js)
- [ui/games/modes.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/modes.js)
- [api/rooms/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/rooms/index.js)
- [ui/reuse/room.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/reuse/room.js)
- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/bootstrap.js)
- [api/catalog/validate.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/catalog/validate.js)
- [ui/games/engine.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/engine.js)
- [ui/navbar.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/navbar.js)
- [data/games/schema.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/schema.json)
- [data/games/english.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/english.json)
- [data/games/japanese.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/japanese.json)
