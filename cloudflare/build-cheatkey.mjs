// 전남시설 색인(jeonnam-sisul-mcp 저장소의 data)에서 Cloudflare에 올릴 자료를 만듭니다. 실행: node build-cheatkey.mjs <저장소 폴더>
import fs from "fs"; import path from "path"; import zlib from "zlib"; import { origin } from "./test/origin.mjs"; import { tokenize, hash, BUCKETS } from "./src/bm25.js";
const src = path.resolve(process.argv[2]), D = "data/cheatkey", O = "assets/cheatkey", CHUNK = 4;
for (const p of [D, O]) fs.rmSync(p, { recursive: true, force: true }); for (const p of [D, O + "/qa", O + "/index"]) fs.mkdirSync(p, { recursive: true });
const R = (f) => fs.readFileSync(`${src}/data/${f}`), DOCS = JSON.parse(R("docs.json")), QA = JSON.parse(zlib.gunzipSync(R("qa.json.gz")));
if (QA.length > 65535) throw new Error("질의회신이 65,535건을 넘어 번호 형식을 바꿔야 합니다");
function index(fields) {
  const post = new Map(), len = [];
  fields.forEach(({ title, body }, i) => { const tf = new Map(); for (const t of tokenize(title)) tf.set(t, (tf.get(t) || 0) + 3); for (const t of tokenize(body)) tf.set(t, (tf.get(t) || 0) + 1); let n = 0; for (const [t, c] of tf) { n += c; if (c > 65535) throw new Error("횟수 초과"); let p = post.get(t); if (!p) post.set(t, (p = [])); p.push(i, c); } len[i] = n; });
  const avg = len.reduce((a, c) => a + c, 0) / Math.max(1, len.length);
  return { post, norm: Float64Array.from(len, (l) => 1.2 * (1 - 0.75 + 0.75 * l / avg)) };
}
function pack(list) { // [[낱말, 목록]…] → 조각 파일
  const L = list.map(([t, p]) => [...hash(t), p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  L.forEach((x, i) => { if (i && x[0] === L[i - 1][0] && x[1] === L[i - 1][1]) throw new Error("낱말 번호가 겹칩니다"); });
  const sum = L.reduce((a, x) => a + x[2].length / 2, 0), buf = new ArrayBuffer(4 + L.length * 16 + sum * 4), T = new Uint32Array(buf, 0, 1 + L.length * 4), P = new Uint16Array(buf, 4 + L.length * 16); T[0] = L.length; let at = 0;
  L.forEach(([a, b, p], i) => { T.set([a, b, at, p.length / 2], 1 + i * 4); P.set(p, at * 2); at += p.length / 2; });
  return Buffer.from(buf);
}
const d = index(DOCS.map((x) => ({ title: x.title + " " + (x.tags || []).join(" "), body: x.text }))), q = index(QA.map((x) => ({ title: x[2] + " " + x[3], body: (x[6] || "") + " " + String(x[7] || "").slice(0, 1500) })));
fs.writeFileSync(D + "/docs.txt", JSON.stringify(DOCS)); fs.writeFileSync(D + "/docs.bin", pack([...d.post])); fs.writeFileSync(D + "/docs-norm.bin", Buffer.from(d.norm.buffer)); fs.writeFileSync(D + "/qa-norm.bin", Buffer.from(q.norm.buffer));
const sources = [...new Set(QA.map((x) => x[1]))]; fs.writeFileSync(D + "/qa-src.bin", Uint8Array.from(QA, (x) => sources.indexOf(x[1]))); fs.writeFileSync(D + "/qaids.txt", JSON.stringify({ sources, chunk: CHUNK, ids: QA.map((x) => x[0]) })); fs.writeFileSync(D + "/meta.txt", R("meta.json"));
const B = Array.from({ length: BUCKETS }, () => []); for (const e of q.post) B[hash(e[0])[0] % BUCKETS].push(e);
const parts = B.map(pack); parts.forEach((b, i) => fs.writeFileSync(`${O}/index/${i}.bin`, b));
const head = new Uint32Array(BUCKETS); let at = BUCKETS * 4; parts.forEach((b, i) => { head[i] = at; at += b.length; }); fs.writeFileSync(O + "/index/all.bin", Buffer.concat([Buffer.from(head.buffer), ...parts]));
for (let i = 0; i < QA.length; i += CHUNK) fs.writeFileSync(`${O}/qa/${i / CHUNK}.json`, JSON.stringify(QA.slice(i, i + CHUNK)));
fs.writeFileSync(D + "/tools.txt", JSON.stringify((await origin(src + "/src/server.js")).tools));
console.log("문서", DOCS.length, "질의회신", QA.length, "낱말", q.post.size, "색인", (at / 1e6).toFixed(1) + "MB", "가장 큰 조각", (Math.max(...parts.map((b) => b.length)) / 1e3 | 0) + "KB", "파일", Math.ceil(QA.length / CHUNK) + BUCKETS + 1);
