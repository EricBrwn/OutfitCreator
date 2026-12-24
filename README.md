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
![Languages](https://img.shields.io/badge/languages-EN_·_ES_·_FR_·_DE-ff5a1f)

<img src="docs/today.jpg" width="260" alt="Today's outfit screen with the day's weather">&nbsp;&nbsp;&nbsp;<img src="docs/closet.jpg" width="260" alt="Closet screen with every piece">

</div>

---

## Your morning in 3 steps

1. **Open the app.** It already has the weather for the hours you'll be out and knows what's clean. Going out at night instead? Change the hours and whether you'll be indoors or outdoors.
2. **See your outfit:** jacket, layer, tee, pants, shoes, socks and accessories, with the reason behind each pairing.
3. **Tap "I'm wearing it".** Whatever needs washing goes to the laundry automatically and your history updates.

Not feeling it? Tap **Shuffle**. Want a specific piece? Tap **Swap** and the app builds the rest around it. A shirt didn't come out clean? Tap **Not today** and get an alternative.

## What it takes into account

| | Rule |
|---|---|
| 🌡️ **Weather** | Uses the hourly feels-like temperature, only for the hours you'll be out. If it starts cold and gets hot, it picks layers you can take off, with a tee that looks good on its own. |
| 🕕 **Your hours** | Each plan has its usual hours (Tec 6 am–10 pm, Hangout 5–11 pm, Date 7–11 pm…), and you can change them for the day. |
| 🏠 **Indoors, outdoors or both** | **Indoors:** what you keep on is sized for a warm room, plus a jacket for the trip there and back (and no thermal). **Both** (like campus): layers you take off and put back on. **Outdoors:** counted 2° colder, since there's no break from the cold. |
| 🌧️ **Rain and puddles** | If it's raining today, **or it rained yesterday and there are puddles**, it avoids the white sneakers and light pants and prefers the boots. |
| 🧺 **Laundry** | It depends on how you wore it. Tees and buttoned shirts: one wear, then into the laundry. The same shirt open over a tee counts wears like an overshirt (3 by default). Pants, hoodies and sweaters count their wears and tell you when they're due for a wash. Own several identical pieces? They go to the basket one by one. |
| 🧥 **Thermal base layer** | It can't come off during the day, so it only shows up when the whole day stays cold, or as a layered look (long sleeves under a short-sleeve tee) on a day that stays cool. |
| 🧥 **Didn't wear it** | The app may suggest a jacket just in case. If you didn't end up putting it on (a short car ride, say), tap **Didn't wear it** after logging and that day won't count toward its wash. Works for the jacket, the layer and the scarf, for today's and yesterday's outfits. |
| 📅 **Calendar** | Save a piece for a day and the app builds the best outfit around it. Until then it won't suggest that piece, and it keeps the rest of the combo from ending up dirty. |
| 🧳 **Trips** | Beach, snow, city, road trip, nature or dressy: it builds the outfits, reuses pieces to save space and gives you a packing list. |
| 🔁 **Rotation** | Never the same pants two days in a row. An exact combination doesn't repeat within 7 days. |
| 🎨 **Color** | One bold color, at most one plaid, and contrast between top and bottom. |
| ✨ **Dress up** | The nicest pieces only come out when you ask for them, or on dates and events, so they stay special. |
| 🧦 **Special socks** | The app decides on its own when they're worth it: dates, events, sharp hangout outfits. |
| 🎒 **Tec days** | Accounts for your backpack and bottle; the scarf only shows up when it's cold and it matches. |
| ❤️ **Favorites** | Outfits you mark "Loved it" come back more often. |
| 📸 **Your closet, editable** | Add, edit or remove pieces from the app with a photo from your phone. |
| 🌍 **4 languages** | English, Spanish, French and German, switchable anytime from the top of the screen. Great for practicing vocabulary. |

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

## 🤝 Share it with anyone

Anyone can open the link and use it right away with **their own clothes**:

1. The first time, a welcome screen asks for their language and how to start:
   - **Start my own closet:** an empty closet they fill from the Add tab with photos from their phone.
   - **Try the example closet:** explore the app with a ready-made closet of 69 pieces.
2. Everything they add stays on their device (or their own Gist), never in this repo. Their data and yours never mix.

The app only needs a tee or shirt, pants and shoes to start building outfits. Plans that need special pieces (VantTec, Tactical) only show up when the closet has pieces marked for them.

The example closet can be hidden or shown anytime in **Rules → Your closet**.

## 📱 Install on your phone

It's a **PWA (Progressive Web App)**: a web page that installs like an app, no App Store needed.

| iPhone (Safari) | Android (Chrome) |
|---|---|
| Open the link → **Share** button → **Add to Home Screen** | Open the link → **⋮** menu → **Install app** |

It opens full screen with its own icon and works without signal. Only the weather needs internet.

## 🔄 Sync phone and computer

Your data (laundry, history, favorites and the clothes you add) is **not in this repo**: it lives on your device. To keep it the same everywhere:

1. On GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Under *Permissions → Account permissions*, set **Gists: Read and write**. Nothing else.
3. In the app: **Rules** tab → **Sync with GitHub**, paste the token and tap *Connect*. Do this on each device.

The app saves everything to a private Gist called "OutfitCreator data": your data in `outfits.json` and the photos you add in `photos.json`. The token stays on your device only.

## 📅 Plan ahead

In the **Calendar** tab, tap a day and choose a piece. The app builds the outfit around it and locks it. During the days before:

- The piece you chose isn't suggested.
- The other pieces are kept aside only when needed: a tee that would end up in the laundry, pants with one wear left, or the same pants the day before.
- If something in the plan is in the laundry, the app reminds you to wash it in time.

## 🧳 Plan a trip

In the **Trips** tab, choose the kind of trip, days, outfits, weather and luggage. You can type the destination to use its real forecast (or the same dates last year if it's far away).

- **Day 1 is what you travel in**, so the jacket and the bulkiest shoes go on you and take no space.
- The rest reuses layers and pants without repeating a combination, and a second pair of shoes only goes in if it's worth the room.
- You can force a piece to come, leave one out, or shuffle a single outfit.
- The packing list has checkboxes, basics for that kind of trip and your own items.
- **Put them in my calendar** keeps those clothes ready for the trip.

## 👕 Add or change clothes

Everything happens in the app, right from your phone. No code needed.

**Add a piece:** open the **Add** tab (or tap **Add a piece** in Closet).

1. **Take or choose a photo.** Lay the piece flat on a plain surface. The app shrinks the photo and reads its color from the center.
2. **Check the color.** The app shows the 3 colors closest to your photo; tap the right one.
3. **Answer a few questions:** name, category, pattern, how dressy, how warm, how much you like it, how well it fits, and when to wear it.
4. Tap **Add to closet**. It starts showing up in outfits right away.

**Edit or remove a piece:** in **Closet**, tap the piece → **Edit**. You can change its photo or any answer, or tap **Remove from closet**. Removed original pieces can be restored from the bottom of the Add tab.

Each category fills in the technical details for you (which slot it goes in, how many wears before washing, layer type), so you only answer simple questions.

<details>
<summary><b>Advanced: change the original wardrobe in code</b></summary>

<br>

The original 67 pieces live in `ITEMS` inside `engine.js`, with their photos in `i/<id>.jpg`. Pieces added from the app are saved with your data (and synced through your Gist), not in the code.

| Field | What it is |
|---|---|
| `r` | Role: `base` (next to the skin), `layer`, `outer` (jacket), `bottom`, `shoes`, `socks` |
| `lt` | Layer type: `open`, `hood`, `zip`, `crew`, `mock` |
| `fam` / `L` | Color family (see `COLOR`) and lightness: 0 black, 100 white |
| `pat` | `solid`, `plaid` (with `pal`), `logo`, `graphic`, `cable` |
| `f` / `w` | Formality 1–5 and warmth 0–3 |
| `g` | Laundry group (see `GROUPS`) |
| `tier` | `normal`, `nice`, `vanttec`, `tactical` or `manual` |

After changing code, bump `VERSION` in `sw.js` so phones download the update.

</details>

## 🌍 Languages

Tap the language button at the top right (**EN · ES · FR · DE**). Everything switches at once: buttons, outfit explanations, colors, categories and the names of the example pieces. Names you type yourself stay as you wrote them.

All texts live in `i18n.js`: each English sentence with its Spanish, French and German version. To add a language, add one more column to every line and register it in `LANGS` in `app.js`.

## 🗂️ Structure

```
├── index.html      UI and styles
├── engine.js       Engine: wardrobe, rules, color and weather (no DOM, testable with Node)
├── trips.js        Trip planner: outfits and suitcase (no DOM, testable with Node)
├── app.js          State, laundry, history, weather, sync, welcome screen and the clothes editor
├── i18n.js         Translations (Spanish, French, German)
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
