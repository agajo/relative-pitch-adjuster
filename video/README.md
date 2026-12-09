# Promo video (Remotion)

15–17 s vertical (1080×1920) short for YouTube Shorts / TikTok. Not deployed; `docs/` stays the only served folder.

```sh
cd video
npm install
npm run audio    # writes public/audio.wav from src/timeline.json
npm run studio   # preview
npm run render   # out/promo.mp4
```

- Picture and sound share `src/timeline.json` (note timings and the cents curve of the tuned Mi).
- Remotion is free for individuals and companies of up to 3 people; larger teams need a Company License.
- In a sandbox without a Chrome download, pass `--browser-executable=<chrome-headless-shell path>`.
