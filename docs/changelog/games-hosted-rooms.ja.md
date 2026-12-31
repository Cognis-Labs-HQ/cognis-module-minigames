# 陣取り / 砦の防衛

**機能ブランチ** `games-hosted-rooms`

## 主催者は共有からユーザーやゲストを招待し、参加者がそろったら開始します。

ルームコードは60秒以内に自分の席へ戻る場合だけ使えます。 主催者が60秒以内に戻らなければルームは閉じます。

## 陣取り

4～24人。隣のマスを選んで占領や攻撃、自分のマスを選んで強化します。正解すると同時に行動します。つながったマスは防御力が上がり、二重下線のマスは3点です。10問後の得点か延長戦で勝負が決まります。

## 砦の防衛

2～24人。ロビーで役割を選び、回答前に行動を選びます。正解すると実行し、役割の能力が使えるときは効果が3倍になります。砦を守り、5波ごとに協力してボスと戦いましょう。

## 戦略操作の改善

砦の防衛で開始前に役割を選べるようにしました。陣取りで選択できるマスを合法なものだけに限定しました。

## ゲームの招待を取り消す

共有の所有者は、ルームが満員または閉鎖済みでも、個別の招待を取り消せます。取り消しは新規参加を禁止しますが、有効な認証情報を持つ既存の参加者の席は削除しません。

## 参加者の変動時もロビーの操作を維持

プレイヤーの参加、退出、再接続時は、ロビーの操作部品を再生成せずに参加者一覧と席数を更新します。開始ボタンは現在の席数に応じて切り替わり、招待自体が変更されない限り招待ボタンとキーボードフォーカスを維持します。

## 短時間の接続切断から復帰

短時間の接続切断時も現在のライブ画面を維持し、接続が戻ると既存の席を再確認します。回答や戦略操作は再送信しません。他のプレイヤーが再接続しても入力中の回答は消えません。

## 参加者ガイドと回答入力の保持

共有ルームの見出しから、招待されたアカウントとゲストは参加者向けガイドを開けます。ガイドは自動開始せず、試合も一時停止しません。同じ未回答ラウンド内で戦略を変えても、入力中の文字やタイルは保持されます。一時的な通信エラーは通知せず再試行し、席を完全に失った場合はエラーを表示します。

## 協力プレイの正解数を保持

受理済みの正解は、参加者が退出・除外された場合や席の有効期限が切れた場合も、当初のチーム目標に向けて加算されたままになります。

## ゲームの主催には共有機能が必要

共有機能がなくても一人でのプレイや既存の席への再接続は可能です。主催するには招待・参加認可の機能が必要で、共有機能が利用できない場合は説明が表示されます。

## 進行中のゲームへの招待を再度開く

有効な共有リンクから満員または開始済みのルームを開き、参加者が自分の席に再接続できます。古い招待から新規参加はできません。招待の更新、除外、有効期限は引き続き適用されます。

## 主催者の操作と再接続猶予

ログイン済みの主催者は共有ページでも主催者の操作を利用できます。退出してもほかの参加者の進行を止めずに60秒間席を保持し、同じ共有ページやルームコードで復帰できます。参加者の除外は引き続き即時に反映されます。

## 共有ゲームの役割別ガイド

ログイン済み主催者の操作は利用可能な場合だけ説明し、参加者には入退室に合った案内を表示します。ゲームを止めずに必要なときに開けます。

## 在席中の人数に応じた協力目標

試合開始時に在席しているプレイヤーの人数からチーム目標を決めます。離席中の予約席は目標を増やさず、復帰したプレイヤーも引き続き貢献できます。

## 在席プレイヤーに応じた戦略調整と主催者ガイド

陣取りは予約席より先に在席プレイヤーを均等に振り分けます。砦の防衛は在席・接続中の人数に応じて敵の強さを調整します。通常の主催者ガイドでは設定、戦略、除外の操作群から利用可能な最初の操作を選びます。

## 陣取りガイドと予約済みアカウント席

通常画面と共有ルームの陣取りガイドでは選択可能な六角形のマスを強調します。招待の取り消しは新規参加を拒否しますが、席が保持されている認証済み参加者は猶予期間内なら新たな共有許可なしで復帰できます。強制退出または期限切れの席には復帰できません。

## 砦の役割と各波の行動

通常画面と共有ルームの砦ガイドでは、ロビーの役割ボタンと各波の回答前の行動ボタンを強調します。役割は試合中に維持されますが、行動は回答を送信する前に選択します。ガイドは試合を一時停止しません。

## 参加者の管理中も回答入力を保持

回答可能な同じラウンド中に他の参加者を退出させると、回答画面やタイマーを再生成せずに戦略操作と順位表示を更新します。ラウンドの変更や回答送信時には古い回答画面を切り替えます。

## ホスト型ゲームの翻訳互換性

モジュール境界でホストの翻訳 API を統一し、カタログ、ロビー、共有参加画面、ガイドで translate を使用します。両方のホスト API で選択言語と未定義キーのエラーを維持します。

## コミット

- [623ab8b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/623ab8b9939821ddd82093bb87c011f921f9075f)
- [d65a831](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d65a8312a9a517a973f6b5b7b1f665a4350c0ecb)
- [b0a9de5](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b0a9de54e2cb59bfb4e0babd1395b8eef360df86)
- [d720009](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d720009d64cffe12d2a72d6b8449d41894f5909b)
- [c7c11ae](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/c7c11aea5cf06b5984b8177a704241767b6a582c)
- [dc4764d](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/dc4764d6729b9af12025f663297327b2f3cb674c)
- [85abc9b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/85abc9b8c0782e772a12248c7de6555a047775fc)
- [4ba9a6b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/4ba9a6b4ecedf53fb48dc4913a11844edb8ea10d)
- [1fc2bf2](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/1fc2bf22805f9246bfd137220629b8e0e458f3c5)
- [0f235f4](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/0f235f497a4159356dd240682ef47c0e2518f613)
- [e59faa2](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/e59faa2320dd37e283702b06df6da2b58c5e7fe8)
- [93b2383](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/93b23832d917818a7ecd410c4bf8545a73750d31)
- [d0901ed](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d0901edfe97634ead1a08fc5143fd6c7372f4873)
- [5a4228f](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/5a4228f932829250a5748f8057cd3df7015d8e2f)
- [a41f372](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/a41f372d074a7267041da5effca1afc7e1207cc5)
- [66490fb](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/66490fb35fc919843e6e3a1c6b9bb26e5098ca31)
- [be2d791](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/be2d7917ce3d24399e4d85b6322348470a755e50)
- [41bca71](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/41bca71a7acdea138258d71eb674c33f9bfe104c)
- [0ba2583](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/0ba258313b52ae2b4fe9872f1fd07c6c16551e0a)
- [ecb0919](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/ecb09194f1277a99320fdb4df834e5f5e492017e)
- [8bce8ce](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/8bce8ce2e8a74b128f24436a472559ad58222140)
