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

## One-time owner setup

1. Sign in to [Cloudflare](https://dash.cloudflare.com/) and verify **Workers Free**. If the account already pays for Workers, use a separate free account. Leave paid subscriptions, add-ons and upgrades off. Choose a free workers.dev subdomain if prompted.
2. Under **Workers & Pages**, create an application from GitHub. Grant access to **miguelsolorio/hard-flip** only. Use **hard-flip-live** as the Worker name, **main** as the production branch, **relay** as the root, `npm test` as the build command and `npx wrangler deploy` as the deployment command. Disable non-production builds. Watch only `relay/*`. The repository config creates the SQLite-backed Durable Object namespace. [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) manages deployment credentials.
3. Open the new Worker's HTTPS address with `/health` appended. Expect `{"ok":true}`. In the game's [Actions variables](https://github.com/miguelsolorio/hard-flip/settings/variables/actions) set `VITE_RELAY_URL` to the same base address with `wss://`, for example `wss://hard-flip-live.example.workers.dev`. Omit the trailing slash and path. This is public configuration.
4. In [Actions secrets](https://github.com/miguelsolorio/hard-flip/settings/secrets/actions) enter `FTP_SERVER`, `FTP_USERNAME` and `FTP_PASSWORD` for the existing FTPS login rooted at `projects/`. Never use the main site account or put credentials in a Vite variable.
5. Run the [game workflow](https://github.com/miguelsolorio/hard-flip/actions/workflows/game.yml) manually on main with the dry run checked. Verify the target is `./hard-flip/`. Repeat with dry run unchecked, then visit <https://miguelsolorio.com/projects/hard-flip/> and try joining the same park from two devices. Publish the separate Hugo cartridge only after the live smoke test.

The site continues using Bluehost. No DNS changes or paid services are needed. After setup, the game workflow tests main and syncs only the web build through the portfolio's reusable project workflow. The relay deploys independently. Keep protocol changes backward-compatible through rollout. For a new offline release attach the fresh `Hard-Flip.html` to a tagged GitHub release.

## Operation

- Each active browser opens one WebSocket at `/v1/parks/{0..5}?rider={0..2}`. The server assigns a guest slot and broadcasts membership. Clients send validated poses up to 10 times per second while peers are present. Positions are interpolated about 120 ms behind live. Travel starts a new pose sequence. The relay stores no profiles, scores, location history or chat.
- Production accepts the two HTTPS portfolio origins. Only local development enables loopback. There is no competitive authority. Treat guest movement as untrusted visual data.
- On Workers Free a daily limit can make multiplayer unavailable until reset at 00:00 UTC. Other uses of the same account share its limits. See [current quotas](https://developers.cloudflare.com/durable-objects/platform/pricing/). The game backs off and retries without stopping the run. Keep Workers Free selected. No billing automation or automatic upgrade is configured.
- For an incident, use Solo, check `/health`, Worker metrics and the GitHub Actions run. A successful health response tests routing only. Confirm the room itself with two players. Revert a faulty game commit on main to redeploy, or roll back a compatible Worker in Cloudflare. Keep the same Durable Object class and binding. No player data migration is required.
