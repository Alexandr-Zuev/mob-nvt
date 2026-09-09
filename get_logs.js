const fs = require("fs");

const buf = fs.readFileSync("log.bin");
console.log("Size:", buf.length);
console.log("First 20 bytes hex:", buf.slice(0, 20).toString("hex"));

// Try reading as text
const text = buf.toString("utf8");
console.log("Text length:", text.length);
const lines = text.split("\n");
console.log("Lines:", lines.length);
const readable = lines.filter(l => l.match(/[a-zA-Z]/));
console.log("Readable lines:", readable.length);
if (readable.length > 0) {
  console.log("=== FIRST 100 READABLE LINES ===");
  console.log(readable.slice(0, 100).join("\n"));
  console.log("=== LAST 100 READABLE LINES ===");
  console.log(readable.slice(-100).join("\n"));
} else {
  console.log("No readable lines. Saving raw for inspection.");
  fs.writeFileSync("log_raw.bin", buf);
}
