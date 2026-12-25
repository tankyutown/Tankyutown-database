# CLAUDE.md — このリポジトリで作業する Claude Code への指示

探究タウンの「探究者DB」をメンバー向けに表示するWebページです。まず `README.md` を読んでください。
作業の決まり（日本語で会話する・作業ブランチ・「mainにマージしてください」でだけマージ・秘密と個人情報の扱い）は、
Discordのツールのリポジトリ（tankyutown/Tankyutown）の `CLAUDE.md` と同じです。

- **メンバーには未成年もいる。** GAS からページに渡す列（`PUBLIC_COLUMNS`）を増やすときは、メンバーに見せてよい情報か確かめる。
- **ページは一般公開。データは合言葉（`MEMBER_DIRECTORY_PASSPHRASE`）が合ったときだけ返す。** この確認を外したり、合言葉の前にデータやキャッシュを返したりしない。
- `gas/member_directory.gs` は Apps Script のファイル `member_directory` の控え。変えたら、依頼者に Apps Script への貼り替えと「新バージョン」でのデプロイを頼む（同じプロジェクトのほかのファイルは tankyutown/Tankyutown の `gas/`）。
- この Apps Script のプロジェクトの `doGet` は `gas/member_directory.gs` だけ。運営ツール（`page=group`）は tankyutown/Tankyutown の `gas/town_tools.gs` に回す。
- `index.html` の「🤝 1on1に誘う」は、GAS（tankyutown/Tankyutown の `gas/one_on_one.gs`）と `?page=oneonone` でやり取りする。返ってきた文は `textContent` で出す。
- `group.html` は運営用のグループ分けツール。GAS とは `?page=group&action=history|save|reset&pass=` でやり取りする（GAS 側は tankyutown/Tankyutown の `gas/town_tools.gs`）。合言葉は探究者DBのものとは別（`TOWN_TOOLS_PASSPHRASE`）。名前は `textContent` で出す。
- `stats.html` は運営用の統計サイト。GAS とは `?page=stats&pass=` でやり取りする（GAS 側は tankyutown/Tankyutown の `gas/stats.gs`）。このリポジトリは公開なので、本物の数字を書かない。発信用の「5名未満はまとめる」を外さない。
- 変えたら `node tests/member_directory.test.js` を流す。ページはブラウザで開いて、偽のデータで表示を確かめる。
- メンバーが書いた文字（名前・タグ・リンクなど）を `innerHTML` に入れるときは、必ず `escapeHtml()` を通す。リンクは http/https のものだけにする。
