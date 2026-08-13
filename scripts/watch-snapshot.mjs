import { existsSync, watch } from "node:fs";
import { spawn } from "node:child_process";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { snapshotWatchSources } from "./snapshot-config.mjs";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(scriptDirectory, "..");
const exportScript = resolve(scriptDirectory, "export-snapshot.mjs");
const debounceMs = 900;
const ignoredSegments = new Set([
  ".git",
  ".obsidian",
  ".trash",
  "archive",
  "build",
  "dist",
  "node_modules",
  "temp",
]);

const watchers = [];
const pendingSources = new Set();
let debounceTimer;
let activeSync;
let syncQueued = false;
let shuttingDown = false;

function formatTime() {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
}

function isIgnoredPath(filename) {
  if (!filename) return false;
  return String(filename)
    .replaceAll("\\", "/")
    .split("/")
    .some((segment) => ignoredSegments.has(segment.toLowerCase()));
}

function runSnapshot(reason) {
  if (activeSync) {
    syncQueued = true;
    return;
  }

  console.log(`\n[${formatTime()}] 开始同步：${reason}`);
  activeSync = spawn(process.execPath, [exportScript], {
    cwd: workspaceRoot,
    stdio: "inherit",
    windowsHide: true,
  });

  activeSync.once("error", (error) => {
    console.error(`[${formatTime()}] 无法启动同步：${error.message}`);
  });

  activeSync.once("exit", (code, signal) => {
    activeSync = undefined;
    if (shuttingDown) return;

    if (signal) console.warn(`[${formatTime()}] 同步已中止：${signal}`);
    else if (code === 0) console.log(`[${formatTime()}] 同步完成，网站快照已更新。`);
    else console.error(`[${formatTime()}] 同步失败，退出码：${code ?? "未知"}`);

    if (syncQueued) {
      syncQueued = false;
      runSnapshot("同步期间检测到新的文件变化");
    }
  });
}

function flushChanges() {
  debounceTimer = undefined;
  if (pendingSources.size === 0) return;
  const reason = [...pendingSources].join("、");
  pendingSources.clear();
  runSnapshot(reason);
}

function scheduleSync(label) {
  pendingSources.add(label);
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(flushChanges, debounceMs);
}

function watchDirectory(source) {
  if (!existsSync(source.path)) {
    console.warn(`跳过不存在的数据源：${source.label}（${source.path}）`);
    return;
  }

  const watcher = watch(source.path, { recursive: true }, (_eventType, filename) => {
    if (!isIgnoredPath(filename)) scheduleSync(source.label);
  });
  watcher.on("error", (error) => {
    console.error(`监听 ${source.label} 失败：${error.message}`);
  });
  watchers.push(watcher);
}

function watchFile(source) {
  const parentDirectory = dirname(source.path);
  if (!existsSync(parentDirectory)) {
    console.warn(`跳过不存在的数据源：${source.label}（${source.path}）`);
    return;
  }

  const targetName = basename(source.path).toLowerCase();
  const watcher = watch(parentDirectory, (_eventType, filename) => {
    if (filename && basename(String(filename)).toLowerCase() === targetName) {
      scheduleSync(source.label);
    }
  });
  watcher.on("error", (error) => {
    console.error(`监听 ${source.label} 失败：${error.message}`);
  });
  watchers.push(watcher);
}

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (debounceTimer) clearTimeout(debounceTimer);
  for (const watcher of watchers) watcher.close();

  if (activeSync) {
    activeSync.once("exit", () => process.exit(0));
    activeSync.kill(signal === "SIGTERM" ? "SIGTERM" : "SIGINT");
    setTimeout(() => process.exit(0), 1500).unref();
  } else {
    process.exit(0);
  }
}

for (const source of snapshotWatchSources) {
  if (source.type === "file") watchFile(source);
  else watchDirectory(source);
}

console.log("CitizenZ OS 本机自动同步已启动。");
console.log(`正在监听 ${watchers.length} 个数据源；连续保存会在 ${debounceMs} ms 后合并同步。`);
console.log("保持此窗口开启；按 Ctrl+C 停止。\n");
console.log("数据源：");
for (const source of snapshotWatchSources) {
  if (existsSync(source.type === "file" ? dirname(source.path) : source.path)) {
    console.log(`- ${source.label}：${relative(workspaceRoot, source.path) || source.path}`);
  }
}

runSnapshot("启动时更新");

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
