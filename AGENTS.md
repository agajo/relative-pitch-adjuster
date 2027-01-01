# AGENTS.md — 引き継ぎ文書

このリポジトリを管理するエージェント（Claude、Codex など）が最初に読む文書。
人間向けの説明は README.md。

## この文書の運用ルール

- 作業の区切り（PR を作る・マージする・方針が変わる）ごとに、この文書も同じ PR で更新する。
- 短く保つ。終わった作業の細かい経緯、古い数字、もう使わない手順は消す。履歴は git と PR に任せる。
- 書くのは「次の担当者が知らないと困ること」だけ。コードを読めば分かることは書かない。
- 公開リポジトリなので、個人情報や秘密情報は書かない。

## 目的

相対音感を鍛える Web アプリ「Relative Pitch Adjuster」で、

1. 使う人を増やす。
2. 広告以外の収入を Stripe で得る（候補: 30 日プログラムの買い切り、または月額）。

売りは「音の名前を当てる」のではなく、基準音（ド）を聞いて表示された音符に自分で音程を「合わせる」訓練であること。ずれはセント単位で採点する。Web で同じ方式の競合は見当たらない（2026-11 調査）。

## 対象

- 弦楽器の音程練習をする人（violin / cello など）。
- 合唱・アカペラで歌う人。

音楽学生全般は対象外。画面と文言は英語で、英語圏向けの単独ブランドとして小さく試す。

## 方針

- Web のみ。スマホアプリは作らない。Flutter 版（`lib/`, `android/`, `ios/` など）は開発終了で触らない。
- 作業はすべて `docs/` の JavaScript 版（素の JS、Tailwind CDN、Tone.js、localStorage）。`docs/` は本番配信フォルダなので、配信しないファイルを置かない。
- 有料化は相手を 1 つに絞り、申込みページだけ置いて反応を測ってから作り込む。
- 利用者の操作ごとに AI を呼ぶ機能（API 課金）は、入れる前にオーナーに確認する。
- 1 回に打つ施策は 1〜2 個に絞り、計測で効果を見る。

## 運用

- 本番: https://relative-pitch-adjuster.vercel.app/ （Vercel、ルートディレクトリ `docs`）。
  - 旧 URL `https://agajo.github.io/relative-pitch-adjuster/` は `docs/index.html` 内のスクリプトで本番へ転送する。
- デプロイ: Vercel の Git 連携は無い。master にマージしたら、Vercel の `create_deployment` に gitSource（github / `agajo` / `relative-pitch-adjuster` / ref `master` / マージコミットの sha）を渡して本番デプロイする。
- 計測: Vercel Web Analytics（2026-12-05 開始）。数字は `aggregate_pageviews` で読む（日別、referrerHostname、requestPath、country）。UTM の集計は有料プランが要るので使えない。検索の数字は Google Search Console（オーナーのアカウント、URL プレフィックスで登録済み）。
- テスト: `cd docs && node --test`。
- 紹介動画: `video/`（Remotion。配信しない）。作り方は `video/README.md`。音は `make_audio.py` で生成し、画と同じ `src/timeline.json` を使う。
- ローカル確認: `cd docs && python3 -m http.server 4173`。CDN が使えない環境では Tailwind を npm で生成し差し替えて確認する。
- 承認: PR 作成・ブランチ・調査は確認なしで進めてよい。マージ、本番公開、外部への送信、削除、課金の開始はオーナー（GitHub `agajo`）の明示の承認を待つ。
- 報告は日本語で、結論から。判断を求めるときは選択肢と推奨を 1 つ添える。

## 現在の進捗（2027-01-01）

- 済: 競合調査、対象の決定（上記）、基本 SEO（英語化、meta / OG / JSON-LD、紹介文と FAQ、sitemap）、Vercel への移行、Web Analytics の有効化、UI 刷新と Daily Challenge・結果のシェア（PR #4）。
- 紹介用ショート動画を 2026-12-08 に YouTube Shorts と TikTok へ投稿（`video/`）。音にはビブラートやデチューンなど高さの揺れを一切入れない（訓練の目的と矛盾するため）。
- Google Search Console に登録済み（2026-12-09、sitemap 送信済み）。
- 数字: 12/5〜12/15 は 22 PV（ほぼ確認作業）、12/15〜1/1 は 1 PV。着地ページは 0。検索結果にまだ出ない（未インデックス）。被リンクが無いのが主因とみて、README とリポジトリの homepage から本番へリンクする（2027-01-01）。
- 対象別の着地ページ 2 枚（`/violin-intonation-trainer/`, `/choir-intonation-trainer/`）を追加（2026-12-15）。

## 今後の計画

0. 集客（2026-12-06）: オーナーの手作業を限りなく減らす方針。Reddit 紹介は保留（オーナーはアカウントを持たず手で投稿しない。エージェントのブラウザ操作では Reddit を開けない）。文案は残してあるので、自動で出せる手段ができたら再検討する。紹介用ショート動画は投稿済み（上記）。
1. Analytics で UI 刷新後の利用の変化を見る（起点 2026-12-05）。
2. Search Console 登録後、インデックスと検索流入を確認する。
3. 着地ページ 2 枚の表示数と検索流入を比べ、反応の良い方を厚くする。
4. 反応の良い相手に絞り、有料版の申込みページだけ置いて反応を測る。
5. 反応があれば Stripe で課金を作り込む。

SEO と効果測定は毎月 1 日・15 日に定期的に見直す。
