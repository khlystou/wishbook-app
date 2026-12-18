import puppeteer from "puppeteer-core";

const input = [];
for await (const chunk of process.stdin) input.push(chunk);
const { url, path, executablePath } = JSON.parse(Buffer.concat(input).toString());
const browser = await puppeteer.launch({ executablePath, headless: true });
try {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });
  await page.waitForSelector('[data-print-ready="true"]');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.querySelectorAll(".print-root img")).map((img) => img.decode()));
  });
  await page.pdf({ path, preferCSSPageSize: true, printBackground: true,
    displayHeaderFooter: false, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
} finally {
  await browser.close();
}
