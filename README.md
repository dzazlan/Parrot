# 🦜 My Parrot Pal

A virtual pet sun conure for kids. It has a realistic, feathered look, and a setting switches it to a cartoon style. It runs in the browser on iPad, iPhone, Android and computers, and is hosted free on GitHub Pages.

## What your parrot can do
- **Care:** feed it (mango is its favourite), give it a bubble bath, put it to bed, tickle it and give it head scratches. It has four needs: Food, Fun, Energy and Clean. They slowly go down over time, but it never gets too sad.
- **Always listening:** tap 👂 and just talk. The parrot tilts its head to listen, then copies your actual voice back in a squeaky, croaky parrot voice. It works in any language. It also remembers clips and repeats them later by itself. Recordings stay on the device. You can also type and it copies the words.
- **A real parrot's day:** it walks along the perch, flies down to the sand, pushes its ball around, splashes in the bird bath, eats from its bowl, drinks, preens, stretches its wings, scratches, fluffs up, yawns, bobs its head, whistles and hangs upside down from the perch.
- **Teaching:** say the same thing 3 times and the parrot remembers it, then says it by itself now and then. Tap 🎵 *Play music* to make it dance.
- **4 mini-games:** Fruit Catch, Feather Memory (copy the colour pattern), Brainy Quiz (sums, times tables, spelling, counting) and Find the Seed (a shell game).
- **Daily missions:** 4 new missions every day, with coins, XP, levels and a day streak.
- **Shop:** 7 colour styles (Sun Conure, Mango, Kiwi, Sky, Berry, Rainbow, Snowy), a free *Mix your own colours* painter, 6 hats and 4 places (Sunny Island, Sunset, Jungle, Space).
- **AR:**
  - *Magic Camera* shows the parrot on your live camera. Drag to move, pinch to resize, then take a photo together.
  - *Put in my room* places a real-size parrot on your floor or table using AR Quick Look (iPhone/iPad, with your custom colours and hat) or Google Scene Viewer (Android).

Progress is saved in the browser on each device (localStorage). Nothing is sent anywhere.

## Put it on GitHub Pages
1. Create a new **public** repository on GitHub, for example `parrot-pal`.
2. Upload every file in this folder (drag and drop them on the repo page, or use `git push`).
3. Go to **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, pick `main` and `/ (root)`, then **Save**.
4. After a minute your game is live at `https://<your-username>.github.io/parrot-pal/`.
5. On the iPad, open that link in Safari, tap **Share → Add to Home Screen**, and it opens like an app.

The camera and AR need HTTPS, which GitHub Pages provides automatically.

## Changing the code
The source is in `src/`. The game loads the bundled `game.js`, so rebuild after editing:

```
npm install
npm run build
```

| File | What it does |
|---|---|
| `src/cartoon.js` | The parrot rig: cartoon look, animations, daily activities |
| `src/realbird.js` | The realistic feathered sun conure (layered feathers, eye-rings, hooked beak) |
| `src/main.js` | Game logic, buttons, feeding, talking, bath, sleep, shop, AR |
| `src/brain.js` | What the parrot says (jokes, facts, songs, replies) |
| `src/games.js` | The four mini-games |
| `src/world.js` | Island scene, places and hats |
| `src/state.js` | Saving, needs, levels, daily missions |
| `src/audio.js` / `src/speech.js` | Sound effects, the parrot voice effect, typed-text voice |
| `src/ears.js` | Always-listening microphone (detects talking and records it) |
| `parrot-ar.glb` / `parrot.usdz` | Real-size AR models (Android / iPhone fallback) |

Built with [three.js](https://threejs.org/).
