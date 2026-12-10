# Ketukan Jam Tiga Pagi (cartoon short 1080x1920, 30 fps, 118,7 detik)

## Cara render di GitHub
1. Buat repo publik baru. Upload `ketukan-jam-tiga-pagi.zip`, lalu buat file `.github/workflows/unzip.yml` (isi: `unzip.yml`).
2. Tab Actions > "Extract project zip" > Run workflow. Semua file muncul di repo.
3. Buat file `.github/workflows/render.yml` (isi: `render.yml`; ada juga di `.github` zip, tapi GitHub tidak mengizinkan bot menyalinnya).
4. Actions > "Render Ketukan Jam Tiga Pagi" > Run workflow. 20 job paralel, lalu satu job menggabungkan dan memberi audio.
5. Unduh artifact **video-final**: `Ketukan-Jam-Tiga-Pagi.mp4` + `qa_sheet.jpg`.

## Render lokal (opsional)
Butuh Node 22, Python 3 (numpy, pillow), ffmpeg, dan `npm i && npx playwright install chromium`.
`node render.mjs frames "0-3559"` lalu `python3 audio.py && python3 mix.py voice.mp3 music.wav sfx.wav && bash finish.sh "Ketukan Jam Tiga Pagi"`.
Render lokal di CPU biasa sekitar 6-8 detik per frame. Untuk cek cepat: `node render.mjs stills/x "100,2740"`.

## Isi
- `voice.mp3`: voiceover asli (tidak diubah). `script.txt`: teks tanpa tag. `work/phrases.json`: timing per frasa.
- `web/`: engine three.js (`main.js`), cerita 53 shot (`story.js`), karakter (`roman.js`, `toon.js`), `PLAN.md` di `work/`.
- `audio.py` (stem musik + SFX), `mix.py` (kunci level 50 %), `finish.sh` (satu gain linear ke sekitar -14 LUFS + limiter -1 dBFS).
