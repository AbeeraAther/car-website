# Apex Noir — Premium Performance Car Rentals

A one-page business website for a (fictional) premium car rental company. Its flagship car is the **BMW M4 Obsidian Edition**.

The whole page is one **cinematic scroll film**. Nine AI-generated video clips are joined into one continuous camera move. Scrolling plays it forwards and backwards, like the 3D product pages on premium car and phone sites. Content panels fade in over the video at the right moments. The film is followed by normal sections: reviews, FAQ and footer.

---

## Quick start

The site is plain HTML, CSS and JavaScript, with no build step.

```powershell
python -m http.server 5173
```

Then open **http://localhost:5173** in Chrome.

> Use a local server rather than double-clicking `index.html`. The frames load faster and more reliably that way.

---

## Folder structure

```
carebsite/
├── index.html            Page markup: header, film panels, reviews, FAQ, footer
├── css/style.css         All styling (dark luxury theme, glass cards, responsive)
├── js/main.js            Scroll engine: frame loading, canvas drawing, panel timing,
│                         counters, hotspots, navigation, booking form → WhatsApp
├── assets/frames/01…09/  WebP frames extracted from each clip (1280×720, ~36 MB total)
├── keyframes/            Start/end still images used to generate the videos
├── extras/               Extra stills (original photo, rear wing, empty showroom…)
├── videos/01…09.mp4      Source clips (not needed by the live site)
└── .claude/launch.json   Local preview server config
```

---

## The film: clips and sections

The scroll position is converted to a **timeline `t`**, measured in clips. For example, `t = 3.5` means halfway through the 4th clip. Clip 07 plays twice: forwards (the car comes apart), then backwards (it reassembles).

| t | Clip | Camera move | Section shown |
|---|---|---|---|
| 0–1 | `01_lights_on` | Dark showroom → lights on → hero | **Hero**: APEX NOIR title, tagline, Book / Packages buttons |
| 1–2 | `02_hero_to_front` | Hero → straight-on front | **01 Why Us**: insured, 24/7 support, free delivery |
| 2–3 | `03_front_to_headlight` | Front → headlight close-up | **02 Occasions**: weddings, shoots, corporate, weekend |
| 3–4 | `04_headlight_to_wheel` | Headlight → front wheel | **03 Performance**: animated counters (hp, 0–100, top speed, Nm) |
| 4–5 | `05_wheel_to_wing` | Along the side → carbon wing | **04 Track Day Experience** |
| 5–6 | `06_wing_to_profile` | Wing → full side profile | **05 Specs & What's Included** |
| 6–7 | `07_exploded` | Profile → exploded view | **06 Maintenance** + 5 hotspots on the parts |
| 7–8 | `07_exploded` (reversed) | Exploded → reassembled | "…and put it back together, better." |
| 8–9 | `08_profile_to_hero` | Profile → hero | **07 Pricing**: Hourly, Full Day, Weekend, Track Day |
| 9–10.6 | `09_drive_out` | Car drives out → empty showroom | **08 Booking form** |

After the film come **09 Reviews**, **10 FAQ** and the **footer**.

---

## How it works

- **Frames, not video:** Each clip is pre-extracted to WebP images and drawn on a `<canvas>`. This makes scrubbing smooth in both directions, which an HTML `<video>` element can't do reliably.
- **Loading:** The page opens once clip 01 is loaded, and the remaining frames stream in the background. If a frame isn't loaded yet, the nearest loaded frame is shown.
- **Smoothing:** [Lenis](https://github.com/darkroomengineering/lenis) (loaded from a CDN) smooths the scrolling, and the frame index eases toward its target each animation frame.
- **Panel timing in HTML:** Any element with `data-in="a,b"` fades in between `t=a` and `t=b`. With `data-out="c,d"` it fades out between `t=c` and `t=d`.
- **Counters:** `data-count="560" data-count-in="3.4,3.75"` makes the number count up as you scroll, and down again when you scroll back.
- **Hotspots:** `data-u` / `data-v` give a point in the video as a fraction of its width and height. JavaScript keeps the dot on that spot at any screen size. Points cropped off narrow screens are hidden.
- **Hero title:** Uses `mix-blend-mode: difference`, so it is white in the dark showroom and turns black once the lights come on.
- **Booking form:** There's no backend. **Send Booking Request** opens WhatsApp with all the form details already typed in.
- **Accessibility:** If the visitor's system asks for reduced motion, smoothing is switched off.

---

## Editing content

| What | Where |
|---|---|
| WhatsApp number | `WHATSAPP_NUMBER` at the top of `js/main.js` **and** the floating `.whatsapp` link in `index.html` |
| Texts, prices, specs, FAQ | `index.html` |
| Accent color (caliper orange `#ff6a13`) | `--accent` in `css/style.css` |
| Fonts (Unbounded + Inter) | Google Fonts link in `index.html`, plus `--display` / `--body` in CSS |
| When a panel appears | Its `data-in` / `data-out` values in `index.html` |
| Scroll length per clip | `SCROLL_PER_CLIP` in `js/main.js` (default 1.6 screen heights) |
| Nav / button targets | `data-goto="t"` on links, which scrolls to that point in the film |

### ⚠️ Placeholders to replace before going live

- [ ] WhatsApp number (`000000000000`)
- [ ] Prices and currency, km limits, deposit and cancellation details (sample values)
- [ ] Performance figures (560 hp, 3.6 s, etc.), which are invented for the site
- [ ] **Reviews**: the three reviews are samples for the design. Replace them with real customer reviews or remove them.
- [ ] Footer address, phone, email, opening hours

---

## Regenerating frames

If you upscale the clips (for example to 1080p), put them back in `videos/` with the same names and re-extract the frames. This requires [FFmpeg](https://ffmpeg.org/). Run in Git Bash from the project folder:

```bash
for c in videos/*.mp4; do
  n=$(basename "$c" | cut -c1-2); out="assets/frames/$n"
  rm -rf "$out"; mkdir -p "$out"
  ffmpeg -v error -y -i "$c" \
    -vf "select='gte(n,1)',scale=1280:720:flags=lanczos,unsharp=5:5:0.6" \
    -fps_mode vfr -c:v libwebp -quality 78 -compression_level 5 "$out/%04d.webp"
done
```

The first frame of every clip is dropped, for two reasons. It duplicates the previous clip's last frame, and clip 01's first frame was a bad frame. If the frame count changes from 119, update the `count` values in `CLIPS` in `js/main.js`.

---

## How the videos were made

1. **Keyframes:** An image generator was given the original car photo as a reference and asked for each camera angle: dark showroom, front, headlight, wheel, rear wing, side profile, exploded view and empty showroom. The car's design was locked in every prompt.
2. **Clips:** Each video was generated in **Start + End frame** mode. Every clip ends on the same image the next clip starts on, which is why the joins are invisible.
3. **Settings:** Every clip used the same tool and model, 16:9, 5 seconds, no audio, and the same "style lock" text and negative prompt.

The source clips are 640×360, which is why the site adds a light grain and vignette over the video. Upscaling the clips is the biggest visual upgrade available.

---

## Deploying

Upload everything **except `videos/`** (the live site doesn't use it) to any static host, such as Netlify, Vercel, GitHub Pages or cPanel.

---

## Legal note

BMW and M4 are trademarks of BMW AG. Apex Noir is presented as an independent rental company and doesn't use BMW branding as its own. A notice saying so is in the footer.
