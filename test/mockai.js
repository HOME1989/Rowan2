const http = require("http");
http.createServer((req, res) => { let b = ""; req.on("data", c => b += c); req.on("end", () => {
  const j = JSON.parse(b || "{}"); const p = j.messages[0].content.find(c => c.type === "text").text; global.last = { key: req.headers["x-api-key"], model: j.model, n: j.messages[0].content.length };
  const out = /valid JSON only/.test(p) ? '```json\n[{"criterion":"Accuracy","points":10,"description":""}]\n```' : "Class,\n\nThis is a streamed test message.\n\nDr. White";
  res.writeHead(200, { "content-type": "text/event-stream" });
  const parts = out.match(/[\s\S]{1,12}/g);
  res.write('event: message_start\ndata: {"type":"message_start"}\n\n');
  for (const t of parts) res.write("event: content_block_delta\ndata: " + JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: t } }) + "\n\n");
  res.end('data: {"type":"message_stop"}\n\n'); require("fs").writeFileSync("/tmp/mockai.last", JSON.stringify(global.last));
}); }).listen(4010);
