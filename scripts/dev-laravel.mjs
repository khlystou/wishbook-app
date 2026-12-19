import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const backend = path.resolve(".");
const herd = path.join(homedir(), ".config/herd/bin/php85/php.exe");
const php = process.env.PHP_BINARY || (process.platform === "win32" && existsSync(herd) ? herd : "php");
const temporary = path.join(backend, "storage/app/tmp");
mkdirSync(temporary, { recursive: true });
const router = path.join(backend, "vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php");
const children = [8000, 8001].map((port) => spawn(php, [
  "-d", "sys_temp_dir=" + temporary, "-S", "127.0.0.1:" + port, router,
], { cwd: path.join(backend, "public"), stdio: "inherit" }));
children.push(spawn(php, [
  "-d", "sys_temp_dir=" + temporary, "artisan", "queue:work", "database", "--queue=pdf", "--timeout=90", "--tries=2",
], { cwd: backend, stdio: "inherit" }));
const stop = () => children.forEach((child) => child.kill());
for (const child of children) {
  child.on("error", (error) => { console.error(error.message); stop(); process.exitCode = 1; });
  child.on("exit", (code) => { if (code) { stop(); process.exitCode = code; } });
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
console.log("Мастер желаний: http://127.0.0.1:8000");
