# CI/CD

GitHub Actions checks every push and builds releases. Workflows are in `.github/workflows/`, scripts here.

## On every push and pull request (`ci.yml`)

1. **File checks** (`check.py`, about a minute). The check fails when:
   - a JSON, JSON5 or TOML file is broken;
   - a KubeJS script does not parse;
   - a dialogue or trade file points at a missing node, trader or item id;
   - a FancyMenu layout points at a missing image;
   - anything looks like a password or key.
2. **Server boot** (`server_boot.sh`, about 5 minutes). It starts a real Forge server with the pack and fails if the server crashes or KubeJS logs an `[ERROR]`. The logs are attached to the run as `server-logs`.

Run both locally:

```bash
python3 ci/check.py
```

Java 17 must bundle its own zlib (Temurin does; Fedora's system zlib breaks the Forge installer):

```bash
JAVA=~/.jabba/jdk/temurin@17.0.19/bin/java BOOT_RAM=5G ci/server_boot.sh PACK_DIR /tmp/boot --link
```

## Releasing (`release.yml`)

1. Optional: write the player patch notes in `release-notes/<version>.md`.
2. Tag `main`:

   ```bash
   git tag v0.4.0
   git push origin v0.4.0
   ```

   You can also run "Release" by hand in the Actions tab.
3. GitHub builds `GATEBeta<version>.zip` (CurseForge format) and `GATEServer<version>.zip`, and makes a GitHub pre-release with both, plus the notes and the commits since the last tag.
4. The "Upload to CurseForge" job waits for approval: open the run and click **Review deployments > Approve**. Only then is the pack uploaded to CurseForge as a beta, with the server pack as its additional file.

## Files

| File | What |
| --- | --- |
| `pack.json` | Minecraft and Forge version, pack name, author, RAM, CurseForge project id. |
| `client-only.txt` | Mods left out of the server pack and the boot test. A mod that crashes a dedicated server goes here. |
| `bundled-jars.txt` | Jars without a CurseForge id that are shipped inside the pack zip on purpose. |
| `check-ignore.txt` | Files the JSON check skips (valid for their mod but not JSON). |
| `packignore` | Paths never shipped (Prism's `.packignore`). |
| `cf-ids/` | CurseForge ids for mods that Prism only knows from Modrinth. |
| `server/` | Start scripts and README for the server pack. |

`mods/.index/` holds the mod list with download ids, as written by Prism. Prism updates it when you add or update a mod in the instance. Commit it together with the jar.

## One-time GitHub setup (Raya)

1. **Settings > Environments > New environment** `curseforge`. Under "Required reviewers", add yourself.
2. In that environment, add a secret `CF_UPLOAD_TOKEN`: an upload token from your CurseForge account's API tokens page. It is stored encrypted; nobody can read it back.
3. The project id (1533109, from the CurseForge page) is already in `pack.json`.
