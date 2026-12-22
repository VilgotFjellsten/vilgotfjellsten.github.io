# Bitmoji Taxi

Drive a taxi through one city, pick up friends, and drop them off further across town.

Source lives in `taxi-bitmoji-src/`. The live GitHub Pages build in `taxi-bitmoji/` stays on the previous publish until a later update.

Do not upload it to My Lenses, sign up for payouts, or use anyone else's Snapchat account from this project.

## Play in a browser

```bash
cd taxi-bitmoji-src
npm install
npm run dev
```

Use a portrait window. Turn the wheel, hold the yellow gas pedal, and hold the red brake pedal to slow down. The pedals have no text labels. Desktop keys: arrows or WASD, Enter to start. Hard turns at speed make the taxi drift. Other cars drive the streets.

## Rules

- The same street route every run: West Avenue, Market Square, North Gate, Park Row, Harbor Street, The Docks. The city has more streets, alleys, and parks than the first route.
- Shift starts at 40 seconds.
- Each pickup adds 15 seconds.
- After a pickup, drive 280 units before the drop-off counts.
- After a drop-off, drive 180 units before the next friend appears.
- When the clock hits 0, the shift ends.

Outside Snapchat, riders are stand-in characters. Inside Snapchat, the game calls `@snap/web-lens-api` for friends' Bitmoji and fills any empty seats with stand-ins.

## Web Lens zip

```bash
npm run pack
unzip -l bitmoji-taxi-v1.zip
```

The zip has `index.html` at the root and relative paths. Runtime play does not use the network. Web Lenses cannot use the camera.
