# gchq/CyberChef: Zstd Compress and Zstd Decompress operations in CyberChef

_In the author's words:_ Feature request: zstd compression support (gchq/CyberChef#1470): Zstd Decompress and Zstd Compress (compression level 1-22, default 3) operations in the Compression category, working in the browser build

## What it does

**Benefit:** CyberChef gets two operations, **Zstd Decompress** and **Zstd Compress**, in the *Compression* category (and found by the operation search box). Zstandard (zstd, RFC 8878) is used for `.zst` files, Linux packages and kernels, container image layers, databases and the `zstd` HTTP content encoding; until now CyberChef could not read or write it.

- **Zstd Decompress** turns zstd data into the original bytes (text or binary). It reads what the `zstd` tool and libraries write: frames with or without a declared size (for example `zstd` reading from a pipe), several frames back to back, skippable frames and checksums. Truncated, invalid or dictionary-compressed data gives an error message, not output. Output is capped at 512 MiB.
- **Zstd Compress** has a **Compression level** option, 1 (fastest) to 22 (smallest), default 3 (zstd's own default), checked by CyberChef's own argument validation. Its output is a standard zstd frame: the `zstd` tool and Node's zlib read it.
- **Detect File Type** and **Magic** recognise zstd data (magic bytes `28 B5 2F FD`, and skippable frames), so Magic suggests Zstd Decompress for a `.zst` file.
- Both operations run in the browser build, in CyberChef's worker, offline. The zstd code lives in its **own lazily loaded module** (`modules/Zstd.js`), fetched only the first time a zstd operation runs; it is not added to the Compression module.
- Every other operation works as before.

Answers [gchq/CyberChef#1470 "Feature request: zstd compression support"](https://github.com/gchq/CyberChef/issues/1470) (also asked in #2113).

![Zstd Decompress turning a .zst file made with the zstd tool (fake demo log) back into its text](images/decompress-demo-log.png)

![Zstd Compress at level 19, shown as Base64](images/compress-level-19.png)

![Searching "zstd" finds both operations](images/search-zstd.png)

- **Verified on:** CyberChef **v11.7.0** (commit `2380912b8dc8`, the latest release), built and tested with **Node 24** (24.21.0). CyberChef itself requires Node `>=24 <27` (`.nvmrc` 24). This changes your own local copy of CyberChef, not gchq.github.io/CyberChef.

**Checks** (headless Chrome against the built web app; each case opens the app with a recipe and input in the URL, the same `#recipe=...&input=...` link CyberChef shares, lets the app bake it in its own worker and reads the Output pane):

- `zstd-ops-work` (proof, fails without the mod): *Zstd Decompress* turns files made with the `zstd` CLI 1.5.7 (committed in `checks/`) into the exact original bytes: `demo-log.txt.zst` (`zstd -19 --check`) gives `demo-log.txt` (as text and as hex); `big-streamed.zst` (2.5 MiB piped through `zstd -19 --no-content-size`, so the frame header has no size, the case raised in review of #2373) gives the original (SHA-256); `multi.zst` (two frames with a skippable frame between them) gives both texts joined. *Zstd Compress → Zstd Decompress* gives the input back (SHA-256 compared with Node's) for UTF-8 text and 64 KB of binary data at levels 1, 3, 19 and 22; what *Zstd Compress* writes starts with the zstd magic and decompresses with Node's `zlib.zstdDecompressSync` to the same bytes. Level 1 writes more bytes than level 19; level 23 is refused. Invalid and truncated data give an error, not output. Detect File Type names Zstandard and Magic suggests Zstd Decompress. Both operations are listed under *Compression* and found by typing "zstd" in the search box. 30 assertions.
- `other-ops-unchanged` (guard): Gunzip of a Node gzip, Gzip → Gunzip (two settings), Zlib Deflate (two settings, as hex), Zlib Inflate of a Node zlib stream, Bzip2 Compress (as hex) and its round trip, LZ4 round trip, Detect File Type (gzip, PNG), Magic (gzip), To/From Base64 and SHA2-256/512 give exactly the outputs stock v11.7.0 gave (`checks/stock-guard.json`, recorded from stock with `zstd.mjs record`, twice, byte-identical). The operation list equals stock (506 operations) apart from the two Zstd operations, and the Compression category keeps every stock operation in the same order.
- The app's own tests: CyberChef's operation tests (`npx grunt configTests && node --openssl-legacy-provider tests/operations/index.mjs`) pass on untouched v11.7.0 (2,327 tests) and with the mod (2,345: 18 new tests in `tests/operations/tests/Zstd.mjs`, 14 of them adapted from #2373: known vector, levels, streamed frame over 1 MiB with no content size, concatenated frames, skippable frame, checksum, truncated and invalid input; plus binary round trip, levels 0 and 23 refused, dictionary-compressed input). The Node API tests (279) and `eslint` on the touched files also pass. The two UI test lines added to `tests/browser/02_ops.js` (from #2373) were not run.

**Dependency added:** [`@hpcc-js/wasm-zstd`](https://www.npmjs.com/package/@hpcc-js/wasm-zstd) 1.19.1 (Apache-2.0, by the hpcc-systems team, part of [hpcc-js-wasm](https://github.com/hpcc-systems/hpcc-js-wasm); no dependencies of its own; about 195k downloads a month, last release 2026-12). It is Meta's zstd 1.5.7 (BSD-3-Clause, see the package's THIRD-PARTY-NOTICES) compiled to WebAssembly, carried inline in its JavaScript, so it needs no webpack changes and works in CyberChef's worker. In the build it is `modules/Zstd.js`, about 525 KB (about 250 KB when served brotli-compressed), loaded only when a zstd operation first runs.

**Limits**

- No dictionaries (dictionary-compressed input gives an error), no long-distance matching, window or multithreading options; negative ("fast") levels are not offered.
- The whole input and output are held in the worker's memory, as with Gunzip; decompressed output is capped at 512 MiB.
- Zstd Compress output is what zstd 1.5.7 writes at that level; another zstd version may write different, equally valid bytes. Empty input gives "Please provide an input." (as in #2373).
- Verified on v11.7.0 only; the dev server (`npm start`) shows a stock webpack overlay message unrelated to the mod, which Esc dismisses.

## Get this feature

_No link to this mod has been added yet, so there is no request to paste. Its author adds one when they publish it (`modjolt export zstd --url <its GitHub address, pinned to a commit>`)._

## What changes

- `package-lock.json`
- `package.json`
- `src/core/config/Categories.json`
- `src/core/lib/FileSignatures.mjs`
- `src/core/lib/Zstd.mjs`
- `src/core/operations/ZstdCompress.mjs`
- `src/core/operations/ZstdDecompress.mjs`
- `tests/browser/02_ops.js`
- `tests/operations/tests/Zstd.mjs`

Flagged by the automatic screen (shown again before you approve):

- dependencies or install scripts (package-lock.json, package.json)
- names a new network address: registry.npmjs.org (package-lock.json)
- names a new network address: wikipedia.org (src/core/operations/ZstdCompress.mjs, src/core/operations/ZstdDecompress.mjs)

## Compatibility and verification

| Field | Value |
|---|---|
| Upstream source | https://github.com/gchq/CyberChef.git |
| Base / mod version | v11.7.0 (`2380912b8dc8`) / mod `979dbe1f4f5d` |
| Last tested | VERIFIED on v11.7.0 · darwin-arm64 · Node 24.21.0 · 2026-12-12 |
| Behavioral checks | `zstd-ops-work` (fail without the mod, pass with it); guards: `other-ops-unchanged` (must not change) |
| Application regression coverage | `modjolt test` run by the author on 2026-12-12: CyberChef's operation tests pass on untouched v11.7.0 (2,327) and with the mod (2,345, 18 of them new), no failures added; the Node API tests (279) also pass with the mod |
| Runtime | `modjolt use --link` gives you a command that runs the last verified copy |
| Permissions and trust | Someone else's code. Nothing of it runs before your own approval. Its checks, dependency install and build then run in the macOS sandbox: your home folder, other projects and drives closed, writes only inside the app copy, no network (the dependency download alone reaches package registries, with no install scripts). The app then runs with your own rights |
| Dependencies | adds `@hpcc-js/wasm-zstd` 1.19.1 (Apache-2.0, no dependencies of its own) from npm; needs Node 24 or newer (CyberChef's own requirement) |

Author-reported evidence; your agent runs every check again on your copy before the mod is used. A passing check proves the behaviour it tests, not that the code is safe or bug-free. This is not a security certification.

## Make it yours

```text
Extend this mod with my idea: <your idea>. Keep zstd as a pinned parent, verify my new behavior independently and prepare my extension for sharing without publishing it yet.
```

## Update or remove

Ask your agent to update gchq/CyberChef or remove this mod. An update carries the mod to the new release and checks it again; if it cannot be made green, your copy stays as it was. `modjolt undo` goes back one step. This covers the app's code only; data the app stored while the mod ran stays.

## Credits and license

- CyberChef is made by GCHQ and the CyberChef authors and contributors (Apache-2.0). Upstream has no NOTICE file; its licence is kept in [UPSTREAM-LICENSE](UPSTREAM-LICENSE), and the new files carry the Apache-2.0 licence header. The request is #1470 by thejjw (also #2113 by agmap, which asked for levels up to 22).
- Prior work: [gchq/CyberChef#2373](https://github.com/gchq/CyberChef/pull/2373) "Add Zstandard (Zstd) Compress and Decompress operations" by lzandman (open, waiting for maintainer review at the time of writing) is the upstream path; if it is merged, this mod can be retired. The operations follow its design: names, level range 1-22 with default 3, the magic-byte check for Magic, the two file signatures, the error messages and most of the operation tests (with their vectors). Differences: this mod uses `@hpcc-js/wasm-zstd` (which lzandman was already trying on a branch) instead of `@bokuweb/zstd-wasm`, so the webpack changes and the hand-written frame walker are not needed (the library's streaming decoder handles frames without a size, concatenated and skippable frames, the case sylvesterkaczmarek raised in review); the level is a validated number rather than a list; and the operations are in their own `Zstd` module rather than in Compression. An earlier attempt, #1905 by Scarjit (decode only), was closed in 2024.
- `@hpcc-js/wasm-zstd` by the hpcc-systems team (Apache-2.0), built on [zstd](https://github.com/facebook/zstd) by Meta (BSD-3-Clause).
- Upstream: [gchq/CyberChef](https://github.com/gchq/CyberChef.git), Apache-2.0; its notice: [UPSTREAM-LICENSE](UPSTREAM-LICENSE). The code change is a modification of gchq/CyberChef and is shared under its licence.
- This mod: ModJolt
- Independent mod, not endorsed by the gchq/CyberChef project. Made with ModJolt (this line may be removed; licence notices stay).
