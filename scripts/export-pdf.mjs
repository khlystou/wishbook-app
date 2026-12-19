import { access } from "node:fs/promises";
import { constants } from "node:fs";
import puppeteer from "puppeteer-core";

const input = [];
for await (const chunk of process.stdin) input.push(chunk);
const { url, path, executablePath } = JSON.parse(Buffer.concat(input).toString());

let stage = "chrome-path";
let browser;
try {
  await access(executablePath, constants.X_OK);
  stage = "chrome-launch";
  browser = await puppeteer.launch({ executablePath, headless: true, timeout: 15000 });

  stage = "page-open";
  const page = await browser.newPage();
  let renderStatus;
  page.on("response", (response) => {
    if (/^\/api\/(free-render|render)\//.test(new URL(response.url()).pathname)) {
      renderStatus = response.status();
    }
  });

  stage = "page-navigation";
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
  if (!response?.ok()) {
    stage = "page-http-" + (response?.status() ?? 0);
    throw new Error("Print page unavailable");
  }

  stage = "print-ready";
  try {
    await page.waitForSelector('[data-print-ready="true"]', { timeout: 15000 });
  } catch (error) {
    if (renderStatus >= 400) stage = "render-http-" + renderStatus;
    throw error;
  }

  stage = "print-assets";
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.querySelectorAll(".print-root img")).map((img) => img.decode()));
  });

  stage = "pdf-write";
  await page.pdf({ path, preferCSSPageSize: true, printBackground: true,
    displayHeaderFooter: false, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
} catch (error) {
  const message = error instanceof Error ? error.message : "";
  if (stage === "chrome-launch" && /sandbox/i.test(message)) stage = "chrome-sandbox";
  if (stage === "chrome-launch" && /error while loading shared libraries/i.test(message)) stage = "chrome-libraries";
  console.error("PDF_STAGE=" + stage);
  process.exitCode = 1;
} finally {
  await browser?.close();
}
