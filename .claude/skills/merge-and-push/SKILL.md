---
name: merge-and-push
description: Commit, combine branches into main, and push this PUBLIC repo without losing work or leaking anything. Use when the user asks to commit "all these changes", merge or combine branches/worktrees (e.g. the map branch and the overture worktree), asks "any branches not in main?" or whether all the pages / spikes / experiments are still kept and saved, or says push / ship / "push to main" — especially with "carefully" or "with caution". Covers sorting a dirty tree into commits, backup tags, merging in a separate worktree, verifying the merge line by line, testing the merged result, fast-forwarding main, and the pre-push scan (secrets, forbidden paths, photo metadata).
---

# Merge and push (carefully)

The repo is public (github.com/choongching/afghan-field-notes). Pushing publishes. Worktrees in use:
`chickenfarm/` (the main folder; :5173 serves it) and `chickenfarm-overture/` (feature/overture; :5176). Check
`git worktree list` — never assume which branch a folder or a running server is on.

## 0. Ask only what's the user's call
- Commit / merge locally: fine to do when asked. **Push**: only on an explicit "push" for *this* change — an
  earlier "yes, push" does not cover a later fix. Never `--force`, never rewrite pushed history.
- Deleting untracked files: first prove they're recoverable (`git hash-object` each and find the blob in
  `git rev-list --all --objects`), or ask.

## "Is everything saved?" (the experiments, the pages, the branches)
Read-only; answer before offering to do anything:
```bash
git ls-files '*.html' | grep -v '^vendor/'              # every page: site, spike/*, story/*, upload/, checkin/
git ls-files --others --exclude-standard                 # anything never committed
git fetch -q origin && git status -sb | head -1          # main...origin/main with no [ahead n] = on GitHub
git branch --no-merged main                              # then for each: on GitHub? what does it hold that main lacks?
git rev-parse -q --verify origin/<b> || echo local-only; git diff --stat main...<b>; git diff --stat main <b> -- spike/
```
Also check the pages' local `src`/`href` still resolve (loops over the html, `[ -e ]` each path) — code moves.
State on 2026-12-05: 26 pages, all on main and pushed; `feat/photo-wayfinding` = older draft, its spikes on main;
**`feature/videos` (paused video plan + `tools/video.mjs`) exists only on this laptop** — pushing it would make it
public, so ask (and run the pre-push scan) before backing it up.

## 1. Commit a dirty tree (sort, don't dump)
- `git status --short` + `git diff --stat`; find what's yours vs older uncommitted work. Group by topic into a few
  commits (e.g. tooling · 3D spikes · story spike · map work · today's fix).
- A file mixing two topics: stage a hand-made version (`git hash-object -w --stdin` + `git update-index --cacheinfo
  100644,<sha>,<path>`) — `git add -p` is interactive and unavailable. Then check `git show :<path>` parses
  (`node --input-type=module --check`) and that `git diff <path>` (unstaged rest) is exactly the held-back part.
- Leave out junk: Finder copies like `"0 2.webp"` (check they're old copies first), `.DS_Store`, scratch output.
- Never stage `~/.field-notes`, `local-r2/`, `data/raw/`, `tiles/raw/`. End messages with the Co-Authored-By line.
- **Real photo data goes in its own commit**: `data/photos.json` + the tiles rebuilt for its stops (the diamonds replace
  town marks, so tiles change with the stops) — separate from code, easy to revert. Since 2026-12-05 the pushed
  `photos.json` points at `./local-r2/public/p/…` (not in git): a fresh clone shows empty prints until R2 hosting
  (`docs/hosting-plan.md`); `npm run deploy` copies the used prints from this machine's `local-r2/`. Say so before
  pushing it; pushing deploys nothing (no Git connection, no CI).
- **Splitting a mixed commit that isn't pushed yet** (e.g. photo data committed with code) — no `rebase -i` here:
  in a fresh worktree at the commit's parent, `git checkout <commit> -- <code paths>` → commit, `git checkout <commit> --
  data/photos.json` → commit, then `git cherry-pick <next>^..<tip>`. Prove `git diff <old tip> <new tip>` is empty (same
  files as what was tested), then fast-forward main to the new tip. Backup-tag the old branch first.
- **Never bypass git hooks** (`-c core.hooksPath=…`, `--no-verify`): the permission classifier blocks it as undermining
  oversight, and the hooks are there on purpose. Plain `git commit`.
- Test **exactly what will be committed** when you held part of the tree back: `git checkout-index -a --prefix=<scratch>/`
  and run `e2e.mjs map` against that folder. Also grep the outgoing diff for local paths
  (`git diff origin/main..main | grep '^+' | grep '/Users/'`) — the scan only looks for the email.

## 2. Merge in a separate worktree
```bash
git tag backup/<branch>-$(date +%F) <branch>            # for every branch involved (local tags, not pushed)
git merge-tree --write-tree --name-only A B             # dry run: which files will conflict (touches nothing)
git worktree add -b combine ../chickenfarm-merge main   # the user's folders and servers stay as they are
cd ../chickenfarm-merge && git merge --ff-only <branch already ahead of main> && git merge --no-ff --no-commit <other>
```
- Resolve each conflict by reading both sides (most are "keep both"). `package-lock.json`: union the two
  `packages` maps (base/ours/theirs from `git show :1:/:2:/:3:`), set the root devDependencies from package.json,
  then `npm install --package-lock-only --offline --ignore-scripts` to validate.
- **Then hunt the clashes git didn't flag** — auto-merged code that no longer fits together. 2026-12-04's: the map
  branch replaced `js/textures.js` with `js/map/paper.js`, but `css/overture.css` still used `--tex-paper` → the
  intro would have lost its paper grain silently. grep every CSS variable / import / id one side removed.
- `python3 .claude/skills/merge-and-push/scripts/merge-verify.py <merge-base> A B` — every added line present, no
  removed line back. Read each finding (reflowed lines and new trailing commas are expected noise).
- `git grep -nE '^(<<<<<<<|>>>>>>>) '`, syntax-check every js/mjs, `npm test`, then commit the merge.

## 3. Test the merged result before main moves
Serve the merge worktree with `visual-check/scripts/serve.py` on a spare port and run `e2e.mjs map`, `overture`,
`full` (and `DPR=2 … map`) + `perf.mjs` (`?nooverture` and default; fast and slow4g) against the pre-merge
versions, one at a time. See the visual-check skill. A failure that the pre-merge version shows too is not the merge.

## 4. Move main, clean up
```bash
git merge-base --is-ancestor main combine && git fetch . combine:main   # fast-forward only; refuses otherwise
git worktree remove ../chickenfarm-merge && git branch -D combine        # -D only after rev-parse combine == main
for b in <branches>; do git rev-list --count main..$b; done              # 0 = fully in main
```
A count > 0 isn't always lost work: commits split or cherry-picked into main keep other ids. `git cherry main <b>` marks
those already in main with `-`; for each `+`, check its files' content is in main (`git show <c> --stat`, then compare
the hunks against `main`) before calling the branch unmerged. (`feat/photo-wayfinding`, 2026-12-05: 7 "unmerged", all in main.)
Stop your test servers (`pkill -f "serve.py <dir> <port>"`); leave the user's (5173/5174/5176) alone.

## Every merge / push / deploy report: what visitors see (the user, 2026-12-12)
Start the report with what the live site will actually play, step by step (e.g. "the ink drop → the title on its paper
page → the letter → the clouds → the map"), and then every item in CLAUDE.md's "Picked on a spike, not yet in the site"
list. "Merged" and "deployed" are not enough on their own: the Preface was merged and pushed as a spike while the live
site still opened with the ink drop, and the user found out from a screenshot. Check what plays from the code's defaults
(e.g. `ENTRY_DEFAULTS.title`, `inkDrop`), not from memory.

## 5. Push (only when asked)
```bash
bash .claude/skills/merge-and-push/scripts/prepush-scan.sh            # origin/main..main by default
git push origin main                                                   # plain push: rejected if it would overwrite
git fetch -q origin && git rev-parse --short main && git rev-parse --short origin/main   # must match (--short takes one name)
```
Read every hit before pushing (a "secret" may be the word `token` in a comment). Tell the user what becomes public
(spikes, research, images) and that backup tags stay local. No CI exists (.github/workflows absent); pushing does not
deploy.

## 6. Deploy (only on an explicit "deploy" for this change)
The live site (https://afghan-field-notes.pages.dev) is a direct upload: `npm run deploy` (= `tools/build-dist.mjs`
whitelisting into `dist/` — no spikes, only the prints photos.json uses — then `wrangler pages deploy`). Deploy from a
clean tree on `main` = `origin/main`, so the live site is what GitHub has.
- **What is live now?** `dist/` is the last build: its time (`stat dist/index.html`) and `cmp` of a few files against the
  repo (`js/site-3d.js`, the module you changed) tell which commits went out. Say which changes are *not* live.
- **After deploying, prove it**: `curl -s https://afghan-field-notes.pages.dev/<file> | cmp - <file>` for the changed
  files — but `/index.html` answers 308 → `/`, so compare `/` with `index.html` (a bare curl of `/index.html` is empty and
  "differs"). Then play the opening on the live URL (`visual-check/scripts/walk-preface.mjs
  "https://afghan-field-notes.pages.dev/?nomusic" <dir>`): it must reach the finished map with no errors.
- **A new file at the root** (like `favicon.ico`, `sitemap.xml`) goes online only if it is in `COPY` in
  `tools/build-dist.mjs`: check `ls dist/` after the build. A changed link-preview picture needs its `?v=` bumped in
  both pages' heads (apps cache it by URL); check the live meta with `curl -s https://afghan-field-notes.pages.dev/ |
  grep og:image`.
- Report what visitors now see (the section above), and that a visitor's browser may need a hard refresh.
