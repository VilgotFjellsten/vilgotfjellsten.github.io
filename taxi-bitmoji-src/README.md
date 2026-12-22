# Bitmoji Taxi

First playable Snapchat Web Lens game. Drive one fixed loop, pick up friends, and drop them off further down the road.

Source lives in `taxi-bitmoji-src/`. The GitHub Pages build is committed in `taxi-bitmoji/` so a phone can open `/taxi-bitmoji/` without a local dev server.

Do not upload it to My Lenses, sign up for payouts, or use anyone else's Snapchat account from this project.

## Play in a browser

```bash
cd taxi-bitmoji-src
npm install
npm run dev
```

Open the URL Vite prints. Use a portrait window. Hold **GO** to drive and tap **LEFT** / **RIGHT** to change lane.

Production build, for a phone browser:

```bash
npm run build
npx vite preview --host
```

After a source change, copy `dist/index.html` and `dist/assets/` into `../taxi-bitmoji/` before publishing Pages.

Open the network URL on a phone, in portrait.

## Rules

- One closed city loop.
- Shift starts at 40 seconds.
- Each pickup adds 15 seconds.
- After a pickup, keep driving 280 route units before the drop-off counts.
- After a drop-off, drive 180 route units before the next friend appears.
- When the clock hits 0, the shift ends.

Outside Snapchat, riders are stand-in characters. Inside Snapchat, the game calls `@snap/web-lens-api` for friends' Bitmoji and fills any empty seats with stand-ins.

## Web Lens zip

```bash
npm run pack
unzip -l bitmoji-taxi-v1.zip
```

The zip has `index.html` at the root and relative paths. Runtime play does not use the network. Web Lenses cannot use the camera.

## Still needed before Snapchat review

- A Snapchat account with My Lenses access, owned by the builder.
- Upload of the zip, a 512×512 PNG icon, and a 720×1280 5-second preview video.
- Snapchat review. A Web Lens cannot be opened inside Snapchat until it is approved.
- On-device check that friends' Bitmoji load. Browser tests only show stand-ins.
