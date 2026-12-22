# Run Heartful locally

Use Node 22.16 or later in the Node 22 line and npm. Run `npm ci` and then `npm run dev`. This builds the app, applies the local D1 migration, and starts Wrangler at http://127.0.0.1:8787. Run `npm run build` after frontend changes and refresh the page. Local letters live in the ignored .wrangler directory.

With the server running, use a second terminal for `npm test` and `npm run test:browser`. Both write test letters into the local database. The browser test needs Google Chrome installed. It checks the writer and phone layouts, retries a simulated failed save, compares canvas pixels, and checks timed playback with a controlled clock.

## Letter format

Version 1 stores dear and from (up to 60 UTF-16 units each) and ordered strokes on a 720 by 1440 sheet. Each point holds x, y, and elapsed milliseconds from the first mark, including pen lifts. One fixed pen is used throughout. See test/sample.json. Requests are limited to 1,000,000 bytes. Timing stops advancing after one hour. Drafts live in the current page and disappear on reload.

POST /api/letters creates a new snapshot and returns its path. GET /api followed by that path returns the letter. Keep the entire URL private. Anyone who has it can read the letter. The readable slug uses the recipient name where possible and falls back to “you”. The server stores readable JSON.

## Device testing

The checked-in database identifier is a local placeholder. To prepare a live test, provision a Cloudflare D1 database, set the actual database_id in wrangler.jsonc, apply the migration remotely, build, and deploy the Worker with its assets. Use synthetic letters first. Review abuse controls and retention before opening anonymous writes to the public.

On iPad Safari, check dots, quick curves, vertical strokes, palm contact, and scrolling at the paper edges. Proofread, return to edit, then lock and open the link in iPhone Safari. Compare names and ink, watch pauses between strokes, and refresh. Local loopback links work only on the computer running Wrangler.
