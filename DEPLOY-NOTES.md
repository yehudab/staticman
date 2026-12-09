# Deploy notes: Node 26 LTS + locked dependencies

How to move the VPS (`~/staticman`, `docker compose`, nginx → `127.0.0.1:6000`)
from the old image restored from backup to this branch, and how to roll back.

What changed in this branch, as far as the server is concerned:

- Image is `node:26-slim` (Node 26 "Lithium", Active LTS), about 320 MB instead of 2.2 GB.
  It runs as the non-root `node` user, `node index.js`, port 3000.
- Dependencies come from the committed `package-lock.json` (`npm ci --omit=dev`),
  so a rebuild installs the same versions every time.
- Universal Analytics and the unused Slack/AWS logger are gone (`UA_TRACKING_ID` and
  `SLACK_WEBHOOK` are ignored now).
- The deprecated `request` library is gone (`npm audit --omit=dev` reports 0). Akismet
  and the OAuth token exchange use Node's built-in `fetch`. Akismet is now called over
  HTTPS (the old package used plain HTTP). **An invalid Akismet key now makes comment
  posts fail** with an Akismet error, where it used to let every comment through unchecked.
- `docker-compose.yml` has no secrets any more. It reads them from `~/staticman/.env`
  (gitignored) through `env_file`. `.env.example` lists the names.
- **The port is published on localhost only: `127.0.0.1:6000:3000`** (it was `0.0.0.0:6000`,
  reachable from the internet over IPv4 and IPv6, because Docker-published ports bypass ufw).
  nginx (`network_mode: host`) must proxy to `http://127.0.0.1:6000`. Change its
  `proxy_pass` for staticman.yehudab.com before or together with this cutover.
- `.env` used to be tracked in git (as an empty file). It's untracked now, see step 2.

## 1. Back up (before touching anything)

```bash
cd ~/staticman
docker tag staticman-staticman:latest staticman-staticman:old
```

Write down the names (not values) of the env vars the running container uses,
so nothing is forgotten in the new `.env`:

```bash
docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$(docker compose ps -q staticman)" | cut -d= -f1
```

The current `docker-compose.yml` holds the leaked secrets inline. Move it out of
the repo, readable only by you, until the cutover is confirmed:

```bash
install -m 600 docker-compose.yml ~/docker-compose.yml.pre-lts
```

## 2. Get the code

If `~/staticman` is a git checkout (adjust remote/branch name to what you pushed):

```bash
cd ~/staticman
git checkout -- docker-compose.yml    # drop the local edits (saved in step 1)
[ -s .env ] && mv .env ~/staticman.env.pre-lts   # git refuses to untrack a non-empty .env
git fetch origin
git checkout feature/node-lts-deps-8a6c2b
git status --short                    # should be clean apart from untracked local files
```

If it isn't a git checkout, copy the branch's files over the old ones instead.
Keep any `config.production.json` that's there: it's still read if present.

## 3. Create `.env` with the rotated secrets

```bash
cd ~/staticman
install -m 600 /dev/null .env
cat .env.example                     # names and format reference
nano .env
```

- `GITHUB_TOKEN`: the new token.
- `AKISMET_API_KEY`: the new key. `AKISMET_SITE`: the blog URL.
- `RSA_PRIVATE_KEY`: the whole PEM in double quotes, with real line breaks:

  ```
  RSA_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
  MIIE...
  -----END RSA PRIVATE KEY-----"
  ```

  If you rotate the RSA key too, everything encrypted with the old key in the
  blog's `staticman.yml` (reCAPTCHA secret, OAuth secrets, etc.) has to be
  re-encrypted with `GET /v2/encrypt/<text>` against the new instance and updated
  in the `yehudab/11r` repo. With the same key, nothing changes there.
- Any other name from step 1 (except `NODE_ENV`, `PORT`, `UA_TRACKING_ID`, `SLACK_WEBHOOK`, and the
  ones Node's image sets itself like `PATH`, `NODE_VERSION`, `YARN_VERSION`, `HOSTNAME`, `HOME`).

Check the result without printing values:

```bash
ls -l .env                                  # -rw------- 
docker compose config --format json | python3 -c 'import json,sys; print(sorted(json.load(sys.stdin)["services"]["staticman"]["environment"]))'
```

## 4. Build and start

```bash
docker compose build
docker compose up -d
docker compose ps
docker compose logs --tail 20 staticman     # "Staticman API running on port 3000"
curl -s 127.0.0.1:6000/                     # Hello from Staticman version 3.1.0!
ss -ltn | grep ':6000'                      # only 127.0.0.1:6000, no 0.0.0.0 or [::]
curl -s https://staticman.yehudab.com/      # same, through nginx
```

## 5. Test

- `GET https://staticman.yehudab.com/v2/encrypt/test` returns a base64 string
  (shows the RSA key loaded).
- Post a test comment on the blog. Check the commit or PR shows up in `yehudab/11r`
  (shows the new GitHub token works). If Akismet is enabled, the comment going
  through at all shows the new Akismet key is valid. An error mentioning
  `Akismet comment-check failed ... invalid` means the key or `AKISMET_SITE` is wrong.
- If comments go through PRs: merge one and check that the `staticman_` branch is deleted
  (webhook `POST /v1/webhook`).
- Delete the test comment.

## 6. Roll back (if anything is wrong)

The old image works with the new `docker-compose.yml` and `.env`: same variable names.

```bash
cd ~/staticman
docker compose down
docker tag staticman-staticman:old staticman-staticman:latest
docker compose up -d --no-build
curl -s 127.0.0.1:6000/
```

If the problem is the compose file itself, also go back to the previous commit
(`git checkout master`, or wherever it was) and use the old compose file from
`~/docker-compose.yml.pre-lts` with the **rotated** secrets substituted in.
Change its port line to `127.0.0.1:6000:3000` too, or 6000 is exposed to the internet again.

## 7. Clean up (once it has run fine for a few days)

```bash
shred -u ~/docker-compose.yml.pre-lts ~/staticman.env.pre-lts 2>/dev/null
docker image rm staticman-staticman:old
docker image prune
```

## Not verified before deploy

- Real GitHub commits/PRs, Akismet and Mailgun calls with valid credentials: only
  covered by mocked tests. From a local container, GitHub, the GitHub OAuth endpoint and
  Akismet were reached over HTTPS with dummy credentials and rejected them cleanly.
- The image was built and run on macOS (arm64). The VPS builds its own image, so
  amd64 is built there for the first time.
