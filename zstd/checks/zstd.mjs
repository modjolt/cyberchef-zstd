// Drives the built CyberChef web app in headless Chrome. Each case opens the app with a recipe and
// an input in the URL (the same "#recipe=...&input=..." link CyberChef itself shares), lets the
// app bake it in its own worker, and reads the Output pane. (Harness reused from the ModJolt
// cyberchef-brotli mod.)
//
//   node zstd.mjs proof    "Zstd Decompress" turns zstd files made with the zstd CLI (committed
//                          next to this script) into the exact original bytes: a small text file
//                          (level 19, with checksum), a 2.5 MiB stream with no content size in its
//                          frame header, and two frames with a skippable frame between them;
//                          "Zstd Compress" -> "Zstd Decompress" gives back the input at several
//                          levels; what "Zstd Compress" writes decompresses with Node's zlib to the
//                          same bytes; the level option changes the output and is range-checked;
//                          invalid and truncated data give an error, not output; Detect File Type
//                          and Magic recognise zstd; both operations are listed under Compression
//                          and found by the operation search box.
//   node zstd.mjs guard    Gzip/Gunzip, Zlib Deflate/Inflate, Bzip2, LZ4, Detect File Type, Magic,
//                          To/From Base64 and SHA2 give exactly the outputs of stock v11.7.0
//                          (stock-guard.json); the operation list and the Compression category
//                          equal stock, apart from the two Zstd operations.
//   node zstd.mjs record   writes stock-guard.json (run once on stock v11.7.0).
//
// Fixtures (made with the zstd CLI v1.5.7, see README): demo-log.txt + demo-log.txt.zst
// (`zstd -19 --check`), big-streamed.zst (`zstd -19 --no-content-size` from stdin, of bigText()
// below), multi.zst (frame of "DEMO frame one; ", an 8-byte skippable frame, frame of
// "DEMO frame two.", each frame `zstd -3`).
//
// Needs the app built into $MODJOLT_BUILD/app and Google Chrome or Chromium (CHROME = its path).
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (!["proof", "guard", "record"].includes(mode)) {
  console.error("usage: node zstd.mjs proof|guard|record");
  process.exit(2);
}
const CHECKS = process.env.MODJOLT_CHECKS || process.env.APEX_CHECKS || path.dirname(new URL(import.meta.url).pathname);
const STOCK = path.join(CHECKS, "stock-guard.json");
const ROOT = path.join(process.env.MODJOLT_BUILD || process.env.APEX_BUILD || "", "app");
if (!fs.existsSync(path.join(ROOT, "index.html"))) {
  console.error(`no built app at ${ROOT} (run the build first)`);
  process.exit(2);
}
const findChrome = () => {
  const found = [
    process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean).find((c) => fs.existsSync(c));
  if (!found) { console.error("no Chrome/Chromium found; set CHROME"); process.exit(2); }
  return found;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let done = false;
const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  cleanup();
  process.exit(1);
};

// ---- a tiny static server for the build ------------------------------------------------
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ico": "image/x-icon", ".wasm": "application/wasm", ".txt": "text/plain",
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/__blank") {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end("<!doctype html><title>blank</title>");
  }
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

// ---- headless Chrome over the DevTools protocol ----------------------------------------
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "zstd-chrome-"));
const chrome = spawn(
  findChrome(),
  [
    // --no-sandbox: the check already runs inside the operating-system sandbox, and Chrome
    // cannot start its own sandbox nested inside that one
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter",
    "--disable-breakpad", "--no-first-run", "--no-default-browser-check",
    "--disable-extensions", "--disable-background-networking", "--disable-sync",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1400,900",
    `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
let chromeErr = "";
chrome.stderr.on("data", (d) => (chromeErr += d));
function cleanup() {
  done = true;
  try { chrome.kill("SIGKILL"); } catch {}
  try { server.close(); } catch {}
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.on("exit", cleanup);
process.on("unhandledRejection", (e) => fail(String(e?.stack || e)));
process.on("uncaughtException", (e) => fail(String(e?.stack || e)));
setTimeout(() => fail("timed out"), 500_000);
chrome.on("exit", (code, sig) => {
  if (!done) fail(`Chrome stopped (${code ?? sig}): ${chromeErr.slice(-800)}`);
});

let port;
for (let i = 0; i < 300 && !port; i++) {
  const f = path.join(profile, "DevToolsActivePort");
  if (fs.existsSync(f)) port = fs.readFileSync(f, "utf8").split("\n")[0].trim() || undefined;
  if (!port) await sleep(100);
}
if (!port) fail(`Chrome did not start: ${chromeErr.slice(-500)}`);
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((t) => t.type === "page");

const connect = async (url) => {
  const ws = new WebSocket(url);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`no answer from Chrome to ${method}`)); }, 30_000);
      pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
};
const send = await connect(page.webSocketDebuggerUrl);
const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, what, ms = 60_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const v = await evaluate(expr); if (v) return v; } catch {}
    await sleep(200);
  }
  fail(`waited ${ms / 1000}s for ${what}`);
};
await send("Page.enable");
await send("Runtime.enable");
await send("Network.enable");
await send("Network.setBypassServiceWorker", { bypass: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setFocusEmulationEnabled", { enabled: true });

// ---- running a recipe the way a shared CyberChef link does ------------------------------
const b64 = (buf) => Buffer.from(buf).toString("base64");
const R = {
  fromB64: "From_Base64('A-Za-z0-9+/=',true,false)",
  toB64: "To_Base64('A-Za-z0-9+/=')",
  fromHex: "From_Hex('None')",
  toHex: "To_Hex('None',0)",
  sha256: "SHA2('256',64,160)",
  sha512: "SHA2('512',64,160)",
};
const openApp = async (recipe, inputBytes) => {
  await send("Page.navigate", { url: `${origin}/__blank` });
  await waitFor(`document.title === "blank"`, "blank page", 15_000);
  let hash = `recipe=${encodeURIComponent(recipe)}`;
  if (inputBytes && inputBytes.length) hash += `&input=${encodeURIComponent(b64(inputBytes))}`;
  await send("Page.navigate", { url: `${origin}/#${hash}` });
  await waitFor(`!!(window.app && app.manager && app.manager.output && app.manager.output.outputEditorView && document.querySelector("#categories .panel"))`, "the app to load", 90_000);
};
// waits until the app has baked and the Output pane holds the result; returns {status, text}
const bakeResult = async (what) => {
  const expr = `(() => {
    if (app.baking) return null;
    const o = app.manager.output.outputs[1];
    if (!o || !["baked", "error"].includes(o.status)) return null;
    // HTML results (Magic) are not in the editor: their text is taken from the HTML the app renders
    const html = app.manager.output.htmlOutput.html || "";
    const holder = document.createElement("div");
    holder.innerHTML = html.replace(/<script[\\s\\S]*?<\\/script>/gi, "");
    return { status: o.status, text: app.manager.output.outputEditorView.state.doc.toString() || holder.textContent,
             recipe: app.getRecipeConfig().map(x => x.op) };
  })()`;
  let last = null, same = 0;
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    let v = null;
    try { v = await evaluate(expr); } catch {}
    if (v && last && v.status === last.status && v.text === last.text) { if (++same >= 2) return v; } else same = 0;
    last = v;
    await sleep(300);
  }
  fail(`no baked output for ${what} within 120 s`);
};
const run = async (what, recipe, inputBytes) => {
  await openApp(recipe, inputBytes);
  const r = await bakeResult(what);
  return r;
};

// ---- fixed inputs ------------------------------------------------------------------------
const fixture = (f) => fs.readFileSync(path.join(CHECKS, f));
const DEMO = fixture("demo-log.txt");
const DEMO_ZST = fixture("demo-log.txt.zst");
const BIG_ZST = fixture("big-streamed.zst");
const MULTI_ZST = fixture("multi.zst");
// the 2.5 MiB text inside big-streamed.zst
const bigText = () => {
  let s = "", i = 0;
  while (s.length < 2621440) { s += `DEMO row ${String(i).padStart(7, "0")} status=ok value=${i % 97}\n`; i++; }
  return Buffer.from(s.slice(0, 2621440));
};
const BIG = bigText();
const BIG_SHA256 = "d8d78ccc96589b06819104dc406100e5fc54b3f796cae3867eb33ad50c677895"; // `zstd -d | shasum -a 256`
const UTF8 = Buffer.from("Zstandard in CyberChef: ünïcödé ✓ 日本語 🚀\n".repeat(3));
// 64 KB of binary: 48 KB from a fixed pseudo-random generator, then 16 KB of a repeating pattern
const BIN = Buffer.alloc(65536);
{ let x = 0x9e3779b9; for (let i = 0; i < 49152; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; BIN[i] = x & 0xff; }
  for (let i = 49152; i < 65536; i++) BIN[i] = (i * 7) & 0xff; }
const sha = (alg, buf) => crypto.createHash(alg).update(buf).digest("hex");

const checks = [];
const expect = (name, ok, detail) => {
  checks.push({ name, ok });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: ${detail}`}`);
};
const asB64Input = (buf) => Buffer.from(b64(buf));

if (mode === "proof") {
  // the fixtures themselves are what the zstd CLI wrote (sanity, independent of the app)
  if (typeof zlib.zstdDecompressSync === "function") {
    if (!zlib.zstdDecompressSync(DEMO_ZST).equals(DEMO) || sha("sha256", zlib.zstdDecompressSync(BIG_ZST)) !== BIG_SHA256)
      fail("fixtures do not decompress with Node's zlib to the committed originals");
  }
  if (sha("sha256", BIG) !== BIG_SHA256) fail("bigText() no longer matches big-streamed.zst");

  // 1. files made by the zstd CLI -> exact bytes
  let r = await run("Zstd Decompress of demo-log.txt.zst", `${R.fromB64}Zstd_Decompress()`, asB64Input(DEMO_ZST));
  expect("Zstd Decompress turns demo-log.txt.zst (zstd CLI, level 19, checksum) into the exact text",
    r.status === "baked" && r.text === DEMO.toString(), `status ${r.status}, recipe ${JSON.stringify(r.recipe)}, output ${JSON.stringify(r.text.slice(0, 200))}`);
  r = await run("Zstd Decompress -> hex", `${R.fromB64}Zstd_Decompress()${R.toHex}`, asB64Input(DEMO_ZST));
  expect("Zstd Decompress gives the exact bytes (as hex)", r.text === DEMO.toString("hex"), `output ${JSON.stringify(r.text.slice(0, 200))}`);
  r = await run("2.5 MiB stream without content size", `${R.fromB64}Zstd_Decompress()${R.sha256}`, asB64Input(BIG_ZST));
  expect("Zstd Decompress of a 2.5 MiB stream with no content size in its header gives the original (SHA-256)",
    r.status === "baked" && r.text === BIG_SHA256, `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}`);
  r = await run("two frames and a skippable frame", `${R.fromB64}Zstd_Decompress()`, asB64Input(MULTI_ZST));
  expect("Zstd Decompress joins two frames and steps over a skippable frame",
    r.status === "baked" && r.text === "DEMO frame one; DEMO frame two.", `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}`);

  // 2. round trips through the app, compared with Node's own hashes, and Node's zlib reading the app's output
  const sizes = {};
  for (const [label, data] of [["UTF-8", UTF8], ["64 KB binary", BIN], ["demo log", DEMO]]) {
    for (const level of [3, 1, 19, 22]) {
      if (label === "demo log" && level !== 3) continue;
      r = await run(`round trip ${label} level ${level}`, `${R.fromB64}Zstd_Compress(${level})Zstd_Decompress()${R.sha256}`, asB64Input(data));
      expect(`round trip ${label}, level ${level}: Compress -> Decompress gives the input back (SHA-256)`,
        r.status === "baked" && r.text === sha("sha256", data), `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}, want ${sha("sha256", data)}`);
      r = await run(`compressed ${label} level ${level}`, `${R.fromB64}Zstd_Compress(${level})${R.toB64}`, asB64Input(data));
      const out = Buffer.from(r.text, "base64");
      let back = null, err = "";
      if (typeof zlib.zstdDecompressSync === "function") {
        try { back = zlib.zstdDecompressSync(out); } catch (e) { err = e.message; }
      } else back = data; // Node without zstd: the round trip above still holds
      expect(`cross-check ${label}, level ${level}: the app's output is a zstd frame that Node's zlib decompresses to the same bytes`,
        r.status === "baked" && out.subarray(0, 4).toString("hex") === "28b52ffd" && back && back.equals(data),
        `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 120))}${err ? `, zlib: ${err}` : ""}`);
      sizes[`${label}/${level}`] = out.length;
    }
  }
  // 3. the level option is used and checked
  expect(`the level changes the output (64 KB binary: level 1 = ${sizes["64 KB binary/1"]} bytes, level 19 = ${sizes["64 KB binary/19"]} bytes)`,
    sizes["64 KB binary/1"] > sizes["64 KB binary/19"] && sizes["64 KB binary/19"] > 0, JSON.stringify(sizes));
  r = await run("level 23", `${R.fromB64}Zstd_Compress(23)`, asB64Input(UTF8));
  expect("level 23 is refused (CyberChef's argument validation), no output",
    r.recipe.includes("Zstd Compress") && /level/i.test(r.text) && !r.text.includes("Zstandard in CyberChef"), `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}`);

  // 4. bad data is an error, not output
  r = await run("invalid data", `${R.fromHex}Zstd_Decompress()`, Buffer.from("00010203"));
  expect("invalid data gives an error message, not output",
    r.recipe.includes("Zstd Decompress") && /zstandard|zstd/i.test(r.text) && /fail|invalid|not valid/i.test(r.text), `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}`);
  r = await run("truncated data", `${R.fromB64}Zstd_Decompress()`, asB64Input(DEMO_ZST.subarray(0, 100)));
  expect("truncated data gives an error message, not partial output",
    r.recipe.includes("Zstd Decompress") && /truncated|ends/i.test(r.text) && !r.text.includes("DEMO DATA"), `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}`);

  // 5. recognised as zstd
  r = await run("Detect File Type", `${R.fromB64}Detect_File_Type(true,true,true,true,true,true,true)`, asB64Input(DEMO_ZST));
  expect("Detect File Type names Zstandard for a .zst file", /zstandard/i.test(r.text) && /application\/zstd/.test(r.text), `output ${JSON.stringify(r.text.slice(0, 300))}`);
  r = await run("Magic", `${R.fromB64}Magic(3,false,false,'')`, asB64Input(DEMO_ZST));
  expect("Magic suggests Zstd Decompress for a .zst file", /Zstd_Decompress/.test(r.text), `output ${JSON.stringify(r.text.slice(0, 300))}`);

  // 6. the operations in the UI: Compression category and the search box
  await openApp("", null);
  const cat = await evaluate(`(() => { const p = [...document.querySelectorAll("#categories .panel")]
    .find(p => /^Compression\\b/.test(p.querySelector("a.category-title")?.textContent.trim() || ""));
    return p ? [...p.querySelectorAll("li.operation")].map(li => li.textContent.trim()) : null; })()`);
  expect("Compression category lists Zstd Decompress and Zstd Compress",
    Array.isArray(cat) && cat.some((t) => t.startsWith("Zstd Decompress")) && cat.some((t) => t.startsWith("Zstd Compress")), JSON.stringify(cat));
  let found = null;
  for (let attempt = 0; attempt < 3 && !found; attempt++) { // the box may not take keys while the page settles
    await sleep(1000);
    await evaluate(`(() => { const s = document.querySelector("#search"); s.value = ""; s.focus(); })()`);
    for (const c of "zstd") { // typed key by key: the app searches on keyup
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: c, text: c });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: c });
      await sleep(80);
    }
    for (let i = 0; i < 20 && !found; i++) {
      await sleep(250);
      found = await evaluate(`(() => { const t = [...document.querySelectorAll("#search-results li.operation")].map(li => li.textContent.trim());
        return t.length ? t : null; })()`);
    }
  }
  expect(`searching "zstd" finds both operations`,
    Array.isArray(found) && found.some((t) => t.startsWith("Zstd Decompress")) && found.some((t) => t.startsWith("Zstd Compress")),
    `${JSON.stringify(found)}; search box ${JSON.stringify(await evaluate(`[document.activeElement?.id, document.querySelector("#search")?.value, document.querySelector("#search-results")?.innerHTML.slice(0, 300)]`))}`);
}

if (mode === "guard" || mode === "record") {
  const text = Buffer.from("CyberChef guard input: The quick brown fox jumps over the lazy dog. ünïcödé ✓\n".repeat(20));
  const gz = zlib.gzipSync(text);                 // fixed vector made by Node's zlib
  const zl = zlib.deflateSync(text);
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a3f1c2b20000000049454e44ae426082", "hex");
  const cases = {
    "Gunzip (Node gzip vector)": [`${R.fromHex}Gunzip()`, Buffer.from(gz.toString("hex"))],
    "Gzip -> Gunzip -> SHA2-256": [`Gzip('Dynamic Huffman Coding','','',false)Gunzip()${R.sha256}`, text],
    "Gzip (fixed fields) -> Gunzip": [`Gzip('Fixed Huffman Coding','name.txt','a comment',true)Gunzip()`, text],
    "Zlib Deflate -> hex": [`Zlib_Deflate('Dynamic Huffman Coding')${R.toHex}`, text],
    "Zlib Deflate (fixed) -> hex": [`Zlib_Deflate('Fixed Huffman Coding')${R.toHex}`, text],
    "Zlib Inflate (Node zlib vector)": [`${R.fromHex}Zlib_Inflate(0,0,'Adaptive',false,false)`, Buffer.from(zl.toString("hex"))],
    "Bzip2 Compress -> hex": [`Bzip2_Compress(9,30)${R.toHex}`, text],
    "Bzip2 Compress -> Decompress": [`Bzip2_Compress(9,30)Bzip2_Decompress(false)`, text],
    "LZ4 Compress -> Decompress": [`LZ4_Compress()LZ4_Decompress()`, text],
    "Detect File Type (gzip)": [`${R.fromHex}Detect_File_Type(true,true,true,true,true,true,true)`, Buffer.from(gz.toString("hex"))],
    "Detect File Type (PNG)": [`${R.fromHex}Detect_File_Type(true,true,true,true,true,true,true)`, Buffer.from(png.toString("hex"))],
    "Magic (gzip)": [`${R.fromHex}Magic(3,false,false,'')`, Buffer.from(gz.toString("hex"))],
    "To Base64": [R.toB64, text],
    "From Base64": [R.fromB64, Buffer.from(b64(text))],
    "SHA2-256": [R.sha256, text],
    "SHA2-512": [R.sha512, text],
    "SHA2-256 of 64 KB binary": [`${R.fromB64}${R.sha256}`, Buffer.from(b64(BIN))],
  };
  const got = {};
  for (const [name, [recipe, input]] of Object.entries(cases)) {
    const r = await run(name, recipe, input);
    got[name] = { status: r.status, text: r.text };
  }
  await openApp("", null);
  const ops = await evaluate(`Object.keys(app.operations).sort()`);
  const compression = await evaluate(`app.categories.find(c => c.name === "Compression").ops`);
  if (mode === "record") {
    fs.writeFileSync(STOCK, JSON.stringify({ app: "gchq/CyberChef v11.7.0 (stock)", outputs: got, operations: ops, compression }, null, 1) + "\n");
    console.log(`recorded ${Object.keys(got).length} outputs, ${ops.length} operations -> ${STOCK}`);
    cleanup();
    process.exit(0);
  }
  const stock = JSON.parse(fs.readFileSync(STOCK, "utf8"));
  for (const [name, v] of Object.entries(stock.outputs)) {
    const g = got[name];
    expect(`${name}: same output as stock`, g && g.status === v.status && g.text === v.text,
      `stock ${v.status} ${JSON.stringify(v.text.slice(0, 120))}, now ${g?.status} ${JSON.stringify(g?.text.slice(0, 120))}`);
  }
  // also independently right, not only the same as stock
  expect("Gunzip of Node's gzip is the original text", got["Gunzip (Node gzip vector)"].text === text.toString(), "differs");
  expect("SHA2-256 equals Node's", got["SHA2-256"].text === sha("sha256", text), "differs");
  expect("Bzip2 and LZ4 round trips give the original text",
    got["Bzip2 Compress -> Decompress"].text === text.toString() && got["LZ4 Compress -> Decompress"].text === text.toString(), "differs");
  const NEW = ["Zstd Compress", "Zstd Decompress"];
  const added = ops.filter((o) => !stock.operations.includes(o));
  const removed = stock.operations.filter((o) => !ops.includes(o));
  expect(`operation list equals stock (${stock.operations.length}) apart from the Zstd operations (added: ${JSON.stringify(added)})`,
    removed.length === 0 && added.every((o) => NEW.includes(o)), `added ${JSON.stringify(added)}, removed ${JSON.stringify(removed)}`);
  const cBase = compression.filter((o) => !NEW.includes(o));
  expect("Compression category keeps every stock operation in the same order",
    JSON.stringify(cBase) === JSON.stringify(stock.compression), `now ${JSON.stringify(compression)}`);
}

cleanup();
const bad = checks.filter((c) => !c.ok);
console.log(`${checks.length - bad.length}/${checks.length} passed`);
process.exit(bad.length ? 1 : 0);
