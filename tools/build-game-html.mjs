// 分离文件构建（主人 2026-12-29 定）：html/css/js/图片原样拷贝进模块 assets，
// 入口 game.html 用相对路径引用资源，不再 base64 内嵌拼单 HTML。
// 用法：node tools/build-game-html.mjs [输出目录]（默认 module/src/main/assets）
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || join(root, 'module/src/main/assets');

// [源文件, 包内相对路径]；横幅在仓库里以 b64 存（连接器推不了二进制），构建时还原为图片文件。
const files = [
  ['index.html', 'game.html'],
  ['style.css', 'style.css'],
  ['js/game.js', 'js/game.js'],
];
let total = 0;
for (const [src, dst] of files) {
  const from = join(root, src);
  if (!existsSync(from)) throw new Error('missing source file: ' + src);
  const to = join(out, dst);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, readFileSync(from));
  total += statSync(to).size;
  console.log(dst, statSync(to).size, 'bytes');
}
const bannerB64 = join(root, 'assets/banner.webp.b64');
if (!existsSync(bannerB64)) throw new Error('missing source file: assets/banner.webp.b64');
const bannerOut = join(out, 'assets/banner.webp');
mkdirSync(dirname(bannerOut), { recursive: true });
writeFileSync(bannerOut, Buffer.from(readFileSync(bannerB64, 'utf8').trim(), 'base64'));
total += statSync(bannerOut).size;
console.log('assets/banner.webp', statSync(bannerOut).size, 'bytes');

// 校验：入口只用相对路径引用分离资源，且无 base64 内嵌残留。
const html = readFileSync(join(out, 'game.html'), 'utf8');
for (const ref of ['style.css', 'js/game.js', 'assets/banner.webp'])
  if (!html.includes(ref)) throw new Error('game.html missing reference: ' + ref);
if (/data:image|base64,/.test(html)) throw new Error('game.html still contains embedded base64');
console.log('separated build ok, total', total, 'bytes ->', out);
