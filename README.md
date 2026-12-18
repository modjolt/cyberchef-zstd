# CyberChef: Zstd Compress and Decompress

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by the CyberChef project or GCHQ.

![CyberChef with the Zstd Decompress operation turning a .zst log file back into readable text (demo data)](images/decompress-demo-log.png)

**Download it, ready to use:** [CyberChef 11.7.0 with Brotli, Zstandard and SVG rendering](https://github.com/modjolt/cyberchef-zstd/releases/tag/v11.7.0-1) (51 MB), with instructions. It works offline.

**Zstd Compress** and **Zstd Decompress** operations for [CyberChef](https://github.com/gchq/CyberChef) **v11.7.0**, in the Compression category and the search box, so `.zst` data from logs, packages and captures opens in your own CyberChef.

**Asked for in** [CyberChef #1470](https://github.com/gchq/CyberChef/issues/1470) ([our answer](https://github.com/gchq/CyberChef/issues/1470#issuecomment-7657629493)).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. Not tried on Linux yet.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me gchq/CyberChef with this exact mod: https://github.com/modjolt/cyberchef-zstd/tree/4afc8047f7ecf95ba297b16d09f7a257c0434023/zstd and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the CyberChef version the mod names. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `4afc8047f7ecf95ba297b16d09f7a257c0434023`.

## What it does and does not do

Decompress handles what the `zstd` tool writes: frames with or without a declared size, several frames back to back, skippable frames and checksums; output is capped at 512 MiB, and truncated, invalid or dictionary-compressed input gives a clear error. Compress takes a level from 1 to 22 (default 3). Detect File Type and Magic recognise zstd. Checked in headless Chrome against the built app: files made by the `zstd` CLI decompress to the exact original bytes, round trips match at levels 1, 3, 19 and 22, and what the app compresses Node's own zstd reads back; Gzip, Zlib, Bzip2, LZ4, Detect File Type, Magic, Base64 and SHA2 give exactly the stock outputs. CyberChef's operation tests pass (2,345, with 18 new). Adds one npm dependency, `@hpcc-js/wasm-zstd` (Apache-2.0, zstd itself BSD), in its own module loaded only on first use (about 250 KB compressed). No dictionaries or multithreading options. It answers [CyberChef#1470](https://github.com/gchq/CyberChef/issues/1470); the upstream path is PR [#2373](https://github.com/gchq/CyberChef/pull/2373) by lzandman, whose operations, file signatures and most tests it follows.

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-15, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. They passed on the maintainers' Mac when the mod was saved, 2026-12-12. Code: CyberChef v11.7.0, mod tree `4afc8047f7ecf95ba297b16d09f7a257c0434023`. Evidence: `zstd/images/decompress-demo-log.png` in that tree. Checks: `zstd-ops-work` and `other-ops-unchanged`. |
| Linux | The app can run on Linux. | Not recorded. Chromedriver's install script downloads its binary; ModJolt skips that download (its checks bring their own browser), not yet re-verified for this mod. |

Checked with Node.js 24. Node.js 24 (CyberChef's own requirement). Builds the app before its checks.

## Licence

Independent mod, not endorsed by the CyberChef project or GCHQ; the code change follows CyberChef's Apache-2.0 licence ([UPSTREAM-LICENSE](zstd/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
