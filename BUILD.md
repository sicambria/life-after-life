# Build from source

Needs Node 24 and pnpm 10.

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm build
```

The site appears in `dist/`. Every voice clip is regenerated with `tools/narrate.mjs`, which needs uv, ffmpeg
and the Piper CLI. Settings offers a simpler Piper set; in this copy it shows the narrator's lines as captions.
