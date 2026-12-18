// アイコン一式を作る。差し替え方:
//   1. assets/icon.png（1024×1024、透過なし、角丸なし）を置く。なければ assets/icon.svg を使う
//   2. npm run icons
// iPhone のホーム画面アイコンは OS が角丸にするので、四角いまま・透過なしで渡す。
import sharp from 'sharp';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

const BG = process.env.ICON_BG ?? '#11302A'; // 余白・マスカブル用の背景色
const usePng = existsSync('assets/icon.png');
const src = usePng ? 'assets/icon.png' : 'assets/icon.svg';
mkdirSync('public', { recursive: true });

const square = (size) => sharp(src, { density: 384 }).resize(size, size).flatten({ background: BG }).png();

await square(180).toFile('public/apple-touch-icon.png');
await square(192).toFile('public/icon-192.png');
await square(512).toFile('public/icon-512.png');
await square(32).toFile('public/favicon-32.png');

// マスカブル: Android が円や角丸に切り抜いても欠けないよう、絵柄を中央80%に収める
const inner = await square(410).toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 3, background: BG } })
  .composite([{ input: inner, left: 51, top: 51 }])
  .png()
  .toFile('public/icon-maskable-512.png');

// ブラウザのタブ用 SVG ファビコン（PNG しかない場合は PNG を埋め込む）
if (usePng) {
  const b64 = (await square(96).toBuffer()).toString('base64');
  writeFileSync(
    'public/favicon.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><image width="96" height="96" href="data:image/png;base64,${b64}"/></svg>\n`,
  );
} else {
  copyFileSync(src, 'public/favicon.svg');
}

// 共有カードの既定画像（旅ごとの画像は src/pages/og/[slug].png.ts が作る）
const icon = (await square(300).toBuffer()).toString('base64');
const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="${BG}"/>
  <image x="90" y="165" width="300" height="300" href="data:image/png;base64,${icon}"/>
  <text x="450" y="340" font-family="Georgia, 'Times New Roman', serif" font-size="120" fill="#F4F6F5">Itinerary</text>
  <text x="454" y="410" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#F4F6F5" opacity="0.7">travel notes</text>
</svg>`;
await sharp(Buffer.from(ogSvg)).png().toFile('public/og.png');

console.log(`icons generated from ${src}`);
