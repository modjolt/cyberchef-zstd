# CyberChef: Zstd Compress and Decompress

> **Official ModJolt catalog mod.**

**Zstd Compress** and **Zstd Decompress** operations for [CyberChef](https://github.com/gchq/CyberChef) **v11.7.0**, in the Compression category and the search box, so `.zst` data from logs, packages and captures opens in your own CyberChef.

![CyberChef with the Zstd Decompress operation turning a .zst log file back into readable text (demo data)](images/decompress-demo-log.png)

## Try this mod

**Where it works** (ModJolt 0.4.0-rc.3, adding this mod as someone else's code):

| System | This mod | How we know |
|---|---|---|
| macOS (Apple silicon) | Not supported in 0.4.0-rc.3 | Its checks drive a browser, and on macOS ModJolt starts no browser for someone else's code. After your approval the import stops with the reason; `modjolt abort` leaves the mod out. |
| Linux | Not yet verified | Tried by the maintainers, not verified yet: the no-network install-scripts step of 0.4.0-rc.2's isolated install fails in a Debian 13 VM: chromedriver's install script downloads its binary. |

Build notes: Node.js 24 (CyberChef's own requirement). Builds the app before its checks.

For Linux: paste this into Claude Code on a Linux machine. This mod is not yet verified on Linux; browser checks of someone else's mods are verified there only in the maintainers' virtual machines, never on real hardware. On a Mac it stops after your approval (see above).

```text
Give me gchq/CyberChef with this exact mod: https://github.com/modjolt/cyberchef-zstd/tree/4afc8047f7ecf95ba297b16d09f7a257c0434023/zstd and nothing else. If ModJolt is not installed, get it only from its official release https://github.com/modjolt/modjolt/releases/tag/v0.4.0-rc.3 and, before installing, verify the release and asset attestations with gh and check that the archive's SHA-256 is 0157dd5af28eb511f6777d3ef3fb35b0e6e86d9928a8ddb3c059999b18410053. Use a fresh copy of the CyberChef version the mod names. Show me what the mods change and stop for my own approval before any third-party code runs. Then open the working app. Stop if any verification fails.
```

This link is pinned to one exact version (commit `4afc8047f7ecf95ba297b16d09f7a257c0434023`); this page can change, the pinned files can't.

**Before you paste it:**
- Check that the ModJolt link in it really is `github.com/modjolt/modjolt`. An attestation shows the file came from that release; it doesn't make the code safe.
- It needs Claude Code on macOS (Apple silicon) or Linux ([see PLATFORMS](https://github.com/modjolt/modjolt/blob/main/docs/PLATFORMS.md)), Node.js 24 (CyberChef's own requirement), git, the GitHub CLI (`gh`) signed in to any GitHub account (to verify the release), on Linux also bubblewrap and Chromium from the distribution (not a snap), and a few GB free ([full list](https://github.com/modjolt/modjolt/blob/main/docs/QUICKSTART.md)).
- Use a test setup: the customised app runs with your own rights, and undo restores code, not data.

**What it does and doesn't do:** Decompress handles what the `zstd` tool writes: frames with or without a declared size, several frames back to back, skippable frames and checksums; output is capped at 512 MiB, and truncated, invalid or dictionary-compressed input gives a clear error. Compress takes a level from 1 to 22 (default 3). Detect File Type and Magic recognise zstd. Checked in headless Chrome against the built app: files made by the `zstd` CLI decompress to the exact original bytes, round trips match at levels 1, 3, 19 and 22, and what the app compresses Node's own zstd reads back; Gzip, Zlib, Bzip2, LZ4, Detect File Type, Magic, Base64 and SHA2 give exactly the stock outputs. CyberChef's operation tests pass (2,345, with 18 new). Adds one npm dependency, `@hpcc-js/wasm-zstd` (Apache-2.0, zstd itself BSD), in its own module loaded only on first use (about 250 KB compressed). No dictionaries or multithreading options. It answers [CyberChef#1470](https://github.com/gchq/CyberChef/issues/1470); the upstream path is PR [#2373](https://github.com/gchq/CyberChef/pull/2373) by lzandman, whose operations, file signatures and most tests it follows.

**[What it changes, its checks and evidence →](zstd/README.md)** · **Did it work for you? [Tell us](https://github.com/modjolt/modjolt/issues/new?template=it-worked.yml&title=Worked%3A%20modjolt/cyberchef-zstd%20on%20%3Csystem%3E)** (two minutes, optional) · Problems with this mod: open an issue here (no tokens, private URLs or credentials). ModJolt itself: [its repository](https://github.com/modjolt/modjolt).

Made with [ModJolt](https://github.com/modjolt/modjolt): *Don't rebuild it. Make it yours.* Independent mod, not endorsed by the CyberChef project or GCHQ; the code change follows CyberChef's Apache-2.0 licence ([UPSTREAM-LICENSE](zstd/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

---

**This is a ModJolt mod:** one feature for your own copy of CyberChef, with the checks that show it works and the exact version it was built on. [ModJolt](https://github.com/modjolt/modjolt) brings game-style modding to the open-source apps you use every day, powered by AI: create features, install and combine other people's mods, share your own, and keep them working as the app evolves.

**[More mods in the catalog →](https://github.com/modjolt/modjolt#the-catalog)** · **[Make your own →](https://github.com/modjolt/modjolt#what-would-you-change)** · *Make the feature. Keep the change.*
