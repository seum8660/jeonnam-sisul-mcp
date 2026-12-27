// 표준품셈 MCP: 찾는 글은 서버가 켜질 때 한 번만 준비하고, 항목 본문은 필요할 때 한 개씩 읽습니다.
import HAY from "../data/pumsem/hay.txt";
import META from "../data/pumsem/items.txt";
import TOOLS from "../data/pumsem/tools.txt";
import TOC from "../data/pumsem/toc.txt";
const ITEMS = JSON.parse(META), TOCS = JSON.parse(TOC);
const START = new Uint32Array(ITEMS.length + 1); // 글 전체에서 항목마다 시작하는 자리
{ let p = 0; for (let i = 0; i < ITEMS.length; i++) { START[i] = p; p = HAY.indexOf("\n", p) + 1; } START[ITEMS.length] = HAY.length + 1; }
const at = (pos) => { let a = 0, b = ITEMS.length; while (b - a > 1) { const m = (a + b) >> 1; if (START[m] <= pos) a = m; else b = m; } return a; };

export const info = { name: "표준품셈", version: "1.3.0" };
export const tools = JSON.parse(TOOLS);
export const count = ITEMS.length;

function search({ query, bumun, limit }) {
  const toks = [...new Set(query.trim().split(/\s+/).filter(Boolean).map((t) => t.toLowerCase()))].sort((a, b) => b.length - a.length), max = limit ?? 15, out = [];
  if (!toks.length) for (let i = 0; i < ITEMS.length && out.length < max; i++) { if (!bumun || ITEMS[i][0] === bumun) out.push(i); }
  else { // 가장 긴 낱말이 나오는 항목만 골라 나머지 낱말을 확인합니다
    let p = 0;
    while (out.length < max && (p = HAY.indexOf(toks[0], p)) >= 0) {
      const i = at(p), s = START[i], e = START[i + 1] - 1;
      if (!bumun || ITEMS[i][0] === bumun) { const t = toks.length > 1 ? HAY.slice(s, e) : ""; if (toks.slice(1).every((x) => t.includes(x))) out.push(i); }
      p = e + 1;
    }
  }
  if (!out.length) return `"${query}"에 해당하는 표준품셈 항목을 찾을 수 없습니다.`;
  const list = out.map((i) => { const [b, cn, ct, sc, st, ic, it, pg] = ITEMS[i]; return `- [${ic}] ${it} (${b} ${cn}장 ${ct} > ${sc} ${st}, 원문 p.${pg})`; }).join("\n");
  return `총 ${out.length}건 검색됨 (상위 ${max}건 이내)\n\n${list}\n\n※ 상세 내용(표 포함)은 get_pyojunpumsem_item 도구에 항목코드(와 부문)를 입력하여 조회하시기 바랍니다.`;
}
async function item({ item_code, bumun }, get) {
  const code = item_code.trim(), m = []; ITEMS.forEach((x, i) => { if (x[5] === code && (!bumun || x[0] === bumun)) m.push(i); });
  if (!m.length) return `항목코드 "${item_code}"를 찾을 수 없습니다. search_pyojunpumsem 도구로 먼저 항목코드를 확인하시기 바랍니다.`;
  if (m.length > 1) return `항목코드 "${code}"가 여러 부문에 존재합니다. bumun 옵션으로 부문을 지정해 다시 조회하시기 바랍니다.\n\n${m.map((i) => { const [b, cn, ct, sc, st, ic, it] = ITEMS[i]; return `- ${b}: [${ic}] ${it} (${cn}장 ${ct} > ${sc} ${st})`; }).join("\n")}`;
  return (await get(`pumsem/item/${m[0]}.txt`)).text();
}
function toc({ bumun }) { return bumun ? TOCS[bumun] ?? `■ ${bumun}` : Object.values(TOCS).join("\n"); }
function section({ bumun, chapter_no, section_no }) {
  const c = chapter_no.trim(), s = section_no && section_no.trim(), r = ITEMS.filter((x) => x[0] === bumun && x[1] === c && (!s || x[3] === s));
  if (!r.length) return "해당 범위에 항목이 없습니다. list_pyojunpumsem_chapters로 목차를 먼저 확인하시기 바랍니다.";
  return `총 ${r.length}개 항목\n\n${r.map(([, , , sc, st, ic, it, pg]) => `[${ic}] ${it}  (${sc} ${st}, p.${pg})`).join("\n")}`;
}
export const call = (name, a, get) => ({ search_pyojunpumsem: search, get_pyojunpumsem_item: item, list_pyojunpumsem_chapters: toc, list_pyojunpumsem_items_in_section: section })[name](a, get);
