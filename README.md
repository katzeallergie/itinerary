# itinerary

旅のしおり。Astro で作り、Cloudflare Workers（静的アセット配信）で公開しています。

- 公開URL: <https://itinerary.kotcore.dev/>
- 各旅程: `/trips/<slug>/`（例: `/trips/2026-12-christmas-europe/`）
- スマホ（iPhone）で見る前提です。ホーム画面に追加するとアプリのように開け、一度開いたページは圏外でも見られます。

## 旅程を直す

旅程の中身はデータとして `src/data/trips/*.days.json` にあります。文章はここを直します。

```jsonc
{ "date": "2026-12-20", "dow": "日", "label": "DAY 2 · Wien", "city": "wien",
  "items": [
    { "kind": "sight", "time": "09:00", "title": "…", "note": "…" }
  ] }
```

- `kind`: `sight`（観光）/ `meal`（食事）/ `stay`（宿）/ `move`（移動）/ `ticket`（チケット）/ `free`（自由時間）
- `move` は `mode`（`rail` / `bus` / `flight` / `other`）を付けると乗り物のアイコンになります。乗り換えがある移動は `stops` に地点を並べます。
- `badge`: `{ "label": "予約済", "tone": "ok" }`（`ok` / `warn` / `tbd`）
- `maps`: `[{ "label": "…", "url": "https://maps.google.com/?q=…" }]`
- `city` が変わるところで、都市の見出しが自動で入ります。

旅の名前・期間・配色・地図の訪問地は `src/data/trips.ts` にあります。

## 新しい旅程を追加する

1. `src/data/trips/<slug>.days.json` を作る（上の形式）
2. `src/data/trips.ts` に旅のメタ情報を足す（`cities`、`route`、`theme` など）
3. `npm run deploy`

## 開発・公開

Node 22.19 以上が必要です（`mise.toml` で 24 を指定）。

```sh
npm install
npm run dev        # http://localhost:4321
npm run deploy     # ビルドして Cloudflare に反映
```

初回は `npx wrangler login` が必要です。`kotcore.dev` が同じ Cloudflare アカウントにあるので、DNS と証明書は自動で作られます。

### 今日・いまの表示を確認する

旅行日でなくても、URL に `?today=2026-12-21&time=14:30` を付けると、その日時に見たときの表示（今日の強調、「いま」の位置）を確認できます。

## アイコンを差し替える

1. `assets/icon.png`（1024×1024、透過なし・角丸なしの正方形）を置く
2. `npm run icons`

ホーム画面アイコン、タブのアイコン、共有カードの既定画像が `public/` に作り直されます。何も置かなければ仮の `assets/icon.svg` を使います。
背景色を変えたいときは `ICON_BG=#112233 npm run icons` のように指定できます。

## 共有したときの見え方

各ページに OGP を設定済みです。旅ごとの共有カード画像は `src/pages/og/[slug].png.ts` が、旅の名前・日付・ルートから自動で作ります。
個人の旅程なので、検索エンジンには載らないようにしています（`noindex`、`robots.txt`）。URL を知っている人は誰でも見られます。
