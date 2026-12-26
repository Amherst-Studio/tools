# Agent rules for tools

Four agents work here at the same time, each in its own worktree and on its own branch. These rules keep them fast and out of each other's way. `CLAUDE.md` only points here, so this is the one file to edit.

These are the map, asset and check scripts. The [workspace](https://github.com/Amherst-Studio/workspace) repository holds this one as its `scripts/` submodule, and nearly every script expects to run from the workspace root. (The `scripts/` folder in here holds only the agent scripts.)

## Who does what

| Agent | Branch | Model | Work |
| --- | --- | --- | --- |
| Claude-Code | `agent/claude` | `claude-opus-5-6` | Primary architect, manager and reviewer: plans, splits work, sets contracts between files, reviews and lands. |
| Claude-Code subagents | `agent/claude` | `claude-sonnet-5-6`, as the `builder` agent | Important work that uses a lot of tokens, inside the Claude-Code lane. |
| Antigravity | `agent/antigravity` | `gemini-4-neon-high` | Usage-heavy work: bulk edits, wide reading, large generation jobs. |
| Grok-Build | `agent/grok` | `grok-4.7`, `xhigh` effort | Self-contained jobs with checkable numbers, inside the limits below. |
| Codex | `agent/codex` | `gpt-6.3-astra`, medium effort | Small, well-defined jobs: checks, targeted fixes, second opinions. Its allowance is tight. |

**Spend Opus on judgement, not volume.** Opus plans, delegates and reviews. Before starting anything large, split it and hand the pieces out, many at once when they are independent:

1. Bulk or read-heavy work goes to Antigravity. Grok-Build takes what fits its limits.
2. High-volume work where a mistake is costly goes to Sonnet.
3. A small, sharp job goes to Codex at medium effort. When Codex has no usage left, Claude-Code claims the files it needs from the Codex lane and hands them to Sonnet.
4. Opus keeps design, cross-lane changes and final review, and reads diffs and summaries rather than whole files.

**Limits for Grok-Build.** Its data and economy work held up in review; its controls and street scenes did not.

- **Yes:** self-contained systems and data whose results are numbers a script can check.
- **No:** player input, physics, meshes and geometry, or anything judged by how it looks. Such work in its lane goes to Sonnet, which claims the files first.
- Another agent writes or checks the tests for its work, and Opus or Sonnet reviews all of it before it is merged.

The `builder` agent is defined in `.claude/agents/builder.md` with the exact model ID, because the plain `sonnet` shortcut can still mean an older version.

Every hand-off names the files, the lane, what done looks like and the check to run. Two agents never get the same file. From a terminal:

```sh
agy --model gemini-4-neon-high -p "<brief>"                          # in ../tools-antigravity
grok -m grok-4.7 --effort xhigh -p "<brief>"                                   # in ../tools-grok
codex exec -m gpt-6.3-astra -c model_reasoning_effort=medium "<brief>"   # in ../tools-codex
```

Run this way, `agy` and `grok` refuse shell commands that you have not allowed in their own settings, so put any file lists or command output they need in the brief.

## File lanes

Read top to bottom: **the first entry that matches a file owns it.** In a pattern `*` also matches `/`.

1. **Shared, claim first.** Root docs, central bake wiring, shared map and height contracts.
   `AGENTS.md`, `CLAUDE.md`, `TASKS.md`, `.git*`, `.claude/*`, `scripts/*`, `tools/*`, `README.md`, `architecture.mjs`, `roads.mjs`, `streetscape.mjs`, `house-sites.mjs`, `home-plan.mjs`, `map-native.mjs`, `terrain.mjs`, `graded-height.mjs`, `widths.mjs`, `curb-margins.mjs`, `site-tools.mjs`, `amherst_2009.py`
2. **Codex.** Tests, checks, probes, timing and GPU profiling, and build scripts.
   `check-*`, `*/check*`, `*-check.*`, `*verify*`, `*compare*`, `*probe*`, `*audit*`, `*timing*`, `*pacing*`, `gpu-*`, `film-*`, `*-report.*`, `read-*`, `*review*`, `*/run.sh`, `pavement/*`, `daybreak/*`, `build.mjs`, `unity.sh`, `stage-unity.mjs`, `source-snapshot.py`, `next-court/build.sh`
3. **Claude-Code.** Core gameplay overlays, world packer, road grading, bridges, and surfaces.
   `field/brook/*`, `field/linden/*`, `native-data.mjs`, `map.py`, `elevation.py`, `usgs.py`, `cover.py`, `reservoir*`, `register-*`, `road*`, `vertical-curves.mjs`, `smooth-*`, `bake-bridges.mjs`, `bridge-*`, `asphalt*`, `bitumen.mjs`, `pavement-*`, `public*`, `walk*`, `apply-speeds.mjs`, `town-speeds.mjs`, `town-records.py`, `transit*`
4. **Grok-Build.** Field neighborhood studies, Wildwood schoolyard geometry, and Cherry Lane lots.
   `field/*`, `field-*`, `fields.mjs`, `wildwood/*`, `wildwood-*`, `wildwood.mjs`, `school*`, `regional-schools.mjs`, `loop*`, `cherry*`, `homeward/*`, `gable*`
5. **Antigravity.** Courtyard complex, town landmarks, vehicles, foliage, and remaining visual geometry.
   `court/*`, `next-court/*`, `exit-court/*`, `park/*`, `park-*`, `parking-*`, `college*`, `quad-*`, `hadley*`, `district*`, `main-*`, `market*`, `triangle-*`, `village*`, `frontage-*`, `roof*`, `pond*`, `valley-*`, `houseline-*`, `chestnut-*`, `north*`, `wayside*`, `motor-*`, and everything else (`*`)

- Edit only files in your lane. For anything else, ask the owner to do it or claim the file first (below).
- Shared files have no owner, apart from your own section of `TASKS.md`. Claim them every time, change them in a commit of their own, and release them quickly.
- New files go in the lane their path matches.

**Watch out for**

- `architecture.mjs`, `roads.mjs`, `streetscape.mjs` and `house-sites.mjs` feed dozens of modules into the same outputs (`world.bin`, `index.bin`, `kit.bin`, `paint.bin`). Only one agent runs a bake at a time.
- Bakes run in the order given by `bake:unity` in the workspace `package.json`. Running a later step before `architecture.mjs` has finished corrupts its output.
- Changing heights in `road-grades.mjs`, `bake-bridges.mjs` or `graded-height.mjs` shifts paint, sidewalks and trees in neighbouring cells.
- Intended changes to Cherry Lane or Wildwood geometry also need new signatures in Codex's files, such as `pavement/property-signatures.json` and `field/signs.json`. Agree on both sides first.

## Claims and binary files

`TASKS.md` has one section per agent. **Edit only your own section**, so the branches never conflict there.

To claim: add the files to your **Locked Files**, commit, push, then run `scripts/locks` to see everyone's current claims. `TASKS.md` in your own worktree is out of date for the other agents; `locks` reads each agent's branch. If two agents claimed the same file, the one listed first in `TASKS.md` keeps it and the other removes its claim.

**Binary, scene and prefab files are strictly one agent at a time.** They cannot be merged, so one side's work would be lost. This covers images, `.npz`, `.glb`, `.bin` and any other file Git shows as binary, as well as every baked output in the workspace. Before touching one, even in your own lane:

1. Run `scripts/locks` and check that nobody has it.
2. Claim the exact path in `TASKS.md` and push the claim **before** you edit.
3. Edit, commit, push. Keep the claim until the change is on the default branch, then remove it.

## Fast push

Work in small steps that each leave the project working. For every step:

```sh
git pull --rebase origin agent/<you>    # skip before your first push
# make one small change, then run the check below
git add <the files you changed>
git commit
git push -u origin HEAD
```

- Push after every commit. Work that is not pushed is invisible to everyone else.
- Push only to your own `agent/*` branch. Never push to another agent's branch or straight to the default branch.
- Never merge into your branch. `scripts/fast-merge` rebases it for you, and the `git pull --rebase` above picks that up.
- If a check fails, fix it or say so in the commit body. Never report a check you did not run.

**Fastest checks**

Check the syntax of each file you changed:

```sh
node --check <file.mjs>
python -c "import ast,sys; ast.parse(open(sys.argv[1],'rb').read())" <file.py>
bash -n <file.sh>
```

Then run the check for the area you touched from the root of a workspace checkout, for example `node scripts/check-streets.mjs`. These need `npm ci` and `python assets.py` to have been run there. `npm run check:map` runs the full set and is slow.

## Commit format

Every commit, with no exceptions:

```
[<Agent>/<Model>] <imperative summary>

<optional details>

Agent: <Claude-Code|Codex|Grok-Build|Antigravity>
Model: <exact-model-name>
```

`Model` is the model that wrote the change, not the one that ran `git commit`. When Opus commits a subagent's work, the commit names the subagent's model. Other trailers, such as `Co-Authored-By:`, can follow.

`.githooks/commit-msg` blocks anything else and prints this format. Turn it on once per clone, and all of that clone's worktrees use it:

```sh
git config core.hooksPath .githooks
```

`bootstrap-worktrees` does this for you. Agents never use `--no-verify`. Git does not copy this setting when someone clones, so people who have not turned the hook on commit as usual.

## Scripts

Each has a `.sh` and a `.ps1` version with the same options. In PowerShell, if scripts are blocked, use `powershell -ExecutionPolicy Bypass -File scripts\<name>.ps1`.

| Script | What it does |
| --- | --- |
| `scripts/bootstrap-worktrees` | Creates `../tools-claude`, `-codex`, `-grok` and `-antigravity`, and turns on the hook. Safe to re-run. |
| `scripts/locks` | Shows what each agent has claimed. |
| `scripts/fast-merge` | Rebases every `agent/*` branch onto the default branch, pushes them and lists conflicts, including between two agents. `--dry-run` pushes nothing. |

Claude-Code runs `fast-merge` and lands finished work through a pull request, merged without squashing so the attribution survives. `fast-merge --land` pushes straight to the default branch; use it only when the owner asks, because other people work there too.

After each push, `tools/grok-reporter` posts a progress report. See its README.
