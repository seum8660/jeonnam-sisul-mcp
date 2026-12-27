// 전남시설 MCP: 치트키 문서는 서버 안에, 질의회신은 조각 파일에서 필요한 만큼만 읽습니다. 답의 글은 원래 서버와 같습니다.
import DOCS_T from "../data/cheatkey/docs.txt";
import IDS_T from "../data/cheatkey/qaids.txt";
import TOOLS from "../data/cheatkey/tools.txt";
import META_T from "../data/cheatkey/meta.txt";
import DIDX from "../data/cheatkey/docs.bin";
import DNORM from "../data/cheatkey/docs-norm.bin";
import QNORM from "../data/cheatkey/qa-norm.bin";
import QSRC from "../data/cheatkey/qa-src.bin";
import { tokenize, snippet, hash, lookup, rank, BUCKETS } from "./bm25.js";
const DOCS = JSON.parse(DOCS_T), META = JSON.parse(META_T), { sources: SOURCES, ids: IDS, chunk: CHUNK } = JSON.parse(IDS_T);
const DOC_BY_ID = new Map(DOCS.map((d) => [d.id, d])), QA_NO = new Map(IDS.map((x, i) => [x, i]));
const dnorm = new Float64Array(DNORM), qnorm = new Float64Array(QNORM), qsrc = new Uint8Array(QSRC), kept = new Map(); // 읽은 조각은 다음 질문에도 씁니다
let whole = null;
const terms = (q) => [...new Set(tokenize(q))].map(hash);

function searchDocs(query, { kinds, limit = 8 } = {}) {
  const ks = kinds && kinds.length ? new Set(kinds) : null;
  return rank(terms(query).map((h) => lookup(DIDX, 0, h)), dnorm, ks ? (i) => ks.has(DOCS[i].kind) : null, limit).map((r) => ({ doc: DOCS[r.i], score: r.score, rel: r.rel }));
}
const load = async (get, name) => (await get("cheatkey/" + name)).arrayBuffer();
async function records(get, list) {
  const no = [...new Set(list.map((i) => Math.floor(i / CHUNK)))], got = new Map(await Promise.all(no.map(async (n) => [n, await (await get(`cheatkey/qa/${n}.json`)).json()])));
  return list.map((i) => got.get(Math.floor(i / CHUNK))[i % CHUNK]);
}
async function searchQA(get, query, { source, limit = 8 } = {}) {
  const hs = terms(query), need = [...new Set(hs.map((h) => h[0] % BUCKETS))].filter((b) => !kept.has(b));
  if (!whole && need.length > 24) whole = await load(get, "index/all.bin"); // 긴 질문은 한 파일로 읽어 요청 수 제한을 넘지 않게 합니다
  if (!whole) await Promise.all(need.map(async (b) => { kept.set(b, await load(get, `index/${b}.bin`)); }));
  const at = whole && new Uint32Array(whole, 0, BUCKETS), ok = source ? SOURCES.map((s) => s.includes(source)) : null;
  const top = rank(hs.map((h) => { const b = h[0] % BUCKETS; return whole ? lookup(whole, at[b], h) : lookup(kept.get(b), 0, h); }), qnorm, ok ? (i) => ok[qsrc[i]] : null, limit);
  const rows = await records(get, top.map((r) => r.i));
  return top.map((r, n) => ({ qa: rows[n], score: r.score, rel: r.rel }));
}
async function getQA(get, k) { const i = QA_NO.get(k) ?? QA_NO.get("M" + k); return i === undefined ? null : (await records(get, [i]))[0]; }

const NOTE = "\n\n---\n※ 치트키는 해설 자료이고 질의회신은 법적 구속력이 없습니다. 법령은 국가법령정보센터 현행 원문과 대조하십시오." +
  ` (색인 ${META.built_at} · 치트키 ${META.school_bible || "-"})`;
const WEAK = 0.12; // 관련도 이 값 미만이면 ⚠ 표시

const KIND_LABEL = { manual: "매뉴얼 요약", task: "업무", stage: "단계", workflow: "워크플로우", board: "프로세스 보드", law: "법령 연결", cert: "인증", tool: "산출·판정 도구", book: "치트키 책" };
const KINDS = Object.keys(KIND_LABEL);
const text = (t) => t + NOTE;
const where = (d) => d.url ? ` — ${d.url}` : d.path ? ` — 책 ${d.path}` : "";
const docLine = (d, q) => `- **${d.title}** [${KIND_LABEL[d.kind]}] \`${d.id}\`${where(d)}\n  ${snippet(d.text, q)}`;
const qaLine = (r, q) => `- \`${r[0]}\` **${r[2]}** · ${r[4]} · ${r[5] || "-"} (${r[1]})\n  ${snippet((r[6] ? "Q " + r[6] + " A " : "") + r[7], q, 180)}`;

function boardMarkdown(d) {
  const out = [`# ${d.title}`, d.category, d.url ? `화면: ${d.url}` : "", ""];
  for (const st of d.stages) {
    out.push(`## ${st.단계}`, "| 담당 | 구분 | 업무 | 근거 | 시기 | 산출물 |", "|---|---|---|---|---|---|");
    for (const n of st.업무) out.push(`| ${n.담당} | ${n.구분} | ${n.업무} | ${n.근거 || "-"} | ${n.시기 || "-"} | ${n.산출물.join(", ") || "-"} |`);
    const notes = st.업무.filter((n) => n.설명).map((n) => `- ${n.id} ${n.설명}`);
    if (notes.length) out.push("", ...notes);
    out.push("");
  }
  return out.join("\n");
}


async function ask_cheatkey({ question, limit = 5 }, get) {
  const docs = searchDocs(question, { kinds: ["book", "manual", "task", "workflow", "board", "stage", "law", "cert"], limit });
  const tools = searchDocs(question, { kinds: ["tool"], limit: 3 }).filter((r) => r.rel >= WEAK);
  const qas = await searchQA(get, question, { limit: 4 });
  const weak = !docs.length || docs[0].rel < WEAK;
  const parts = [`# 「${question}」 치트키 자료`];
  if (weak) parts.push("⚠ 치트키에서 직접 맞는 자료를 찾지 못했습니다. 아래는 가까운 자료이니 그대로 답의 근거로 쓰지 마십시오.");
  parts.push("## 문서", docs.map((r) => docLine(r.doc, question)).join("\n") || "(없음)");
  if (tools.length) parts.push("## 쓸 수 있는 도구", tools.map((r) => `- ${r.doc.title} — ${r.doc.url}`).join("\n"));
  parts.push("## 질의회신", qas.map((r) => qaLine(r.qa, question)).join("\n") || "(없음)");
  parts.push("본문은 get_cheatkey_doc(id), 절차표는 get_workflow, 회신 전문은 get_qa(id)로 이어서 보십시오.");
  return text(parts.join("\n\n"));
}

async function search_cheatkey({ query, kind, limit = 8 }, get) {
  const rs = searchDocs(query, { kinds: kind ? [kind] : null, limit });
  if (!rs.length) return text(`⚠ 「${query}」에 맞는 치트키 자료가 없습니다.`);
  const warn = rs[0].rel < WEAK ? "⚠ 관련도가 낮습니다. 검색어를 바꿔 보십시오.\n\n" : "";
  return text(warn + rs.map((r) => docLine(r.doc, query)).join("\n"));
}

async function get_cheatkey_doc({ id, section, offset = 0 }, get) {
  let d = DOC_BY_ID.get(id);
  if (!d) { const r = searchDocs(id, { limit: 1 })[0]; if (r && r.rel >= WEAK) d = r.doc; }
  if (!d) return text(`⚠ 문서 \`${id}\`를 찾을 수 없습니다. search_cheatkey로 id를 먼저 확인하십시오.`);
  let body = d.kind === "board" ? boardMarkdown(d) : d.text;
  if (section) { const p = body.indexOf(section); if (p >= 0) body = body.slice(Math.max(0, body.lastIndexOf("\n", p))); }
  const SIZE = 7000, chunk = body.slice(offset, offset + SIZE);
  const head = [`# ${d.title}`, `[${KIND_LABEL[d.kind]}] \`${d.id}\``, d.url ? `화면·요약문서: ${d.url}` : "", d.pdf ? `원문 PDF: ${d.pdf}` : "", d.path ? `책 위치: ${d.path}` : ""].filter(Boolean).join("\n");
  const more = offset + SIZE < body.length ? `\n\n(이어 읽기: offset=${offset + SIZE}, 전체 ${body.length}자)` : "";
  return text(`${head}\n\n${chunk}${more}`);
}

async function get_workflow({ name }, get) {
  const b = searchDocs(name, { kinds: ["board"], limit: 3 });
  if (b.length && b[0].rel >= WEAK) {
    const others = b.slice(1).map((r) => `${r.doc.title}(\`${r.doc.id}\`)`).join(", ");
    return text(boardMarkdown(b[0].doc) + (others ? `\n비슷한 보드: ${others}` : ""));
  }
  const w = searchDocs(name, { kinds: ["workflow", "task", "book"], limit: 3 });
  if (!w.length) return text(`⚠ 「${name}」 절차를 찾지 못했습니다.`);
  return text(`⚠ 프로세스 보드가 없어 관련 노트를 드립니다.\n\n# ${w[0].doc.title}${where(w[0].doc)}\n\n${w[0].doc.text.slice(0, 6000)}\n\n다른 후보: ${w.slice(1).map((r) => r.doc.id).join(", ")}`);
}

async function find_tool({ task }, get) {
  const rs = searchDocs(task, { kinds: ["tool"], limit: 6 });
  if (!rs.length || rs[0].rel < WEAK) return text(`⚠ 「${task}」에 맞는 도구를 찾지 못했습니다. 치트키 첫 화면: https://seum8660.github.io/school_bible/`);
  return text(rs.map((r) => `- **${r.doc.title}** — ${r.doc.url}\n  ${String(r.doc.desc || "").slice(0, 160)}`).join("\n"));
}

async function search_qa({ query, source, limit = 8 }, get) {
  const src = source === "국토부" ? "국토부 민원마당" : source === "주제별" ? "주제별 의견" : source;
  const rs = await searchQA(get, query, { source: src, limit });
  if (!rs.length) return text(`⚠ 「${query}」 질의회신이 없습니다.`);
  const warn = rs[0].rel < WEAK ? "⚠ 관련도가 낮습니다. 검색어를 바꿔 보십시오.\n\n" : "";
  return text(warn + rs.map((r) => qaLine(r.qa, query)).join("\n") + "\n\n전문은 get_qa(id)로 보십시오.");
}

async function get_qa({ id }, get) {
  const k = id.trim().replace(/^#/, "");
  const r = await getQA(get, k);
  if (!r) return text(`⚠ 질의회신 \`${id}\`가 없습니다.`);
  const old = /^(19|20[01]\d)/.test(r[5]) && Number(r[5].slice(0, 4)) < 2020 ? "\n※ 2020년 이전 회신 — 회신 당시 법령 기준입니다." : "";
  return text(`# ${r[2]}\n\`${r[0]}\` · ${r[1]} · ${r[4]} · ${r[5] || "-"} · 분야 ${r[3] || "-"}${old}\n\n## 질의\n${r[6] || "(원문에 질의 요약 없음)"}\n\n## 회신\n${r[7]}`);
}

async function list_cheatkey_sections({}, get) {
  const stages = DOCS.filter((d) => d.kind === "stage").map((d) => `- ${d.title}`).join("\n");
  const parts = {};
  for (const d of DOCS.filter((x) => x.kind === "book")) parts[d.path || "-"] = (parts[d.path || "-"] || 0) + 1;
  const boards = DOCS.filter((d) => d.kind === "board").map((d) => `${d.title}(\`${d.id}\`)`).join(" · ");
  const counts = Object.entries(META.counts).map(([k, v]) => `${KIND_LABEL[k] || (k === "qa" ? "질의회신" : k)} ${v}`).join(" · ");
  return text(`# 학교시설 치트키 목차\n사이트: https://seum8660.github.io/school_bible/\n\n## 자료 건수\n${counts}\n\n## 단계\n${stages}\n\n## 치트키 책\n${Object.entries(parts).map(([k, v]) => `- ${k} (${v})`).join("\n")}\n\n## 프로세스 보드\n${boards}`);
}

export const info = { name: "jeonnam-sisul-mcp", version: "1.0.0" };
export const tools = JSON.parse(TOOLS);
export const meta = META;
export const call = (name, a, get) => ({ ask_cheatkey, search_cheatkey, get_cheatkey_doc, get_workflow, find_tool, search_qa, get_qa, list_cheatkey_sections })[name](a, get);
