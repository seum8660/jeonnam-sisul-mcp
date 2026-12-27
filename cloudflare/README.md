# claudemin MCP 서버 (Cloudflare 무료 요금제용)

전남시설과 표준품셈을 한 Worker에서 돌립니다. 실행할 때 바깥 꾸러미를 쓰지 않습니다. `data/`와 `assets/`는 만들어지는 폴더라 저장소에 두지 않습니다.

```
node build-cheatkey.mjs ..              전남시설 자료 만들기
node build-pumsem.mjs <pumsem 폴더>     표준품셈 자료 만들기
npm test -- <pumsem 폴더>               원래 서버와 답 비교, MCP 규약 시험
npx wrangler deploy                     올리기
```

주소: `https://mcp.claudemin.com/jeonnam/mcp`, `https://mcp.claudemin.com/pumsem/mcp`
