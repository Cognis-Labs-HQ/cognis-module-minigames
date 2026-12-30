# 結果、課題、実績

**機能ブランチ** `games-ranked-progression`

## ゲームを完了して経験値を獲得します。必要な経験値はレベルごとに100ずつ増えます。

最近の成績、毎日と週間の課題、バッジ、月間順位を確認します。順位の公開も切り替えられます。 一人プレイ前に獲得済みのブーストを選ぶと、そのゲームの経験値だけが増えます。

## ランク対決 / ランク陣取り

1対1の対決か4対4の陣取りを選び、30秒以内に確認します。月間順位の公開を選べます。途中退出するとレートが下がります。

## ランク戦の問題追加と接続回復

両形式で5種類の数字の問題が日替わりになります。ルーム作成に失敗しても最後の確認を再試行でき、応答が失われた場合は変更を再送せず状態を確認します。

## 回答の保持と対戦結果の明確化

再接続した参加者の一覧を更新しても入力途中の回答は消えません。ランク戦では自分またはチームの結果が表示されます。 一時的な接続切れでは接続を確認し、変更を再送せず既存の席の状態を取得します。

## ログイン中の参加者のアカウントを保持

ライブ共有リンクから入室してもアカウントを保持し、カジュアル戦で経験値を獲得できます。ゲストにアカウント報酬は付与しません。

## 戦略選択中も回答を保持

戦略の確認結果は戦略操作と参加者一覧だけを更新します。すぐに答えても確認後に送信し、次の問題に誤って送ることはありません。

## プレイ中のアカウント削除

アカウントを削除すると進行中のゲーム状態が消去され、後からランク戦の結果が確定しても削除済みレーティングは復元されません。

## ランク戦の問題を拡充しキャンセルを改善

両形式のランク戦は言語に依存しない9種類の日替わり問題を使用します。レートの取得中にキャンセルしても後から待機列に入ることはありません。

## 獲得報酬の保持と公平な棄権結果

精算処理中でも、終了済みルームから退出して獲得済みの報酬が失われることはありません。ランク戦の領土戦で両チームが同時に棄権した場合、残ったプレイヤーは引き分けとなり、棄権したプレイヤーはそれぞれレーティングを失います。マップの勝者が決まらずに試合時間が終了した場合も引き分けです。棄権したプレイヤーには自身の棄権結果が表示されます。

## 途切れた一人プレイの復元

ラウンドの応答が失われても、タイマーや結果画面が停止したままになりません。操作を再送せず、既存の認証済みセッションの状態を復元します。

## ランク戦の操作性向上

待機列の更新時にカウントダウンだけを更新し、準備完了・キャンセルのフォーカスや押下中の操作を妨げません。新しい確認が必要になると通知されます。

## 最新ライブラリの練習と文の組み立て

言語モジュールは `<moduleId>:gameSource` バージョン1のオブジェクトとして、`{ games }` を返す `read(actor)` 関数を公開できます。検証済みアカウントIDとロールはホストのライブラリ認可コントラクトを介してのみ利用します。ゲームIDは `library-` で始まり、適切なコンテンツがなければ空配列を返せます。不正なデッキは他の有効なデッキに影響せず、カタログには答えを含めません。公開gamePackとは異なり、アカウントごとに最新内容を取得し、ルーム・ランク戦・XPには利用しません。開始・再開始時に再取得し、読み込んだラウンドはブラウザ内にのみ保持されます。文の組み立て（`sequence`）は空白や句読点を保持した2～24個のUnicode単語区分を並べて正確な文を作る、一人用で時間制限のない遊び方です。 ライブラリ練習では次へを選ぶまでフィードバックを表示します。復習は認可済みデッキを再取得し、変更されていない閲覧可能な誤答ペアだけを選び、新しいスコアと誤答一覧をブラウザ内にのみ保持します。

## 認可されたライブラリ全体で練習

ライブゲームソースは1,000組を超えても検証済みの全ペアを保持します。認証済みの詳細ルートから一人用練習に全デッキを返し、一覧に答えを含めず、非公開データはルームや進捗には使いません。

## コミット

- [a48f094](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/a48f094f1b6c8dbe78a55a7104637d5298d58e57)
- [6a9dcbf](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/6a9dcbf5de77a35d9befe737de42b2d93cfb51aa)
- [91fd144](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/91fd144eaf9087f9f894df9e93de8390b5bffeb8)
- [9a71486](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/9a714860243edfe5a28161c63d3a3f4702b74d91)
- [1988f04](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/1988f042a58ddd37804f3c043864e346108b2d3d)
- [25a8b18](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/25a8b1807a1c67693ec7f6a2c0c528ce91fd3ebc)
- [18de4e0](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/18de4e083474c7566b30f45e033ae5baa82a0429)
- [b98e17b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b98e17b4746a138b509f23b8ba6eedc7f409b2a6)
- [d629e05](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d629e05a38dfdcdbac243ce7551bd29c8e6cc866)
- [257d80d](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/257d80da9e3a83d6b46f6ace16b21f8fdbc660b3)
- [af23f56](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/af23f5610015ddeabdb2451b382ed8c70e481930)
- [0e3e7cf](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/0e3e7cf4bb3cfae85d62ba390863e8c051902370)
- [2a9472e](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/2a9472eefebd074ca7fb4262954ecc878ebb63db)
- [41049ae](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/41049ae59a0d929286ef6a4f4f49f1386f79c1b3)
- [e441b4c](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/e441b4c5c129f9df8b478aad65d7fa237f421534)
- [4b3b6c3](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/4b3b6c3b6d122145c0c4c8f40396eec22564144b)
- [dfe21dc](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/dfe21dc8190cfc42c2a6b1c88122bedd0651473b)
- [b3f2ea8](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b3f2ea8c25329169947e51aa950bcb37b38de704)
- [da1dce4](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/da1dce402c74f2e0910aaf304b61b7b5ca4d1a8f)
- [7b71339](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/7b71339186d21ba7c655a345fe2d3e51bc9fe9f0)
