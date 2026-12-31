# ゲームパック仕様

一覧の読み込み時にバージョン付きの公開 CTX パックを検出するため、モジュールの起動順序は問いません。

## インターフェース

一覧は `/games`、プレイ画面は `/games/{module}/{game}/{mode}` です。認証が必要な API は答えを除くメタデータを返します。

検証付きのゲームでは正解をサーバーに保持します。ルームと待機列は単一プロセスで動作します。報酬は台帳に、月間レートはデータベースに保存します。順位は初期設定では非公開です。日替わりの課題は UTC の午前0時に、週間課題は月曜日に更新されます。

認証付き一人用の state 操作は、リビジョンを進めずにIDで現在のセッションを読み取ります。操作の応答が不明な場合、クライアントは接続を確認して状態を取得し、操作を再送しません。復元の猶予は60秒です。

ランク戦では UTC の日付ごとに言語に依存しない9種類のモジュール内の問題が切り替わり、両形式とも選択式10問を予定し、陣取りでは必要に応じて決着問題を追加します。ルーム割り当てに失敗しても最後の確認を再試行できます。応答が不明な場合、ブラウザーは変更を再送せず待機列の状態を再確認します。レートの取得中にキャンセルした場合は取得結果を破棄します。UTC の月が切り替わった場合は新しいシーズンで再試行します。 待機列の更新時にカウントダウンだけを更新し、準備完了・キャンセルのフォーカスや押下中の操作を妨げません。新しい確認が必要になると通知されます。

同じラウンドで参加者一覧だけが更新された場合、回答中の操作要素を保持します。ランク戦では現在の参加者またはそのチームの結果を示します。 一時的なサーバーや接続の障害時には共有の接続確認を行い、席の有効期限内に3秒間隔で状態を再取得します。変更は再送しません。 対応するホストでは接続切れの間、進行中の画面を一時停止し、オフラインでゲーム内容を公開したり操作を再送したりしません。

明示的なユーザー共有がない場合、リンク参加時は `share:liveAccount` で確認済みのアカウントと直前に解決した共有 ID を検証します。参加済みの席では操作ごとにアカウント認証を確認し、リンクの無効化や期限切れ後は新規参加を許可しません。

ホストでアカウント削除が確定した場合、参加中のルーム、一人用セッション、ランク戦の待ち行列から該当アカウントを除外します。進行中のランク戦は棄権扱いで終了し、残りの参加者の結果は保存しますが、削除済みアカウントのレーティングは再作成しません。開始済みのレーティングや表示設定の書き込みが終わってからレコードを削除します。認証付きルーム・進捗リクエストは、サイズ制限付きリクエスト本文を読み取った後にアクセス権を再確認します。

ゲームのブラウザー用画像は `ui/assets/` に置き、モジュールの静的UI登録により `/static/modules/minigames/assets/` で配信します。ナビゲーションは `ui:navbarLinks` で固定リンクを登録し、ラベルと検索カテゴリは現在の表示言語のゲームXMLを使います。招待は参加権限に限定して `share:uiGateway.mountTrigger` と `share:openPopup` を利用します。ルームコードは既存の席への再接続専用で、ゲーム独自の共有トークンは発行しません。

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`
- `ui:navbarLinks`, `ui:tutorials`
- `share:uiGateway`, `share:openPopup`
- `POST /api/v1/modules/minigames/rooms` → `minigames:room` (JSON)
- `create` (key, mode, difficulty, style), `join`, `start`, `poll`, `answer` (round, value), `boost` (round), `leave`
- `{"action":"create","key":"minigames/roman","mode":"choice","difficulty":"easy","style":"race"}`
- `POST /api/v1/modules/minigames/participation` → `share:liveGuest`, `share:liveAccount`, `share:resolveUserAccess`
- `POST /api/v1/modules/minigames/progression` → `minigames:progression`, `engagement:recordActivity`, `engagement:ledger`, `engagement:achievements`, `engagement:leaderboards`, `db:executor`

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

独自の謎解きではモジュールに登録したUIディレクトリの `assets/`に画像を置き、ゲームにシーンを追加します。対象名は答えと一致させます。長方形は中心の x、中心の y、幅、高さを百分率で指定します。画像内に2～64個の対象を置けます。外部 URL は使えません。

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
        "image": "assets/desk.webp",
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

### 最新ライブラリの練習と文の組み立て

ライブライブラリのデッキは1,000組を超える場合も、検証・認可された全ペアを保持します。練習ではデッキ全体から出題します。静的な公開 gamePack の明示的な上限は維持します。

言語モジュールは `<moduleId>:gameSource` バージョン1のオブジェクトとして、`{ games }` を返す `read(actor)` 関数を公開できます。検証済みアカウントIDとロールはホストのライブラリ認可コントラクトを介してのみ利用します。ゲームIDは `library-` で始まり、適切なコンテンツがなければ空配列を返せます。不正なデッキは他の有効なデッキに影響せず、カタログには答えを含めません。公開gamePackとは異なり、アカウントごとに最新内容を取得し、ルーム・ランク戦・XPには利用しません。開始・再開始時に再取得し、読み込んだラウンドはブラウザ内にのみ保持されます。文の組み立て（`sequence`）は空白や句読点を保持した2～24個のUnicode単語区分を並べて正確な文を作る、一人用で時間制限のない遊び方です。 ライブラリ練習では次へを選ぶまでフィードバックを表示します。復習は認可済みデッキを再取得し、変更されていない閲覧可能な誤答ペアだけを選び、新しいスコアと誤答一覧をブラウザ内にのみ保持します。

## セキュリティ

ゲームを完了して経験値を獲得します。必要な経験値はレベルごとに100ずつ増えます。 一人プレイ前に獲得済みのブーストを選ぶと、そのゲームの経験値だけが増えます。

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
