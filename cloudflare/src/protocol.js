// MCP(Streamable HTTP, 상태 없음)를 바깥 꾸러미 없이 처리합니다. 도구 설명은 원래 서버와 같습니다.
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id, authorization" };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", ...CORS } });
const fail = (id, code, message, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);

// 입력 확인: 빠진 값, 형식, 고를 수 있는 값, 범위
export function check(schema, args) {
  if (args === null || typeof args !== "object" || Array.isArray(args)) return "arguments는 객체여야 합니다";
  for (const k of schema.required || []) if (args[k] === undefined) return `'${k}' 값이 필요합니다`;
  for (const [k, v] of Object.entries(args)) {
    const p = schema.properties?.[k]; if (!p || v === undefined) continue;
    if (p.type === "string" && typeof v !== "string") return `'${k}'는 글자여야 합니다`;
    if (p.type === "string" && v.length > 2000) return `'${k}'가 너무 깁니다`;
    if (p.type === "integer" && !Number.isInteger(v)) return `'${k}'는 정수여야 합니다`;
    if (p.enum && !p.enum.includes(v)) return `'${k}'는 다음 가운데 하나여야 합니다: ${p.enum.join(", ")}`;
    if (p.minimum !== undefined && v < p.minimum) return `'${k}'는 ${p.minimum} 이상이어야 합니다`;
    if (p.maximum !== undefined && v > p.maximum) return `'${k}'는 ${p.maximum} 이하여야 합니다`;
  }
  return null;
}

export async function mcp(req, { info, tools, call }) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail(null, -32000, "Method not allowed.", 405);
  if (Number(req.headers.get("content-length") || 0) > 262144) return fail(null, -32600, "요청이 너무 큽니다", 413);
  let m; try { m = await req.json(); } catch { return fail(null, -32700, "Parse error", 400); }
  if (!m || Array.isArray(m) || m.jsonrpc !== "2.0") return fail(null, -32600, "Invalid Request", 400);
  if (m.id === undefined || m.method === undefined) return new Response(null, { status: 202, headers: CORS }); // 알림에는 답하지 않습니다
  const done = (result) => json({ jsonrpc: "2.0", id: m.id, result }), p = m.params || {};
  switch (m.method) {
    case "initialize": return done({ protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[1], capabilities: { tools: {} }, serverInfo: info });
    case "ping": return done({});
    case "tools/list": return done({ tools });
    case "tools/call": {
      const t = tools.find((x) => x.name === p.name);
      if (!t) return fail(m.id, -32602, `도구 '${p.name}'가 없습니다`);
      const args = p.arguments || {}, bad = check(t.inputSchema, args), say = (text, isError) => done({ content: [{ type: "text", text }], ...(isError ? { isError } : {}) });
      if (bad) return say(`입력을 확인해 주세요. ${bad}`, true);
      try { return say(await call(p.name, args)); } catch (e) { console.error(p.name, e); return say("자료를 읽는 중 오류가 났습니다. 잠시 뒤 다시 시도해 주세요.", true); }
    }
  }
  return fail(m.id, -32601, "Method not found");
}
