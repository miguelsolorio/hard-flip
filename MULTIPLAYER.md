# Hard Flip multiplayer

## Play on this computer

Install Node 24 and run these commands in the project folder.

```sh
npm ci
npm ci --prefix relay
npx playwright install chromium
npm run relay
```

Leave the Worker running. In a second terminal run `npm run dev`. Open the printed local URL in two foreground browsers and choose the same park. Use separate devices for hosted play or separate browser processes for automated testing. Switching tabs pauses a run.

For a test of the production bundle at the website's nested path, keep the local Worker running.

```sh
VITE_RELAY_URL=ws://127.0.0.1:8787 npm run build
npm test
npm run test:multiplayer
node tests/peer-render.mjs
TOUCH=1 node tests/peer-render.mjs
SOFTWARE=1 node tests/peer-render.mjs
npm run test:photo
npm run test:audio
npm run test:timed
npm --prefix relay test
npm --prefix relay run check
npm run preview:site
```

Open <http://127.0.0.1:4178/projects/hard-flip/>. Leave the local endpoint out of public builds. With no configured URL a production build plays solo. The offline file always strips the relay.

## Publishing updates

The production game uses the [Hard Flip workflow](https://github.com/miguelsolorio/hard-flip/actions/workflows/game.yml). Push to `main` to test the game and publish the web build to [miguelsolorio.com/projects/hard-flip/](https://miguelsolorio.com/projects/hard-flip/). For a check without uploading changes, run the workflow manually on `main` with **dry run** checked. Verify the destination is `./hard-flip/`. The portfolio manages the homepage card separately.

The game repository already has a public `VITE_RELAY_URL` [Actions variable](https://github.com/miguelsolorio/hard-flip/settings/variables/actions) and three [Actions secrets](https://github.com/miguelsolorio/hard-flip/settings/secrets/actions) for the Bluehost FTPS account rooted at `projects/`. If you rotate the account, update `FTP_SERVER`, `FTP_USERNAME` and `FTP_PASSWORD` there. Never put credentials in a Vite variable. For a new offline release attach the fresh `Hard-Flip.html` to a tagged GitHub release.

### Only when the relay changes

The [live relay](https://hard-flip-live.miguel-solorio07.workers.dev/health) runs on **Workers Free**. It was deployed directly with Wrangler. Cloudflare has no GitHub build connection for this project. Ordinary game changes need no Cloudflare login. For changes in `relay/`, keep the protocol compatible with the previous client until the new client is live. Verify Workers Free in the dashboard, then use the commands below from a clean checkout with Node 24 and no active Wrangler login.

```sh
cd relay
npm ci
npm test
npm run check
npx wrangler login --scopes workers_scripts:write
# Set CLOUDFLARE_ACCOUNT_ID to the account ID shown in Workers & Pages.
CLOUDFLARE_ACCOUNT_ID="<account ID>" npx wrangler deploy
npx wrangler logout
```

Deploy the relay before publishing game changes that add parks, riders or movement fields. The game workflow does not deploy the Worker. Verify that the health endpoint returns `{"ok":true}`, then join the same park from two browsers. Check that both stay online and see each other move for at least 30 seconds. The Worker name, SQLite Durable Object binding and rate limit are in [wrangler.jsonc](relay/wrangler.jsonc). No DNS changes or paid add-ons are required.

## Operation

- The relay advertises `poseVersion: 2` in its welcome message. Without it, the game sends the original animation fields and approximates newer tricks. The original relay accepts only parks 0–5 and riders 0–2. Repeated close code 1008 immediately after a second guest joins can indicate a game and relay version mismatch.

- Online menus subscribe to `/v1/presence` for anonymous occupancy counts in park ID order. The original 11 entries stay in `counts`, and `extraCounts` carries rooms 11–13. New clients hide the last three badges on a legacy relay until it is updated. The relay pushes changes and the client also refreshes every 25 seconds to expire silent riders. Solo, hidden tabs and the offline build skip the directory. An unavailable directory hides the counts and leaves gameplay independent.
- The existing `PARKS` binding uses one named object (`shared-parks`) to track 14 isolated rooms of eight skaters. Only menu subscribers receive the counts. Park rosters and movement stay in the rider’s room. Connections recover automatically after a deployment. Verify an entering and departing rider changes both the total and their park badge on another device.
- Each active run opens one WebSocket at `/v1/parks/{0..13}?rider={0..4}`. The server assigns a guest slot and broadcasts membership. Clients send validated poses up to 10 times per second while peers are present. Positions are interpolated about 120 ms behind live. Travel starts a new pose sequence. The relay stores no profiles, scores, location history or chat.
- Production accepts the two HTTPS portfolio origins. Only local development enables loopback. There is no competitive authority. Treat guest movement as untrusted visual data.
- On Workers Free a daily limit can make multiplayer unavailable until reset at 00:00 UTC. Other uses of the same account share its limits. See [current quotas](https://developers.cloudflare.com/durable-objects/platform/pricing/). The game backs off and retries without stopping the run. Keep Workers Free selected. No billing automation or automatic upgrade is configured.
- For an incident, use Solo, check `/health`, Worker metrics and the GitHub Actions run. A successful health response tests routing only. Confirm the room itself with two players. Revert a faulty game commit on main to redeploy, or roll back a compatible Worker in Cloudflare. Keep the same Durable Object class and binding. No player data migration is required.
