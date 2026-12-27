// 입구까지 묶어 MCP 규약을 시험합니다
import fs from "fs"; const W = (await import("../src/worker.js")).default;
const env = { ASSETS: { fetch: async (r) => { const f = "assets" + new URL(r.url).pathname; return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response("", { status: 404 }); } } };
const go = (p, o) => W.fetch(new Request("https://x" + p, o), env), rpc = async (p, method, params, id = 1) => { const r = await go(p, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: id ?? undefined, method, params }) }); return [r.status, await r.text()]; };
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? "OK " : "NG ", n); };
for (const [p, tool, args, has] of [["/pumsem/mcp", "search_pyojunpumsem", { query: "거푸집" }, "건 검색됨"], ["/jeonnam/mcp", "ask_cheatkey", { question: "준공검사 서류" }, "질의회신"]]) {
  let [s, b] = await rpc(p, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }); b = JSON.parse(b); ok(p + " 연결", s === 200 && b.result.protocolVersion === "2025-06-18" && b.result.serverInfo.name);
  ok(p + " 알림 202", (await rpc(p, "notifications/initialized", undefined, null))[0] === 202);
  const l = JSON.parse((await rpc(p, "tools/list", {}))[1]).result.tools; ok(p + " 도구 " + l.length, l.every((t) => t.inputSchema.type === "object" && t.description));
  ok(p + " 부르기", JSON.parse((await rpc(p, "tools/call", { name: tool, arguments: args }))[1]).result.content[0].text.includes(has));
  const e = JSON.parse((await rpc(p, "tools/call", { name: tool, arguments: {} }))[1]).result; ok(p + " 빠진 값 안내", e.isError && /필요합니다/.test(e.content[0].text));
  ok(p + " 없는 도구", JSON.parse((await rpc(p, "tools/call", { name: "x" }))[1]).error.code === -32602); ok(p + " 없는 명령", JSON.parse((await rpc(p, "a/b"))[1]).error.code === -32601); ok(p + " ping", (await rpc(p, "ping"))[1].includes('"result":{}'));
  ok(p + " GET 405", (await go(p)).status === 405); ok(p + " 잘못된 글 400", (await go(p, { method: "POST", body: "{" })).status === 400);
}
ok("첫 주소", (await (await go("/")).json()).ok); ok("자료 직접 열기 막힘", (await go("/pumsem/item/0.txt")).status === 404); console.log("실패", bad);
if (bad) process.exit(1);
