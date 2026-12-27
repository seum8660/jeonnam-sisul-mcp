// 표준품셈 원본(pumsem 저장소)에서 Cloudflare에 올릴 자료를 만듭니다. 실행: node build-pumsem.mjs <pumsem 폴더>
import fs from "fs"; import path from "path"; import { origin } from "./test/origin.mjs";
const src = path.resolve(process.argv[2]), D = "data/pumsem", O = "assets/pumsem/item";
fs.mkdirSync(D, { recursive: true }); fs.rmSync("assets/pumsem", { recursive: true, force: true }); fs.mkdirSync(O, { recursive: true });
const DATA = ["pyojunpumsem.json", "전기부문.json", "소방부문.json", "정보통신부문.json"].flatMap((f) => JSON.parse(fs.readFileSync(fs.existsSync(`${src}/data/${f}`) ? `${src}/data/${f}` : `${src}/${f}`, "utf8")));
fs.writeFileSync(D + "/hay.txt", DATA.map((x) => `${x.ic} ${x.it} ${x.ct} ${x.st} ${x.tx}`.toLowerCase().replace(/\n/g, "\r")).join("\n"));
fs.writeFileSync(D + "/items.txt", JSON.stringify(DATA.map((x) => [x.b, x.cn, x.ct, x.sc, x.st, x.ic, x.it, x.pg])));
const { tools, call } = await origin(src + "/index.js");
fs.writeFileSync(D + "/tools.txt", JSON.stringify(tools));
const toc = {}; for (const b of new Set(DATA.map((x) => x.b))) toc[b] = await call("list_pyojunpumsem_chapters", { bumun: b }); fs.writeFileSync(D + "/toc.txt", JSON.stringify(toc));
// 본문은 원래 서버가 돌려주는 글 그대로 저장합니다
let n = 0, dup = 0; for (const [i, x] of DATA.entries()) { const t = await call("get_pyojunpumsem_item", { item_code: x.ic, bumun: x.b }); if (t.includes("여러 부문에 존재합니다")) { dup++; continue; } fs.writeFileSync(`${O}/${i}.txt`, t); n++; }
console.log("항목", DATA.length, "본문", n, "같은 코드라 원본도 열지 못하는 항목", dup, "도구", tools.length);
