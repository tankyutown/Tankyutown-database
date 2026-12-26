# 探究者DB（メンバー向けWebページ）

スプレッドシート「探究者DB」から、メンバーに見せてよい情報だけを取り出して表示するWebページです（GitHub Pages で公開）。

| ファイル | 中身 |
|---|---|
| `index.html` | Webページ本体。冒頭の `APPS_SCRIPT_URL` の GAS からデータを読み込んで表示する |
| `group.html` | 運営用の「グループ分け／ランダム1on1」ツール（https://tankyutown.github.io/Tankyutown-database/group.html ）。メンバー向けのページからはリンクしない |
| `stats.html` | 運営用の統計サイト（https://tankyutown.github.io/Tankyutown-database/stats.html ）。メンバー向けのページからはリンクしない |
| `gas/member_directory.gs` | データを渡す GAS（Apps Script のファイル `member_directory`）の**控え**。変えたら Apps Script に貼り替える |
| `tests/member_directory.test.js` | GAS の処理の確認（`node tests/member_directory.test.js`） |
| `vendor/qrcode.js` | QRコードを作る部品（qrcode-generator 2.0.4、MITライセンス）。もらったまま置いているので、書き換えない |
| `images/` | 左上のアイコン（Qたん）とタブのアイコン。Googleドライブの画像に頼らず、リポジトリに置く |

## データの流れ

探究者DB（スプレッドシート） → GAS `doGet` → `getMemberDirectoryJson`（`?page=members&pass=合言葉`） → `index.html`

- GAS は、休会・退会の人（「休会・退会」列の1文字目が ×・△・〇）を除き、`PUBLIC_COLUMNS` の列だけを渡す。
  Discord ID などページで使わない列は、外に出さない。
- 列はどれも見出しの名前で探すので、シートの列の位置を入れ替えても動く（見出しの名前は変えない）。
- `index.html` は、念のためもう一度、休会・退会の人を除いて表示する。

## 合言葉（メンバー以外に見せないため）

ページは一般公開なので、データは**合言葉が合ったときだけ**GASから返す。

- 合言葉は、Apps Script の「プロジェクトの設定」→「スクリプト プロパティ」の `MEMBER_DIRECTORY_PASSPHRASE`（8文字以上）。
  未設定・短すぎるときは、だれにもデータを返さない。
- ページは最初に合言葉を聞き、その端末に覚えておく。合言葉が違えば、もう一度聞く（前に表示したデータも消す）。
- 合言葉が合うまでは、一覧の画面を出さずに合言葉の画面だけを出す（`<html>` に `locked` が付いているあいだ）。合言葉を端末に覚えるのは、GASが「合っている」と返したあとだけ。
- **合言葉を変える** … スクリプト プロパティを書き換えるだけ（再デプロイ不要。GASのキャッシュは合言葉の確認のあとなので、すぐ効く）。
  メンバーには Discord のメンバー限定のチャンネルで知らせる。外に漏れたと思ったら、すぐ変える。
- ページからの問い合わせは `gas/member_directory.gs` の `doGet(e)` が受け取る。この Apps Script のプロジェクトの `doGet` はここだけ（ほかのファイルに書かない）。`page=group` は運営ツール（tankyutown/Tankyutown の `gas/town_tools.gs`）に、`page=oneonone` は1on1のお誘いツール（同じく `gas/one_on_one.gs`）に、`page=stats` は統計サイト（同じく `gas/stats.gs`）に回す。
- 合言葉は全角・半角、前後の空白の違いを区別しない。違うときは、総当たりを遅らせるため1.5秒待ってから返す。

## 直すとき

- **表示する項目を足す** … `index.html` の `FIELD_MAP` と、`gas/member_directory.gs` の `PUBLIC_COLUMNS` の両方に足す。
- **タグの絞り込み** … 検索欄の下の「タグで絞り込む」。開いたときはいつも閉じていて、押すと「活動地域タグ」「世代タグ」「探究タグ」が出る（名前はシートの見出しと同じ）。選んでいるタグをもう一度押すと外れ、何も選んでいなければ全員を表示する。選んでいるタグは、閉じていても見出しに出る。
- **活動地域タグ** … 探究者DBの同じ名前の列（例：🗼東京、🌆関東）をそのまま使う（Discordのメンバールームのタグと同じ列）。「、」で区切り、絵文字は省略してもよい。「なし」の人はどの地域にも入らない。並び順と絵文字は `index.html` の `REGION_TAGS`（tankyutown/Tankyutown の `member_room/member_room_tags.py` の `TAGS` と同じ）。都道府県は、検索欄に入れて探す（「主な活動地域」列を見る）。
- **並び替え** … 入会順は「会員番号」、探究ネーム順は「読み仮名」（空なら探究ネーム）で並べる。この2列は並び替えにだけ使い、画面には出さない。誕生日順では、空欄や読めない書き方の人は、どちらの向きでも末尾に出す。
- **世代タグ** … 探究者DBの「世代タグ」列（例：🏫高校生）を、カードと詳細の名前の下に小さく表示する。空欄の人は何も出さない。「タグで絞り込む」でも使う（並び順と絵文字は `index.html` の `GEN_TAGS`。Discordのツールの `TAGS` と同じ）。
- **詳細のポップアップのボタン** … 名前の下に「🔳 QRコードを表示」「💬 メンバールームへ」「🤝 1on1に誘う」を並べる（色は LP のイエロー・ブルー・ブラウンの薄い版）。前の2つは、探究者DBの `thread_url` 列（Discordのツールがメンバールームを作るときに書き込む）にリンクがある人だけに出す。`https://discord.com/…` のリンクだけを使う。
- **人に見せる用の画面（QRコード）** … 「QRコードを表示」を押すと、画面いっぱいに出る。メンバー以外の人に見せることもあるので、**探究ネーム・探究タグ・QRコードだけ**にする（本名・写真・世代・誕生日は足さない）。QRコードは `thread_url` からその端末の中で作る（画像の保存や作り直しは要らない。リンクを外部のQR作成サービスに送らない）。ダークモードでも白地に黒のまま（読み取れなくなるため）。
- **スマホのカード** … 幅600px以下では、1人を横長の1枚にして、左にアイコン、右に名前・世代タグ・探究タグを並べる。
- **スマホのポップアップ** … 幅600px以下では画面の下から出し、高さを画面の78%までにして、上に暗い余白を必ず残す（そこをタップすると閉じる）。閉じるボタンはスクロールしても右上に残る。スマホの「戻る」やEscキーでも閉じる。
- **休会・退会の印を変える** … `gas/member_directory.gs`・`index.html` の `INACTIVE_MARKS` と、
  Discordのツール（tankyutown/Tankyutown の `member_room/member_room.py` の `WITHDRAWN_MARKS`・`LEAVE_MARKS`）を全部直す。
- **GAS を直したら** … `gas/member_directory.gs` の中身を Apps Script のエディタのファイル `member_directory` に丸ごと貼り替えて保存し、
  「デプロイ」→「デプロイを管理」→ 鉛筆マーク →「バージョン：新バージョン」→「デプロイ」（URLは変わらない）。
  反映まで、GAS のキャッシュで最大5分かかる。

## 1on1のお誘い（`index.html` のポップアップ）

- メンバーの詳細を開くと「🤝 1on1に誘う」。自分の探究ネーム・理由（任意）・口調をえらぶと、GAS（tankyutown/Tankyutown の `gas/one_on_one.gs`）が
  Claude で「お誘いの下書き」と「話題を3つ」をつくって返す。送るのは本人（コピーして相手のメンバールームへ）。
- GAS とは `?page=oneonone&action=draft|bridge&pass=…&target=相手の会員番号&self=自分の会員番号&reason=…&tone=…` でやり取りする。合言葉は探究者DBと同じ。
- 使うたびに運営アラートチャンネルに知らせが届く。AI に送る情報・オプトアウト（シートの `AI利用` 列）などの決めごとは tankyutown/Tankyutown の docs/decisions.md #31。
- 返ってきた文は `textContent` で出す（innerHTML に入れない）。

## グループ分けツール（`group.html`・運営用）
- 開くと運営の合言葉を聞かれる（GAS のスクリプト プロパティ `TOWN_TOOLS_PASSPHRASE`。探究者DBの合言葉とは別）。一度入れるとその端末に保存される。
- グループ分けはブラウザの中だけで行う。ランダム1on1の「前にペアになった人を避ける」ための履歴は、GAS（tankyutown/Tankyutown の `gas/town_tools.gs`）が
  スプレッドシートの「ペア履歴」シートに1組1行で持つ。「履歴をリセット」はシートに「--- リセット ---」の行を足す（その行を消せば元に戻る）。
- 画面を直すときは `group.html` を直して main に入れるだけ（GAS の貼り替えは要らない）。

## 統計サイト（`stats.html`・運営用）
- 合言葉は GAS のスクリプト プロパティ `STATS_PASSPHRASE`（探究者DBの合言葉とは別）。一度入れるとその端末に保存される。
- GAS（tankyutown/Tankyutown の `gas/stats.gs`）が集計した数だけを `?page=stats&pass=…` で受け取る。名前などは届かない。
- タウンニュースの反応・参加人数などは「運営用」だけに出す。「発信用」に出すのは `PUB` の6つ（会員数・イベント・入退会・世代・活動拠点・継続率）だけ（足すときは運営に確かめる）。
- 「発信用」の画像は、5名未満の項目をほかの項目とまとめて作る（tankyutown/Tankyutown の docs/decisions.md #36。外さない）。
- `stats.html?demo` で、架空の数字の画面を確かめられる。画面を直すときは `stats.html` を直して main に入れるだけ。
