// 원래 서버와 새 서버의 답을 글자 하나까지 견주고, 걸리는 시간을 잽니다
import fs from "fs"; import path from "path"; import { origin } from "./origin.mjs";
const log = console.error; console.error = () => {}; const O = await origin(path.resolve(process.argv[2], "index.js")); console.error = log;
let c0 = process.cpuUsage(); const M = await import("../src/pumsem.js"); let c = process.cpuUsage(c0); console.log("시작 CPU", (c.user + c.system) / 1000, "ms");
const get = async (p) => new Response(fs.readFileSync("assets/" + p));
const DATA = JSON.parse(fs.readFileSync("data/pumsem/items.txt", "utf8")), B = [...new Set(DATA.map((x) => x[0]))];
const words = ["콘크리트", "철근", "콘크리트 타설", "LED", "led 등기구", "보통인부", "없는낱말zz", "  도장  바탕 ", "a", "1", "전선관 배선", "소화기", "광케이블 포설", "거푸집 유로폼 설치", "인", "", "인 공"];
const cases = []; for (const query of words) for (const bumun of [undefined, ...B]) for (const limit of [undefined, 3, 50]) cases.push(["search_pyojunpumsem", { query, bumun, limit }]);
for (const b of [undefined, ...B]) cases.push(["list_pyojunpumsem_chapters", { bumun: b }]);
for (const b of B) for (const n of [...new Set(DATA.filter((x) => x[0] === b).map((x) => x[1]))]) cases.push(["list_pyojunpumsem_items_in_section", { bumun: b, chapter_no: n }], ["list_pyojunpumsem_items_in_section", { bumun: b, chapter_no: n, section_no: "1" }]);
DATA.forEach((x, i) => { cases.push(["get_pyojunpumsem_item", { item_code: x[5], bumun: x[0] }]); if (i % 3 === 0) cases.push(["get_pyojunpumsem_item", { item_code: x[5] }]); });
cases.push(["get_pyojunpumsem_item", { item_code: "없음" }]);
let bad = 0; const t = {};
for (const [n, a] of cases) { const x = await O.call(n, a), s = performance.now(), y = await M.call(n, a, get), d = performance.now() - s; (t[n] ??= []).push(d); if (x !== y && bad++ < 4) console.log("다름", n, JSON.stringify(a), "\n원본", x.slice(0, 160), "\n새것", y.slice(0, 160)); }
console.log("비교", cases.length, "다름", bad); for (const [n, l] of Object.entries(t)) { l.sort((a, b) => a - b); console.log(n, "가운데", l[l.length >> 1].toFixed(2), "가장 느림", l.at(-1).toFixed(2), "ms"); }
if (bad) process.exit(1);
