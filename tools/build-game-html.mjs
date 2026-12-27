// 把游戏源码拼成单文件 game.html（保留 localStorage 存档），供 VPM 模块 WebView 加载。
// 用法：node tools/build-game-html.mjs [输出路径]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || join(root, 'module/src/main/assets/game.html');
const css = readFileSync(join(root, 'style.css'), 'utf8');
const banner = readFileSync(join(root, 'js/banner.js'), 'utf8');
const game = readFileSync(join(root, 'js/game.js'), 'utf8');
const body = readFileSync(join(root, 'index.html'), 'utf8')
  .match(/<body>([\s\S]*)<\/body>/)[1]
  .replace(/<script src="[^"]*"><\/script>/g, '');
const html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">' +
  '<title>嘉年华</title><style>' + css + '</style></head><body>' + body +
  '<script>' + banner + game + '</script></body></html>';
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`game.html ${(html.length / 1024).toFixed(0)} KB -> ${out}`);
