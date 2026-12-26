/* ============================================================
   探究者DB メンバー一覧 用（Webページ index.html にデータを渡す）
   ============================================================
   ※ このファイルは、Apps Script のファイル「member_directory」の正本（控え）です。
     直したら、Apps Script のエディタに丸ごと貼り替えて保存し、
     「デプロイ」→「デプロイを管理」→ 鉛筆マーク →「バージョン: 新バージョン」→「デプロイ」で反映します
     （URL は変わりません）。ほかのファイルは tankyutown/Tankyutown の gas/ にあります。

   ■ Webページに渡すもの
     ・「休会・退会」列の1文字目が ×（退会）・△（休会）・〇（以前の印）の人は渡さない
       （列は見出しの名前で探すので、位置を入れ替えてもよい。見出しが無いときは止める）
     ・PUBLIC_COLUMNS に書いた列だけを渡す（Discord ID・メモなど、ページで使わない列は外に出さない）
       → Webページに新しい項目を出したいときは、ここと index.html の FIELD_MAP の両方に足す

   ■ 合言葉（メンバー以外に見せないため）
     ・スクリプト プロパティ MEMBER_DIRECTORY_PASSPHRASE に合言葉を入れる（8文字以上）。
       ページから届いた合言葉が一致したときだけデータを返す。未設定なら、だれにも返さない。
     ・合言葉を変えるときは、このプロパティを書き換えるだけ（再デプロイ不要）。
     ・ページからの問い合わせは、このファイルの doGet(e) が受け取る（このプロジェクトの doGet はここだけ）。
     ・page=group は、運営ツール（tankyutown/Tankyutown の gas/town_tools.gs の townToolPage）に回す。
       運営ツールは別の合言葉（TOWN_TOOLS_PASSPHRASE）で守られている。
     ・page=stats は、統計サイト（tankyutown/Tankyutown の gas/stats.gs の statsPage）に回す。別の合言葉（STATS_PASSPHRASE）で守られている。
     ・page=oneonone は、1on1のお誘いツール（tankyutown/Tankyutown の gas/one_on_one.gs の oneOnOnePage）に回す。

   ★ 設定 — シート名・列名を変えた場合はここを変更してください
   ============================================================ */
const MEMBER_SHEET_NAME = "探究者DB";

// 休会・退会の列の見出し。見出しを変える途中でも動くよう、古い見出しも並べておく
const STATUS_HEADERS = ["休会・退会", "休会？"];

// この印で始まる人は、在籍していないので渡さない（×：退会　△：休会　〇：以前の印）
// ※ 同じ一覧が index.html と、Discordのツール（tankyutown/Tankyutown の member_room/member_room.py）にもある。変えるときは全部直す
const INACTIVE_MARKS = "×✕✖╳△▲〇○◯●";

// Webページに渡す列（index.html の FIELD_MAP と同じ見出し）
const PUBLIC_COLUMNS = [
  "入会日", "会員番号", "読み仮名", "名前", "探究ネーム", "主な活動地域", "活動地域タグ", "誕生日", "MBTI", "SNSリンク",
  "職業・取組紹介", "趣味・特技・好きなこと", "探究したいこと・やってみたいこと", "皆へ一言",
  "探究タグ", "世代タグ", "新メンバータグ", "写真URL",
  "thread_url", // メンバールーム（Discordのフォーラムのスレッド）へのリンク。Discordのツールが書き込む
  "emoji",      // メンバールームのタイトルの絵文字。Discordのツールが書き込む（1on1のお誘いの名前の一覧に使う）
  "インタビュー本文", "インタビュー画像URL", "インタビュー概要", "インタビュー担当者",
];

// キャッシュの1チャンクあたりの最大文字数
// （CacheServiceは1件あたり100KBまでのため、余裕を持って90,000文字に分割）
const CACHE_CHUNK_SIZE = 90000;
const CACHE_TTL_SECONDS = 300; // キャッシュ保持時間（5分）
const MEMBER_CACHE_KEY = "memberDirectoryData_v10"; // 渡す中身を変えたら、名前を変える（古いキャッシュを使わないため）
/* ============================================================ */

// 合言葉を入れておくスクリプト プロパティの名前と、合言葉の最低の長さ
const PASSPHRASE_PROPERTY = "MEMBER_DIRECTORY_PASSPHRASE";
const PASSPHRASE_MIN_LENGTH = 8;

// 全角・半角や前後の空白の違いで弾かれないようにそろえる
function normalizePassphrase(value) {
  return String(value == null ? "" : value).normalize("NFKC").trim();
}

// 合言葉の確認。戻り値: "ok" / "not_configured"（GAS側が未設定・短すぎる） / "wrong"
function checkPassphrase(given, expected) {
  const want = normalizePassphrase(expected);
  if (want.length < PASSPHRASE_MIN_LENGTH) return "not_configured";
  return normalizePassphrase(given) === want ? "ok" : "wrong";
}

function jsonOutput(value) {
  return ContentService
    .createTextOutput(typeof value === "string" ? value : JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

// ページ（index.html）からの問い合わせの入り口。「?page=members&pass=合言葉」で呼ばれる
// ※ この Apps Script のプロジェクトで doGet はここだけ。ほかのファイルに doGet を書かない（2つあると片方しか動かない）
function doGet(e) {
  const page = e && e.parameter ? e.parameter.page : "";
  if (page === "members") return getMemberDirectoryJson(e);
  // 運営ツール（グループ分け）。合言葉の確認は townToolPage が行う
  if (page === "group" && typeof townToolPage === "function") return townToolPage(e);
  // 1on1のお誘いツール（メンバー用。合言葉は探究者DBと同じ。確認は oneOnOnePage が行う）
  if (page === "oneonone" && typeof oneOnOnePage === "function") return oneOnOnePage(e);
  // 統計サイト（運営用。別の合言葉 STATS_PASSPHRASE。確認は tankyutown/Tankyutown の gas/stats.gs の statsPage が行う）
  if (page === "stats" && typeof statsPage === "function") return statsPage(e);
  return jsonOutput({ error: "unknown_page" });
}

// 探究者DBのデータを返す（合言葉が合うときだけ）
function getMemberDirectoryJson(e) {
  if (!e || !e.parameter) {
    // 呼び出し側が e を渡していない（doGet の修正漏れ）。データは返さない
    return jsonOutput({ error: "no_request" });
  }
  const expected = PropertiesService.getScriptProperties().getProperty(PASSPHRASE_PROPERTY);
  const result = checkPassphrase(e.parameter.pass, expected);
  if (result !== "ok") {
    if (result === "wrong") Utilities.sleep(1500); // 総当たりで試されにくくする
    return jsonOutput({ error: result === "wrong" ? "wrong_passphrase" : "not_configured" });
  }

  const cache = CacheService.getScriptCache();

  // キャッシュがあれば、Spreadsheetを読まずに即返す
  const cachedJson = readFromCache(cache, MEMBER_CACHE_KEY);
  if (cachedJson) return jsonOutput(cachedJson);

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MEMBER_SHEET_NAME);
  const data = sheet.getDataRange().getValues();
  const json = JSON.stringify(buildMemberList(data, Session.getScriptTimeZone()));

  // 分割してキャッシュに保存（失敗してもエラーにはしない）
  writeToCache(cache, MEMBER_CACHE_KEY, json);

  return jsonOutput(json);
}

// シートの値（1行目が見出し）→ Webページに渡すメンバーの配列
function buildMemberList(data, timeZone) {
  const headers = data[0].map(h => String(h).trim());   // 1行目をヘッダーとして使用
  const rows = data.slice(1);                           // 2行目以降がデータ

  let statusCol = -1;
  for (const h of STATUS_HEADERS) {
    statusCol = headers.indexOf(h);
    if (statusCol >= 0) break;
  }
  if (statusCol < 0) {
    // 休会・退会の人を見分けられないまま全員を渡してしまわないよう、止める（ページには「読み込みに失敗」と出る）
    throw new Error(`「${MEMBER_SHEET_NAME}」の1行目に「${STATUS_HEADERS[0]}」の列がありません`);
  }

  const columns = PUBLIC_COLUMNS
    .map(name => ({ name: name, index: headers.indexOf(name) }))
    .filter(c => c.index >= 0);

  return rows
    .filter(row => !isInactive(row[statusCol]))   // 休会・退会の人は渡さない
    .map(row => {
      const obj = {};
      columns.forEach(c => {
        let val = row[c.index];
        // 日付型は YYYY-MM-DD の文字列に変換して返す
        if (val instanceof Date) {
          val = Utilities.formatDate(val, timeZone, "yyyy-MM-dd");
        }
        obj[c.name] = val;
      });
      return obj;
    })
    .filter(m => m["名前"]); // 名前が空の行は除外
}

function isInactive(value) {
  const c = String(value == null ? "" : value).trim().charAt(0);
  return c !== "" && INACTIVE_MARKS.indexOf(c) >= 0;
}

// ---- キャッシュ書き込み（チャンク分割） ----
function writeToCache(cache, key, value) {
  try {
    const chunkCount = Math.ceil(value.length / CACHE_CHUNK_SIZE);
    cache.put(key + "_count", String(chunkCount), CACHE_TTL_SECONDS);
    for (let i = 0; i < chunkCount; i++) {
      const chunk = value.substring(i * CACHE_CHUNK_SIZE, (i + 1) * CACHE_CHUNK_SIZE);
      cache.put(key + "_" + i, chunk, CACHE_TTL_SECONDS);
    }
  } catch (err) {
    // キャッシュ保存に失敗しても処理は継続する（次回また保存を試みる）
  }
}

// ---- キャッシュ読み込み（チャンク結合） ----
function readFromCache(cache, key) {
  const countStr = cache.get(key + "_count");
  if (!countStr) return null;

  const chunkCount = Number(countStr);
  let result = "";
  for (let i = 0; i < chunkCount; i++) {
    const chunk = cache.get(key + "_" + i);
    if (chunk == null) return null; // 一部でも欠けていればキャッシュ無効
    result += chunk;
  }
  return result;
}
