# Amherst · Tools

Map generation, asset preparation, browser builds and playtest checks for The Long Way Home.

Clone the organization’s [workspace](https://github.com/Amherst-Studio/workspace) repository with submodules. It pins this repository
at `scripts/` alongside the game in `Unity/`. Run commands at the **workspace root**.

- Run `python3 assets.py` and `npm ci` to restore inputs and Node dependencies.
- Run `npm run build` for the browser companion.
- See `field/brook/README.md` for the Brookside playtest notes.

Some historical checks use local Mac builds, raw data, archived captures and caches. The full
`npm run bake:unity` pipeline writes into the Unity project and needs additional local sources.
Use a separate checkout for experiments. Keep source notices in the workspace credits up to date.
