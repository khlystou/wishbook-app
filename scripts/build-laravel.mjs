import { cpSync, readdirSync } from "node:fs";
for (const entry of readdirSync("out")) {
  cpSync("out/" + entry, "backend/public/" + entry, { recursive: true });
}
for (const page of ["about", "reviews", "faq"]) {
  cpSync(`out/${page}.html`, `backend/public/${page}/index.html`);
}
console.log("Frontend copied to Laravel public.");
