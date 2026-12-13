// Stands in for both AI companies during tests.
const http = require("http"); const fs = require("fs");
http.createServer((req, res) => { let b = ""; req.on("data", c => b += c); req.on("end", () => {
  const j = JSON.parse(b || "{}"); const openai = req.url.includes("chat/completions");
  const key = openai ? String(req.headers.authorization || "").replace("Bearer ", "") : req.headers["x-api-key"];
  if (key.includes("bad")){ res.writeHead(401, { "content-type": "application/json" }); return res.end('{"error":"bad key"}'); }
  const c = j.messages[0].content; const p = c.find(x => x.type === "text").text;
  fs.writeFileSync("/tmp/mockai.last", JSON.stringify({ key, model: j.model, who: openai ? "openai" : "claude", parts: c.length }));
  const out = /valid JSON only/.test(p) ? '```json\n[{"criterion":"Accuracy","points":10,"description":""}]\n```' : /single word/.test(p) ? "ready" : "Class,\n\nThis is a streamed test message from " + (openai ? "ChatGPT" : "Claude") + ".\n\nDr. White";
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const t of out.match(/[\s\S]{1,12}/g)) res.write("data: " + JSON.stringify(openai ? { choices: [{ delta: { content: t } }] } : { type: "content_block_delta", delta: { type: "text_delta", text: t } }) + "\n\n");
  res.end(openai ? "data: [DONE]\n\n" : 'data: {"type":"message_stop"}\n\n');
}); }).listen(4010);
