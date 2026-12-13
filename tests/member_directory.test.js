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
