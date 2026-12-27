// .txt는 글, .bin은 ArrayBuffer로 불러옵니다(Cloudflare의 Text, Data 모듈과 같은 동작). node --import ./test/loader.mjs …
import { registerHooks } from "node:module"; import { fileURLToPath } from "node:url";
registerHooks({ load(u, c, n) {
  const f = () => JSON.stringify(fileURLToPath(u)), m = (source) => ({ format: "module", shortCircuit: true, source: 'import fs from "node:fs";' + source });
  return u.endsWith(".txt") ? m(`export default fs.readFileSync(${f()},"utf8")`) : u.endsWith(".bin") ? m(`const b=fs.readFileSync(${f()});export default b.buffer.slice(b.byteOffset,b.byteOffset+b.length)`) : n(u, c);
} });
