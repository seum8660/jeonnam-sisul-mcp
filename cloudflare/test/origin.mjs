// 원래 서버(index.js, server.js)를 SDK 없이 불러 도구 설명과 답을 꺼냅니다. 비교와 도구 목록 만들기에 씁니다.
import fs from "fs"; import path from "path"; import { pathToFileURL } from "url";
const N = (s, req = true) => ({ s, req, min(n) { return N({ ...s, minimum: n }, req); }, max(n) { return N({ ...s, maximum: n }, req); }, int() { return N({ ...s, type: "integer" }, req); }, optional() { return N(s, false); }, describe(d) { return N({ ...s, description: d }, req); } });
const z = { string: () => N({ type: "string" }), number: () => N({ type: "number" }), enum: (v) => N({ type: "string", enum: v }) };
export async function origin(file, tmp) {
  const dir = path.dirname(file), T = {};
  globalThis.__m = { z, T };
  let s = fs.readFileSync(file, "utf8").replace(/^import express.*$|^import \{ (McpServer|StreamableHTTPServerTransport|StdioServerTransport|z) \}.*$/gm, "");
  s = s.replace(/^import fs from "fs";/m, 'import fs from "fs";');
  const cut = Math.max(s.indexOf("// HTTP 서버 ("), s.indexOf("// ── 실행")); if (cut < 0) throw new Error("자를 자리를 찾지 못했습니다"); s = s.slice(0, cut);
  s = `const {z,T}=globalThis.__m;class McpServer{registerTool(n,d,f){T[n]={d,f}}}\n${s}\ncreateServer();\n`;
  const out = path.join(dir, `.__${path.basename(file, ".js")}.mjs`); fs.writeFileSync(out, s);
  try { await import(pathToFileURL(out).href); } finally { fs.rmSync(out); }
  const tools = Object.entries(T).map(([name, { d }]) => { const e = Object.entries(d.inputSchema), r = e.filter(([, v]) => v.req).map(([k]) => k); return { name, title: d.title, description: d.description, inputSchema: { type: "object", properties: Object.fromEntries(e.map(([k, v]) => [k, v.s])), ...(r.length ? { required: r } : {}) }, annotations: { title: d.title, readOnlyHint: true, openWorldHint: false } }; });
  return { tools, call: async (n, a) => (await T[n].f(a)).content[0].text };
}
