// 입구: /pumsem/mcp 표준품셈, /jeonnam/mcp 전남시설. 자료 파일은 밖에서 바로 열 수 없습니다.
import * as pumsem from "./pumsem.js";
import * as cheatkey from "./cheatkey.js";
import { mcp } from "./protocol.js";
const SERVERS = { "/pumsem/mcp": pumsem, "/jeonnam/mcp": cheatkey };
export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname.replace(/\/+$/, ""), s = SERVERS[p];
    if (p === "") return Response.json({ ok: true, servers: { pumsem: { path: "/pumsem/mcp", items: pumsem.count }, jeonnam: { path: "/jeonnam/mcp", ...cheatkey.meta } } });
    if (!s) return new Response("Not found", { status: 404 });
    const get = async (path) => { const r = await env.ASSETS.fetch(new Request("https://assets.local/" + path)); if (!r.ok) throw new Error(`${path} ${r.status}`); return r; };
    return mcp(req, { info: s.info, tools: s.tools, call: (n, a) => s.call(n, a, get) });
  },
};
