<div align="center">

<img src="icon-512.png" width="96" alt="OutfitCreator icon">

# OutfitCreator

**Open the app, see what to wear, done.**<br>
Builds your daily outfit from your own clothes, based on the real weather, what's clean, and what you wore the days before.

[![Open the app](https://img.shields.io/badge/Open_the_app-ff5a1f?style=for-the-badge&logoColor=white)](https://ericbrwn.github.io/OutfitCreator/)

![PWA](https://img.shields.io/badge/PWA-installable-2a1f18)
![Offline](https://img.shields.io/badge/works-offline-4f5e33)
![Weather](https://img.shields.io/badge/weather-Open--Meteo-4f5e33)
![No backend](https://img.shields.io/badge/backend-none-2a1f18)

<img src="docs/today.jpg" width="260" alt="Today's outfit screen with the day's weather">&nbsp;&nbsp;&nbsp;<img src="docs/closet.jpg" width="260" alt="Closet screen with every piece">

</div>

---

## Your morning in 3 steps

1. **Open the app.** It already has your day's weather (6 am to 10 pm) and knows what's clean.
2. **See your outfit:** jacket, layer, tee, pants, shoes, socks and accessories, with the reason behind each pairing.
3. **Tap "I'm wearing it".** Whatever needs washing goes to the laundry automatically and your history updates.

Not feeling it? Tap **Shuffle**. Want a specific piece? Tap **Swap** and the app builds the rest around it. A shirt didn't come out clean? Tap **Not today** and get an alternative.

## What it takes into account

| | Rule |
|---|---|
| 🌡️ **Weather** | Uses the hourly feels-like temperature. If the morning is cold and the afternoon is hot, it picks layers you can take off, with a tee that looks good on its own. |
| 🌧️ **Rain and puddles** | If it's raining today, **or it rained yesterday and there are puddles**, it avoids the white sneakers and light pants and prefers the boots. |
| 🧺 **Laundry** | Tees and shirts: one wear, then into the laundry. Pants, hoodies and sweaters count their wears and tell you when they're due for a wash. |
| 🔁 **Rotation** | Never the same pants two days in a row. An exact combination doesn't repeat within 7 days. |
| 🎨 **Color** | One bold color, at most one plaid, and contrast between top and bottom. |
| ✨ **Dress up** | The nicest pieces only come out when you ask for them, or on dates and events, so they stay special. |
| 🧦 **Special socks** | The app decides on its own when they're worth it: dates, events, sharp hangout outfits. |
| 🎒 **Tec days** | Accounts for your backpack and bottle; the scarf only shows up when it's cold and it matches. |
| ❤️ **Favorites** | Outfits you mark "Loved it" come back more often. |

<details>
<summary><b>How does it decide?</b></summary>

<br>

```mermaid
flowchart LR
  A[Your clothes<br>engine.js] --> B{Available?<br>laundry · repair · not today}
  W[Today's weather<br>Open-Meteo] --> C
  H[History<br>last 7 days] --> B
  B --> C[Build every<br>possible combination]
  C --> D[Score each one:<br>color, contrast, weather,<br>formality, rotation, favorites]
  D --> E[Pick among the best<br>with a little randomness]
  E --> F[Socks, scarf<br>and accessories]
```

The engine checks tens of thousands of combinations in under half a second. The choice is stable: close and reopen the app and you'll see the same outfit until you shuffle or something changes.

</details>

---

## 📱 Install on your phone

It's a **PWA (Progressive Web App)**: a web page that installs like an app, no App Store needed.

| iPhone (Safari) | Android (Chrome) |
|---|---|
| Open the link → **Share** button → **Add to Home Screen** | Open the link → **⋮** menu → **Install app** |

It opens full screen with its own icon and works without signal. Only the weather needs internet.

## 🔄 Sync phone and computer

Your data (laundry, history, favorites) is **not in this repo**: it lives on your device. To keep it the same everywhere:

1. On GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Under *Permissions → Account permissions*, set **Gists: Read and write**. Nothing else.
3. In the app: **Rules** tab → **Sync with GitHub**, paste the token and tap *Connect*. Do this on each device.

The app saves everything to a private Gist called "OutfitCreator data". The token stays on your device only.

## 👕 Add or change clothes

1. In `engine.js`, copy a similar piece inside `ITEMS` and edit it:

   ```js
   I('t12', 'Gray tee', 'Tee', { r: ['base'], fam: 'gray', L: 55, tex: 'cotton', g: 'top' }),
   ```

   | Field | What it is |
   |---|---|
   | `id` | Unique and short: `t12`, `k7`… Also the photo's file name. |
   | `r` | Role: `base` (next to the skin), `layer` (mid layer), `outer` (jacket), `bottom`, `shoes`, `socks` |
   | `lt` | Layer type: `open` (worn open), `hood`, `zip`, `crew`, `mock` |
   | `fam` / `L` | Color (see `COLOR`) and lightness: 0 black, 100 white |
   | `pat` | `solid`, `plaid` (with `pal`: the plaid's colors), `logo`, `graphic`, `cable` |
   | `f` / `w` | Formality 1–5 and warmth 0–3 |
   | `g` | Laundry group (see `GROUPS`) |
   | `tier` | `normal`, `nice`, `vanttec`, `tactical` or `manual` |
   | `like` / `fit` | How much you like it and how well it fits, 1–10 |

2. Add the photo as `i/<id>.jpg` (portrait, about 420 px wide). If it's landscape, add the `id` to `WIDE` in `app.js`.
3. Bump `VERSION` in `sw.js` (`outfitcreator-v4` → `outfitcreator-v5`) so phones download the update.
4. Commit and push. GitHub Pages updates in a couple of minutes.

## 🗂️ Structure

```
├── index.html      UI and styles
├── engine.js       Engine: wardrobe, rules, color and weather (no DOM, testable with Node)
├── app.js          State, laundry, history, weather and sync
├── sw.js           Service worker: offline mode
├── manifest.json   Name, icon and colors of the installed app
├── i/              One photo per piece
└── docs/           Screenshots for this README
```

**Test the engine without a browser:**

```bash
node -e "const C=require('./engine.js'); const r=C.generate({date:'2026-12-15',mode:'school',weather:'cool',items:{},log:[],pins:{},rej:[],th:{}}); console.log(r.list.slice(0,3).map(o=>o.sig))"
```

---

<div align="center"><sub>Built with plain HTML, CSS and JavaScript · Weather by <a href="https://open-meteo.com">Open-Meteo</a></sub></div>
