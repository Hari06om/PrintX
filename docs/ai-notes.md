# How AI was used

This code was written with Claude Code from `docs/blueprint.pdf`. These are real examples from that
work. Add your own as you continue, and name the commit in "Changed".

| Asked for | Received | Checked | Changed |
| --- | --- | --- | --- |
| The QR scanner from section 8 | The blueprint's `QrScanner` as written | Chrome with a fake camera showing a real order's code: the picture stayed black in development | React mounts twice in StrictMode, and stopping the first reader cleared the second one's video. The camera now starts one tick later. `QrScanner.test.jsx` guards it |
| A reliable scan at the counter | The library's default of 2 attempts a second | 96 generated camera frames: the library read about 95% of them, so single misses happen | Attempts now run about 7 times a second |
| `createOrder` from section 8 | It looks for the twin of a double-click only after a duplicate-key error | `race.test.js` sends one request three times for a shop's last place | A twin can also fail as "full" or "limit reached", so every failure now looks for the saved order first |
| File names up to 120 characters | `originalname.slice(0, 120)` | A 127-character name in the browser: the shop's button said "Open photo" for a PDF | `shortenFileName` keeps the extension |
| Phone layout of My orders | A flex card in a grid | A script measured sideways overflow at 360, 768 and 1280 px and found 38 px | The grid columns may now shrink, and the status moves to its own row |
