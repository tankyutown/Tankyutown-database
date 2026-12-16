# 探究者DB（メンバー向けWebページ）

スプレッドシート「探究者DB」から、メンバーに見せてよい情報だけを取り出して表示するWebページです（GitHub Pages で公開）。

| ファイル | 中身 |
|---|---|
| `index.html` | Webページ本体。冒頭の `APPS_SCRIPT_URL` の GAS からデータを読み込んで表示する |
| `gas/member_directory.gs` | データを渡す GAS（Apps Script）の**控え**。本物は Apps Script のエディタにある |
| `tests/member_directory.test.js` | GAS の処理の確認（`node tests/member_directory.test.js`） |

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
- **合言葉を変える** … スクリプト プロパティを書き換えるだけ（再デプロイ不要。GASのキャッシュは合言葉の確認のあとなので、すぐ効く）。
  メンバーには Discord のメンバー限定のチャンネルで知らせる。外に漏れたと思ったら、すぐ変える。
- ページからの問い合わせは `gas/member_directory.gs` の `doGet(e)` が受け取る。この Apps Script のプロジェクトの `doGet` はここだけ（ほかのファイルに書かない）。
- 合言葉は全角・半角、前後の空白の違いを区別しない。違うときは、総当たりを遅らせるため1.5秒待ってから返す。

## 直すとき

- **表示する項目を足す** … `index.html` の `FIELD_MAP` と、`gas/member_directory.gs` の `PUBLIC_COLUMNS` の両方に足す。
- **地域の絞り込み** … 探究者DBの「主な活動地域」列を使う。「・」「、」「,」「/」で区切り、都道府県名で始まる書き方（「東京」「東京都渋谷区」など）はその都道府県（「東京都」）にまとめる。都道府県名・地方名のどれにも当てはまらないものは「海外」に入る。
- **並び替え** … 入会順は「会員番号」、探究ネーム順は「読み仮名」（空なら探究ネーム）で並べる。この2列は並び替えにだけ使い、画面には出さない。誕生日順では、空欄や読めない書き方の人は、どちらの向きでも末尾に出す。
- **休会・退会の印を変える** … `gas/member_directory.gs`・`index.html` の `INACTIVE_MARKS` と、
  Discordのツール（tankyutown/Tankyutown の `member_room/member_room.py` の `WITHDRAWN_MARKS`・`LEAVE_MARKS`）を全部直す。
- **GAS を直したら** … `gas/member_directory.gs` の中身を Apps Script のエディタに丸ごと貼り替えて保存し、
  「デプロイ」→「デプロイを管理」→ 鉛筆マーク →「バージョン：新バージョン」→「デプロイ」（URLは変わらない）。
  反映まで、GAS のキャッシュで最大5分かかる。
