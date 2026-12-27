// 원래 전남시설 서버와 답을 글자 하나까지 견주고, 읽은 파일 수와 CPU 시간을 잽니다
import fs from "fs"; import path from "path"; import { origin } from "./origin.mjs";
const O = await origin(path.resolve(process.argv[2], "src/server.js")); let c0 = process.cpuUsage(); const M = await import("../src/cheatkey.js"); let c = process.cpuUsage(c0); console.log("시작 CPU", (c.user + c.system) / 1000, "ms");
let reads = 0; const get = async (p) => { reads++; return new Response(fs.readFileSync("assets/" + p)); };
const q = ["착공 서류가 들어왔는데 뭘 확인해야 해?", "BF 인증", "준공검사", "지연배상금 계산", "방수공사 하자담보책임기간", "설계변경", "공기연장 간접비", "감리 방식 결정", "석면 해체 감리", "LED", "없는낱말zzqq", "", "수의계약 금액 기준 2026", "교육시설 안전인증 대상", "내진보강 학교 공사", "하도급 적정성 심사", "물가변동 조정률", "가", "a 1 2 3", "건축허가 대상 증축 면적 산정 방법과 용적률 완화 기준이 궁금합니다", "소방시설 설치 기준", "관급자재 분리발주"];
q.push(JSON.parse(fs.readFileSync("data/cheatkey/docs.txt", "utf8"))[50].text.slice(0, 1500));
const DOCS = JSON.parse(fs.readFileSync("data/cheatkey/docs.txt", "utf8")), { ids } = JSON.parse(fs.readFileSync("data/cheatkey/qaids.txt", "utf8")), T = JSON.parse(fs.readFileSync("data/cheatkey/tools.txt", "utf8"));
const kinds = T.find((t) => t.name === "search_cheatkey").inputSchema.properties.kind.enum, cs = [["list_cheatkey_sections", {}]];
for (let i = 7; i < ids.length; i += 101) q.push(JSON.parse(fs.readFileSync(`assets/cheatkey/qa/${i >> 2}.json`))[i % 4][2]);
q.forEach((x, n) => { cs.push(["ask_cheatkey", { question: x }], ["search_qa", { query: x, limit: 20 }], ["find_tool", { task: x }], ["get_workflow", { name: x }], ["search_cheatkey", { query: x }]); if (n < 23) { for (const source of ["국토부", "국민신문고", "주제별"]) cs.push(["search_qa", { query: x, source }]); for (const kind of kinds) cs.push(["search_cheatkey", { query: x, kind, limit: 20 }]); } });
for (const d of DOCS) cs.push(["get_cheatkey_doc", { id: d.id }], ["get_cheatkey_doc", { id: d.title, offset: 100 }]); cs.push(["get_cheatkey_doc", { id: DOCS[3].id, section: "근거" }], ["get_qa", { id: "없음" }], ["get_qa", { id: "#10728" }]);
for (let i = 0; i < ids.length; i += 7) cs.push(["get_qa", { id: ids[i] }]);
let bad = 0, most = 0; const t = {};
for (const [n, a] of cs) { const x = await O.call(n, a); reads = 0; const s = performance.now(), y = await M.call(n, a, get), d = performance.now() - s; most = Math.max(most, reads); (t[n] ??= []).push(d); if (x !== y && bad++ < 3) { let k = 0; while (x[k] === y[k]) k++; console.log("다름", n, JSON.stringify(a).slice(0, 90), "\n원본", x.slice(k - 40, k + 80), "\n새것", y.slice(k - 40, k + 80)); } }
console.log("비교", cs.length, "다름", bad, "한 번에 읽은 파일 최대", most);
for (const [n, l] of Object.entries(t)) { l.sort((a, b) => a - b); console.log(n, "가운데", l[l.length >> 1].toFixed(2), "95%", l[Math.floor(l.length * .95)].toFixed(2), "가장 느림", l.at(-1).toFixed(2), "ms"); }
if (bad) process.exit(1);
