# itinerary

旅程しおりのアーカイブ。Cloudflare Workers（静的アセット配信）で公開し、`public/index.html` から各旅程へリンクする構成。

## 公開URL

- トップ（一覧）: `https://itinerary.kotcore.dev/`
- クリスマス旅行: `https://itinerary.kotcore.dev/trips/2026-12-christmas-europe/`
- イタリア旅行: `https://itinerary.kotcore.dev/trips/2026-04-italy/`

## 新しい旅程を追加する手順

1. `public/trips/` の下に新しいフォルダを作る（例: `trips/2027-04-italy/`）
2. その中に `index.html` としてしおりのHTMLファイルを置く
3. `public/index.html` を開き、`<!-- 新しい旅程を追加する場合は... -->` のコメント直後に
   `<a class="trip">` ブロックをコピーして追加（日付・タイトル・ルート・ステータスを書き換える）
4. `npm run deploy` でCloudflareに反映（Node 22.19以上が必要）

## Claude / Claude Code での更新

このリポジトリをClaude Codeで開けば、しおりの中身（`trips/*/index.html` 内の `DAYS` 配列など）や
トップページの一覧を会話しながら編集 → push まで一気に進められます。

## デプロイ

```sh
npm install
npx wrangler login   # 初回のみ
npm run deploy
```

`wrangler.jsonc` で `itinerary.kotcore.dev` をカスタムドメインとして設定済み（kotcore.dev が同じCloudflareアカウントにあるのでDNSは自動作成）。
ローカル確認は `npm run dev`。
