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

## 旅先で開く・天気・地図・保存（仕組み）

- **次の予定**: `src/lib/events.ts` が旅程から「時刻の決まった予定」を作り、`nextState()` が現在時刻（UTCミリ秒）から直前・次を返します。トップと詳細は同じ関数・同じデータ（`/trips/<slug>/events.json`）を使います。
  - 確認用: `?today=2026-12-21&time=14:30`（その日の旅程がある場所の現地時刻として読む）。`?view=all` で全旅程表示。
  - 未定・時刻なし・自由記述は予定に入らず、一覧にそのまま残ります。
- **場所とタイムゾーン**: `src/data/places.ts` に地点（緯度経度・IANA TZ・国）。日の既定は `Day.city` → `City.placeId`。移動日の途中は `Item.placeId` / `Stop.placeId` で上書き（出発の朝は出発地など）。国際線の停車点は地点ごとのTZで解釈します。
- **天気**（Open-Meteo, 個人・非商用）: `src/lib/weather.ts`。今日〜16日間だけ、画面に近づいた日の都市だけを取得し、端末に3時間キャッシュ。圏外・429・タイムアウトは保存値（取得日時つき）か「取得できません」。出典は画面内に表示。商用化する場合は契約を再確認してください。
- **世界地図**: Natural Earth（パブリックドメイン）を `scripts/make-world.mjs` で軽量化した `src/data/world.json`。作り直し: `npm run world -- <ne_50m_admin_0_countries.geojson> 0.6`。ルート地点には `placeId` / `countryCode` / `cityId` を付けます。
- **旅の記録**: `src/lib/geo.ts`。終了した旅だけを集計（日数は `recordStart ?? start` から `end` の両日含む、距離は旅ごとに隣接地点の球面距離）。
- **オフライン保存**: Service Worker が唯一のオフライン機構。「この旅を端末に保存」は `trip-<slug>-<時刻>` のキャッシュに、ページ・CSS・JS・フォント・画像・`events.json`・トップを保存し、成功後に旧セットを消します。外部の地図・予約サイト・天気の取得は保存対象外です。
- **コット**: `public/kot/*.png`（1セル256px・横1列）を `Kot.astro` がCSSでコマ送りします。

### 1日に複数の行動プランがある日

`*.days.json` の日に `plans`（既定のプラン・選択肢・比較表）を書き、項目に `plan: "a"` のように付けると、その日だけ切り替えスイッチが出ます（付けない項目は全プラン共通）。`choose: true` の項目の下にもスイッチが出ます。選んだプランは端末の localStorage（`itinerary:plan:<slug>`）に残り、次の予定・カウントダウン・進行中の判定は、選ばれたプランの予定だけで行います（`src/lib/events.ts` の `activeEvents`）。URL に `?plan=b` を付けると、保存せずに一時的に切り替えて確認できます。

## テスト

`npm test`（vitest）: 時刻変換（夏時間）、次予定、旅の記録、天気の取得・キャッシュ・WMOコード。
