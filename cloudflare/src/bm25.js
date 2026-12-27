// 한글 두 글자 조각 BM25 검색. 색인은 미리 만들어 둔 숫자 배열이라 풀어 읽는 시간이 들지 않습니다.
// ── 토큰화: 질문 어미 제거 → 한글은 2글자 조각, 영문·숫자는 단어
const ENDINGS = /(인가요|인지요|일까요|할까요|하나요|되나요|있나요|없나요|맞나요|건가요|가요|나요|까요|해요|돼요|어요|아요|에요|예요|해줘|알려줘|알려주세요|보여줘|정리해줘|찾아줘|해주세요|해야\s*해|하면|이면|인데|은요|는요|이야)$/;
const STOP = new Set(["어떻게", "무엇", "뭐야", "뭔가", "언제", "어디", "누가", "있어", "하는", "에서", "으로", "치트키", "관련", "대해", "대한", "궁금", "알고", "싶어"]);

export function tokenize(text) {
  const out = [];
  const words = String(text || "").toLowerCase().replace(/[^0-9a-z가-힣\s]/g, " ").split(/\s+/);
  for (let w of words) {
    if (!w) continue;
    w = w.replace(ENDINGS, "");
    if (!w || STOP.has(w)) continue;
    if (/^[0-9a-z]+$/.test(w)) { out.push(w); continue; }
    if (w.length === 1) { out.push(w); continue; }
    for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2));
  }
  return out;
}

// 질의어 주변 발췌
export function snippet(text, query, len = 220) {
  const t = String(text || "").replace(/\s+/g, " ");
  const toks = tokenize(query).filter((x) => x.length >= 2);
  let pos = -1;
  for (const k of toks) { pos = t.indexOf(k); if (pos >= 0) break; }
  const start = Math.max(0, pos < 0 ? 0 : pos - 60);
  return (start > 0 ? "…" : "") + t.slice(start, start + len) + (start + len < t.length ? "…" : "");
}

export function hash(t) { // 낱말을 64비트 번호로
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + 0x9e37), 0x85ebca6b); b ^= b >>> 13; }
  return [a >>> 0, b >>> 0];
}
export const BUCKETS = 128;
// 조각 파일: [낱말 수, (h1, h2, 시작, 개수)…] 다음에 (문서 번호, 횟수) 두 글자씩
export function lookup(buf, base, [a, b]) {
  const h = new Uint32Array(buf, base, 1)[0], T = new Uint32Array(buf, base + 4, h * 4); let l = 0, r = h - 1;
  while (l <= r) { const m = (l + r) >> 1, x = T[m * 4], y = T[m * 4 + 1]; if (x === a && y === b) return new Uint16Array(buf, base + 4 + h * 16 + T[m * 4 + 2] * 4, T[m * 4 + 3] * 2); if (x < a || (x === a && y < b)) l = m + 1; else r = m - 1; }
  return null;
}
// posts: 질문 낱말 차례대로의 목록, norm: 문서 길이 보정값
export function rank(posts, norm, filter, limit) {
  const N = norm.length, k1 = 1.2, score = new Float64Array(N), order = []; let max = 0;
  for (const p of posts) {
    if (!p) continue;
    const df = p.length / 2, idf = Math.log(1 + (N - df + 0.5) / (df + 0.5)); max += idf * (k1 + 1);
    for (let j = 0; j < p.length; j += 2) { const i = p[j], tf = p[j + 1]; if (filter && !filter(i)) continue; if (score[i] === 0) order.push(i); score[i] += idf * (tf * (k1 + 1)) / (tf + norm[i]); }
  }
  const top = []; // 점수 높은 차례, 같으면 먼저 나온 차례
  for (const i of order) { const s = score[i]; if (top.length === limit && s <= top[limit - 1].score) continue; let j = top.length; while (j > 0 && top[j - 1].score < s) j--; top.splice(j, 0, { i, score: s }); if (top.length > limit) top.pop(); }
  return top.map((r) => ({ ...r, rel: r.score / (max || 1) }));
}
