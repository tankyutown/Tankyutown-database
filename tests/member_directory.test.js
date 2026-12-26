// gas/member_directory.gs の buildMemberList を、偽のシートの値で確かめる
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../gas/member_directory.gs', 'utf8');
const Utilities = { formatDate: (d) => d.toISOString().slice(0, 10) };
const fn = new Function('Utilities', src + '; return {buildMemberList, PUBLIC_COLUMNS};');
const { buildMemberList, PUBLIC_COLUMNS } = fn(Utilities);
const assert = require('assert');
for (const statusHeader of ['休会・退会', '休会？']) {
  const data = [
    [statusHeader, 'Discord ID', '名前', '探究ネーム', '入会日', 'メモ'],
    ['', '111', 'ざいせき', 'ざい', new Date(Date.UTC(2023, 3, 1)), '内緒'],
    ['×', '222', 'たいかい', 'たい', '', ''],
    ['△ 2025/3〜', '333', 'きゅうかい', 'きゅう', '', ''],
    ['〇', '444', 'むかし', 'むか', '', ''],
    ['', '555', '', 'なまえなし', '', ''],
  ];
  const out = buildMemberList(data, 'Asia/Tokyo');
  assert.deepStrictEqual(out, [{ '名前': 'ざいせき', '探究ネーム': 'ざい', '入会日': '2023-04-01' }]);
}
// 「休会・退会」列がA列以外にあっても見つける
{
  const out = buildMemberList([['名前', '休会・退会'], ['ざいせき', ''], ['たいかい', '×']], 'Asia/Tokyo');
  assert.deepStrictEqual(out, [{ '名前': 'ざいせき' }]);
}
// 「休会・退会」列が無ければ止める(全員を渡してしまわないため)
assert.throws(() => buildMemberList([['名前'], ['だれか']], 'Asia/Tokyo'), /休会・退会/);
// index.html の FIELD_MAP の見出しが、すべて GAS から渡されること
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const keys = Object.keys(eval('(' + html.match(/const FIELD_MAP = (\{[\s\S]*?\});/)[1] + ')'));
assert.deepStrictEqual(keys.filter(k => !PUBLIC_COLUMNS.includes(k)), []);
console.log('gas member_directory: OK', keys.length, 'columns');

// 合言葉：合うときだけデータを返し、違う・未設定・e なしのときはシートを読まない
{
  let sheetReads = 0, slept = 0, prop = null;
  const stubs = {
    Utilities: { formatDate: (d) => d.toISOString().slice(0, 10), sleep: () => { slept++; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => prop }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
    CacheService: { getScriptCache: () => ({ get: () => null, getAll: () => ({}), put() {}, putAll() {} }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => ({ getDataRange: () => ({ getValues: () => {
      sheetReads++; return [['休会・退会', '名前', 'Discord ID'], ['', 'ざいせき', '111']]; } }) }) }) },
    Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
  };
  const names = Object.keys(stubs);
  const g = new Function(...names, src + '; return {getMemberDirectoryJson, checkPassphrase, doGet};')(...names.map(n => stubs[n]));
  const call = (e) => JSON.parse(g.getMemberDirectoryJson(e).text);

  assert.deepStrictEqual(call(undefined), { error: 'no_request' });
  assert.deepStrictEqual(call({ parameter: { pass: 'なんでも' } }), { error: 'not_configured' });
  prop = 'みじかい';   // 8文字未満は「未設定」と同じ扱い
  assert.deepStrictEqual(call({ parameter: { pass: 'みじかい' } }), { error: 'not_configured' });
  prop = 'たんきゅうタウン2026';
  assert.deepStrictEqual(call({ parameter: { pass: 'ちがう合言葉です' } }), { error: 'wrong_passphrase' });
  assert.deepStrictEqual(call({ parameter: {} }), { error: 'wrong_passphrase' });
  assert.strictEqual(slept, 2);
  assert.strictEqual(sheetReads, 0);
  // 全角数字・前後の空白は違いとみなさない
  assert.deepStrictEqual(call({ parameter: { pass: ' たんきゅうタウン２０２６ ' } }), [{ '名前': 'ざいせき' }]);
  assert.strictEqual(sheetReads, 1);
  // doGet：page=members のときだけ渡す。ほかの page には何も返さない
  assert.deepStrictEqual(JSON.parse(g.doGet({ parameter: { page: 'members', pass: 'たんきゅうタウン2026' } }).text), [{ '名前': 'ざいせき' }]);
  assert.deepStrictEqual(JSON.parse(g.doGet({ parameter: { page: 'other', pass: 'たんきゅうタウン2026' } }).text), { error: 'unknown_page' });
  // 運営ツールのファイル（town_tools.gs）が無いときは、group も何も返さない。news（タウンニュース生成）は廃止
  assert.deepStrictEqual(JSON.parse(g.doGet({ parameter: { page: 'group', pass: 'たんきゅうタウン2026' } }).text), { error: 'unknown_page' });
  assert.deepStrictEqual(JSON.parse(g.doGet({ parameter: { page: 'news', pass: 'たんきゅうタウン2026' } }).text), { error: 'unknown_page' });
  // 1on1のお誘いツール（one_on_one.gs）が無いときも、何も返さない
  assert.deepStrictEqual(JSON.parse(g.doGet({ parameter: { page: 'oneonone', pass: 'たんきゅうタウン2026' } }).text), { error: 'unknown_page' });
  // 統計サイト（stats.gs）が無いときも、何も返さない。あるときは statsPage に回す
  assert.deepStrictEqual(JSON.parse(g.doGet({ parameter: { page: 'stats', pass: 'たんきゅうタウン2026' } }).text), { error: 'unknown_page' });
  {
    const h = new Function(...names, src + '; function statsPage() { return "stats"; } return doGet;')(...names.map(n => stubs[n]));
    assert.strictEqual(h({ parameter: { page: 'stats' } }), 'stats');
  }
  assert.deepStrictEqual(JSON.parse(g.doGet({ parameter: { page: 'members', pass: 'ちがう合言葉です' } }).text), { error: 'wrong_passphrase' });
  console.log('gas member_directory: passphrase OK');
}

// 活動地域タグ：「活動地域タグ」列を「、」で区切って読む。絵文字は省略してもよい。「なし」は付けない
{
  const code = html.slice(html.indexOf('const REGION_TAGS = '), html.indexOf('// ---- データ取得 ----'));
  const { split, gen, tags, gens } = new Function(code + '; return { split: (v) => splitSheetTags(v, REGION_TAGS), gen: (v) => splitSheetTags(v, GEN_TAGS), tags: REGION_TAGS, gens: GEN_TAGS };')();
  assert.deepStrictEqual(split('🗼東京、🌆関東'), ['🗼東京', '🌆関東']);
  assert.deepStrictEqual(split('東京, 北海道・東北'), ['🗼東京', '❄️北海道・東北']);
  assert.deepStrictEqual(split('東京、🗼東京'), ['🗼東京']);
  for (const none of ['', undefined, 'なし', '-']) assert.deepStrictEqual(split(none), []);
  assert.deepStrictEqual(split('あたらしい地域'), ['あたらしい地域']);
  for (const t of tags) assert.deepStrictEqual(split(t.replace('\uFE0F', '')), [t]);
  // 世代タグも同じ読み方（「大学生・学生」は1つのタグ）
  assert.deepStrictEqual(gen('🎓大学生・学生'), ['🎓大学生・学生']);
  assert.deepStrictEqual(gen('高校生'), ['🏫高校生']);
  for (const t of gens) assert.deepStrictEqual(gen(t), [t]);
  console.log('index.html: region / generation tags OK');
}

// 詳細のボタンと、人に見せる用の画面
{
  assert.ok(html.includes('<script src="vendor/qrcode.js"></script>'));
  const lib = fs.readFileSync(__dirname + '/../vendor/qrcode.js', 'utf8');
  const fn = (name) => html.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}\\n'))[0];
  const code = ['makeActionButton', 'renderRoomButton', 'openShowView', 'makeQrCanvas', 'roomUrl', 'escapeHtml'].map(fn).join('');
  const setup = (lib_) => {
    const el = () => ({ style: {}, children: [], classList: { add() {} }, focus() {}, setAttribute() {},
      append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); }, getContext: () => ({ fillRect() {} }) });
    const byId = {};
    const document = { getElementById: (id) => byId[id] || (byId[id] = el()), createElement: el };
    const history = { state: null, pushState() {} };
    const render = new Function('document', 'history', lib_ + ';' + code + '; return renderRoomButton;')(document, history);
    return { byId, render };
  };
  const labels = (t) => t.byId.pRoom.children.map(b => b.children[1].textContent);
  const room = 'https://discord.com/channels/111111111111111111/222222222222222222';
  const m = { room, tanq: 'たんきゅう', name: 'ほんみょう', birthday: '2010-01-02', gen: '🏫高校生', tags: ['宇宙', '<b>'] };
  const t = setup(lib);
  t.render(m);
  assert.deepStrictEqual(labels(t), ['QRコードを表示', 'メンバールームへ']);
  // 見せる用の画面に出すのは、探究ネーム・探究タグ・QRコードだけ
  t.byId.pRoom.children[0].onclick();
  assert.strictEqual(t.byId.showName.textContent, 'たんきゅう');
  assert.strictEqual(t.byId.showQr.children.length, 1);
  assert.ok(t.byId.showTags.innerHTML.includes('&lt;b&gt;'));
  const shown = t.byId.showName.textContent + t.byId.showTags.innerHTML;
  for (const secret of [m.name, m.birthday, m.gen]) assert.ok(!shown.includes(secret));
  // Discord 以外のリンクでは、どちらのボタンも出さない
  for (const bad of ['', undefined, 'javascript:alert(1)', 'https://example.com/x']) {
    const x = setup(lib);
    x.render({ ...m, room: bad });
    assert.strictEqual(x.byId.pRoom.children.length, 0);
  }
  // QRコードの部品が無くても、メンバールームのボタンは出る
  const y = setup('');
  y.render(m);
  assert.deepStrictEqual(labels(y), ['メンバールームへ']);
  console.log('index.html: buttons / QR OK');
}

// 合言葉の画面：合ったときだけ端末に覚えて、一覧を出す
(async () => {
  assert.ok(/if \(!localStorage\.getItem\("memberDirectoryPass"\)\) document\.documentElement\.classList\.add\("locked"\)/.test(html));
  const code = html.slice(html.indexOf('const PASS_MESSAGES = {'), html.indexOf('document.getElementById("passForm").onsubmit'));
  const run = async (answer, typed) => {
    const saved = {}, byId = {}, log = { unlocked: false, shown: null };
    const el = () => ({ value: '', textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {} });
    const document = { getElementById: (id) => byId[id] || (byId[id] = el()),
      documentElement: { classList: { add() {}, remove() { log.unlocked = true; } } } };
    const submit = new Function('document', 'localStorage', 'window', 'fetch', 'processMemberRows', 'APPS_SCRIPT_URL', 'PASS_STORAGE_KEY', 'MEMBER_CACHE_KEY',
      code + '; return submitPass;')(document, { setItem: (k, v) => { saved[k] = v; }, removeItem() {} }, { scrollTo() {} },
      async () => { if (answer === 'down') throw new Error('down'); return { json: async () => answer }; },
      (rows) => { log.shown = rows; }, 'https://example.com', 'pass', 'cache');
    document.getElementById('passInput').value = typed;
    await submit({ preventDefault() {} });
    return { saved, ...log, error: byId.passError.textContent, busy: byId.passSubmit && byId.passSubmit.disabled };
  };
  const rows = [{ '名前': 'ざいせき' }];
  const ok = await run(rows, ' あいことば ');
  assert.deepStrictEqual([ok.unlocked, ok.shown, ok.saved.pass, ok.error], [true, rows, 'あいことば', '']);
  for (const [answer, typed, message] of [[{ error: 'wrong_passphrase' }, 'x', /違います/], [{ error: 'not_configured' }, 'x', /準備中/], ['down', 'x', /通信/], [rows, ' ', /入れて/]]) {
    const ng = await run(answer, typed);
    assert.deepStrictEqual([ng.unlocked, ng.shown, ng.saved], [false, null, {}]);
    assert.ok(message.test(ng.error));
    assert.ok(!ng.busy);
  }
  console.log('index.html: passphrase screen OK');

  // 運営用へは、リンクで開くだけ。メンバーの合言葉を渡したり、統計のデータを読んだりしない
  assert.ok(/<a [^>]*id="staffLink" href="staff\.html">/.test(html));
  assert.ok(!html.includes('page=stats'));
  console.log('index.html: staff link OK');

  // 詳細：その人のタグを全部、世代 → 活動地域 → 探究の順に出す。タグの文字は escapeHtml を通す
  {
    const box = {};
    const code = html.slice(html.indexOf('function renderPopupTags(m) {'), html.indexOf('function openPopup(m) {'));
    const draw = new Function('document', 'escapeHtml', code + '; return renderPopupTags;')({ getElementById: () => box }, (t) => t.replace(/</g, '&lt;'));
    draw({ genTags: ['🏫高校生'], regionTags: ['🗼東京', '🌆関東'], tags: ['宇宙', '<b>写真'] });
    assert.deepStrictEqual([...box.innerHTML.matchAll(/>([^<]+)<\/span>/g)].map(x => x[1]), ['🏫高校生', '🗼東京', '🌆関東', '宇宙', '&lt;b>写真']);
    draw({ genTags: [], regionTags: [], tags: [] });
    assert.strictEqual(box.innerHTML, '');
    console.log('index.html: popup tags OK');
  }

  // 運営用の合言葉の画面には、何のページか書かない（統計の見出しは、合言葉が合うまで隠しておく）
  const stats = fs.readFileSync(__dirname + '/../staff.html', 'utf8');
  assert.ok(stats.includes('<title>運営用</title>'));
  assert.ok(stats.includes('<header id="head" hidden>') && stats.includes('<div id="app" hidden>'));
  const gate = stats.slice(stats.indexOf('<form id="gate"'), stats.indexOf('</form>'));
  assert.ok(gate.includes('<h1>運営用</h1>') && !/統計|集計/.test(gate));
  // 前の住所は、今の住所へ移すだけ
  const old = fs.readFileSync(__dirname + '/../stats.html', 'utf8');
  assert.ok(old.includes("location.replace('staff.html' + location.search)") && !/統計|集計/.test(old));
  console.log('staff.html: gate OK');

  // iPhone のホーム画面のアイコン（探究者DB だけ）：180×180 で、透明を含まない（PNG の色の種類 2 = 透明なし）
  assert.ok(html.includes('id="touchIcon" href="images/apple-touch-icon.png"') && !stats.includes('apple-touch-icon'));
  for (const name of ['apple-touch-icon', 'apple-touch-icon-dark']) {
    assert.ok(html.includes(`"images/${name}.png"`));
    const png = fs.readFileSync(`${__dirname}/../images/${name}.png`);
    assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [180, 180, 2]);
  }

  // アプリのように開く設定：iPhone・Android 共通。書いてあるアイコンが、書いてある大きさで置いてある
  assert.ok(html.includes('<link rel="manifest" href="app.webmanifest">'));
  const app = JSON.parse(fs.readFileSync(__dirname + '/../app.webmanifest', 'utf8'));
  assert.deepStrictEqual([app.name, app.display, app.start_url, app.scope], ['探究者DB', 'standalone', './', './']);
  for (const icon of app.icons) {
    const png = fs.readFileSync(__dirname + '/../' + icon.src);
    assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes);
  }
  assert.deepStrictEqual(app.icons.map(i => i.sizes + i.purpose), ['192x192any', '512x512any', '512x512maskable']);
  console.log('home screen icon OK');
})().catch((e) => { console.error(e); process.exit(1); });
