import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(scriptDirectory, "..");
const forceFullSync = process.argv.includes("--full");
const outputArgument = process.argv.slice(2).find((argument) => !argument.startsWith("--"));
const outputPath = resolve(
  workspaceRoot,
  outputArgument ?? "app/data/snapshot.json",
);
const detailDirectory = resolve(workspaceRoot, "public/article-data");
const assetDirectory = resolve(workspaceRoot, "public/article-assets");
const cachePath = resolve(workspaceRoot, "work/snapshot-cache.json");
const stagingDirectory = resolve(workspaceRoot, "work/snapshot-staging");
const syncStartedAt = Date.now();

const roots = {
  knowledge: "D:/llm-wiki/wiki",
  wechat: "D:/AgentCorps/hermes/writing/公众号/文章",
  wechatTopics: "D:/AgentCorps/hermes/writing/公众号/选题池.md",
  xiaohongshu: "D:/AgentCorps/hermes/writing/小红书/笔记",
  xiaohongshuTopics: "D:/AgentCorps/hermes/writing/小红书/选题池.md",
  skills: "D:/AgentCorps/hermes/skills-lab",
  business: "D:/AgentCorps/hermes/business",
};

const ignoredDirectories = new Set([
  ".git",
  ".obsidian",
  ".trash",
  "archive",
  "build",
  "dist",
  "node_modules",
  "temp",
]);
const imageExtensions = new Set([".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const maxImagesPerProject = 18;
const maxImageBytes = 3 * 1024 * 1024;

function listFiles(root, { direct = false } = {}) {
  if (!existsSync(root)) return [];

  const files = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!direct && !ignoredDirectories.has(entry.name.toLowerCase())) {
        files.push(...listFiles(join(root, entry.name)));
      }
      continue;
    }
    if (entry.isFile()) files.push(join(root, entry.name));
  }
  return files;
}

function listDirectories(root) {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(root, entry.name))
    .sort((a, b) => basename(a).localeCompare(basename(b), "zh-CN"));
}

function formatDate(date, includeTime = true) {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return includeTime
    ? `${value.year}-${value.month}-${value.day} ${value.hour}:${value.minute}`
    : `${value.year}-${value.month}-${value.day}`;
}

function redactContent(content) {
  return content
    .replace(/\b[A-Za-z]:\\[^\r\n`]+/g, "[本机路径已隐藏]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,})\b/g, "[密钥已隐藏]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/gi, "Bearer [令牌已隐藏]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[令牌已隐藏]")
    .replace(
      /^(\s*(?:[-*]\s*)?(?:api[_ -]?key|access[_ -]?token|refresh[_ -]?token|secret|password|密码|密钥|令牌)\s*[:：=]\s*)(.+)$/gim,
      "$1[已脱敏]",
    )
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[邮箱已隐藏]")
    .replace(/\b1[3-9]\d{9}\b/g, "[手机号已隐藏]");
}

function getStatus(stageFiles) {
  const preferredNames = [
    "06-发布复盘.md",
    "05-已发布记录.md",
    "04-已发布记录.md",
    "04-可直接发布版.md",
    "03-可直接发布版.md",
    "03-草稿.md",
  ];
  const filesByName = new Map(stageFiles.map((file) => [basename(file), file]));

  for (const name of preferredNames) {
    const path = filesByName.get(name);
    if (!path) continue;
    const match = readFileSync(path, "utf8").match(/^\s*[-*]?\s*(?:当前)?状态\s*[:：]\s*(.+?)\s*$/m);
    if (match) return match[1].replace(/^\*+|\*+$/g, "").trim();
  }
  return "未标注";
}

function getStage(stageFiles, status) {
  const highestStage = stageFiles.reduce((current, file) => {
    const match = basename(file).match(/^0([0-6])-/);
    return match ? Math.max(current, Number(match[1])) : current;
  }, -1);

  if (/已发布|已发表|已发/.test(status)) return "已发布";
  if (/待发布/.test(status)) return "待发布";
  if (/图片.*待|待确认|待审校/.test(status)) return "视觉制作";
  if (highestStage >= 5) return "待复盘";
  if (highestStage === 4) return "待发布";
  if (highestStage === 3) return "写作中";
  if (highestStage === 2) return "视觉制作";
  if (highestStage === 1) return "研究中";
  if (highestStage === 0) return "已立项";
  return "未归档";
}

function findPrimaryDocument(documents) {
  const priorities = ["可直接发布版", "发布版", "草稿", "素材与拆解", "选题卡"];
  for (const priority of priorities) {
    const document = documents.find((item) => item.name.includes(priority));
    if (document) return document.id;
  }
  return documents[0]?.id ?? "";
}

function imageBasename(value) {
  const cleanValue = value
    .trim()
    .replace(/^<|>$/g, "")
    .split(/[?#]/, 1)[0]
    .replaceAll("\\", "/");
  try {
    return basename(decodeURIComponent(cleanValue)).toLowerCase();
  } catch {
    return basename(cleanValue).toLowerCase();
  }
}

function getMentionedImages(content) {
  const results = new Set();
  const pattern = /[^\s"'`()<>｜|]+?\.(?:gif|jpe?g|png|webp)/giu;
  for (const match of content.matchAll(pattern)) {
    const name = imageBasename(match[0]);
    if (name) results.add(name);
  }
  return results;
}

function rewriteImages(content, urlsByName) {
  let rewritten = content.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g,
    (match, alt, source) => {
      const url = urlsByName.get(imageBasename(source));
      return url ? `![${alt}](${url})` : match;
    },
  );

  rewritten = rewritten.replace(
    /【插图：([^｜|】]+\.(?:gif|jpe?g|png|webp))(?:[｜|]([^】]+))?】/giu,
    (match, source, caption) => {
      const url = urlsByName.get(imageBasename(source));
      if (!url) return match;
      return `![${(caption || basename(source)).trim()}](${url})`;
    },
  );

  return rewritten;
}

function assertGeneratedDirectory(
  target,
  expectedName,
  allowedParent = resolve(workspaceRoot, "public"),
) {
  const pathFromPublic = relative(allowedParent, target);
  if (
    basename(target) !== expectedName ||
    pathFromPublic.startsWith("..") ||
    isAbsolute(pathFromPublic)
  ) {
    throw new Error(`Refusing to reset unexpected generated directory: ${target}`);
  }
}

function resetGeneratedDirectory(target, expectedName, allowedParent = resolve(workspaceRoot, "public")) {
  assertGeneratedDirectory(target, expectedName, allowedParent);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
}

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function createFingerprint(projectDirectory, files) {
  const hash = createHash("sha256");
  for (const file of [...files].sort((a, b) => a.localeCompare(b, "zh-CN"))) {
    const stats = statSync(file);
    hash.update(relative(projectDirectory, file).replaceAll("\\", "/"));
    hash.update(`:${stats.size}:${Math.trunc(stats.mtimeMs)}\n`);
  }
  return hash.digest("hex");
}

function getExistingDetailSummary(projectId) {
  const detail = readJson(join(detailDirectory, `${projectId}.json`), null);
  if (!detail) return null;
  return {
    detailAvailable: Array.isArray(detail.documents) && detail.documents.length > 0,
    documentCount: Array.isArray(detail.documents) ? detail.documents.length : 0,
    syncedImageCount: Array.isArray(detail.assets) ? detail.assets.length : 0,
    coverUrl: detail.assets?.[0]?.url ?? "",
  };
}

function assertProjectId(projectId) {
  if (!/^(?:GZH|XHS)-\d{3,}$/u.test(projectId)) {
    throw new Error(`Unexpected project id: ${projectId}`);
  }
}

function removeProjectOutputs(projectId) {
  assertProjectId(projectId);
  rmSync(join(detailDirectory, `${projectId}.json`), { force: true });
  rmSync(join(assetDirectory, projectId), { recursive: true, force: true });
}

const previousSnapshot = readJson(outputPath, { projects: [] });
const previousCache = readJson(cachePath, { version: 0, projects: {} });
const previousCacheProjects = previousCache.projects ?? {};
const nextCacheProjects = {};
const seenProjectIds = new Set();
const previousProjectsById = new Map(
  (previousSnapshot.projects ?? []).map((project) => [project.id, project]),
);
const previousProjectsBySourceKey = new Map(
  (previousSnapshot.projects ?? []).map((project) => [
    `${project.platform}:${project.date ? `${project.date}-` : ""}${project.title}`,
    project,
  ]),
);
const syncResult = {
  added: 0,
  updated: 0,
  unchanged: 0,
  removed: 0,
  failed: 0,
  errors: [],
};

const nextProjectNumber = { GZH: 1, XHS: 1 };
for (const project of previousSnapshot.projects ?? []) {
  const match = project.id?.match(/^(GZH|XHS)-(\d+)$/u);
  if (match) nextProjectNumber[match[1]] = Math.max(nextProjectNumber[match[1]], Number(match[2]) + 1);
}
for (const cachedProject of Object.values(previousCacheProjects)) {
  const match = cachedProject.projectId?.match(/^(GZH|XHS)-(\d+)$/u);
  if (match) nextProjectNumber[match[1]] = Math.max(nextProjectNumber[match[1]], Number(match[2]) + 1);
}

function allocateProjectId(sourceKey, prefix) {
  const cachedId = previousCacheProjects[sourceKey]?.projectId;
  if (cachedId) return cachedId;
  const existingId = previousProjectsBySourceKey.get(sourceKey)?.id;
  if (existingId) return existingId;
  const projectId = `${prefix}-${String(nextProjectNumber[prefix]).padStart(3, "0")}`;
  nextProjectNumber[prefix] += 1;
  return projectId;
}

async function createProjectDetail(project, projectDirectory, rawDocuments) {
  const allImages = listFiles(projectDirectory)
    .filter((file) => imageExtensions.has(extname(file).toLowerCase()))
    .filter((file) => statSync(file).size <= maxImageBytes)
    .sort((a, b) => a.length - b.length || a.localeCompare(b, "zh-CN"));
  const imagesByName = new Map();
  for (const file of allImages) {
    const key = basename(file).toLowerCase();
    if (!imagesByName.has(key)) imagesByName.set(key, file);
  }

  const mentionedNames = new Set();
  for (const document of rawDocuments) {
    for (const name of getMentionedImages(document.rawContent)) mentionedNames.add(name);
  }

  const selectedImages = [];
  for (const name of mentionedNames) {
    const file = imagesByName.get(name);
    if (file && !selectedImages.includes(file)) selectedImages.push(file);
  }

  if (selectedImages.length === 0) {
    const cover = allImages.find((file) => /(?:cover|封面|^01[-_])/iu.test(basename(file)));
    if (cover) selectedImages.push(cover);
  }

  assertProjectId(project.id);
  const stagedAssetRoot = join(stagingDirectory, "article-assets");
  const stagedDetailRoot = join(stagingDirectory, "article-data");
  const projectAssetDirectory = join(assetDirectory, project.id);
  const stagedProjectAssetDirectory = join(stagedAssetRoot, project.id);
  rmSync(stagedProjectAssetDirectory, { recursive: true, force: true });
  mkdirSync(stagedProjectAssetDirectory, { recursive: true });
  mkdirSync(stagedDetailRoot, { recursive: true });
  const assets = [];
  for (const [index, source] of selectedImages.slice(0, maxImagesPerProject).entries()) {
    const outputName = `asset-${String(index + 1).padStart(2, "0")}.webp`;
    const outputFile = join(stagedProjectAssetDirectory, outputName);
    await sharp(source, { animated: false })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78, effort: 4, smartSubsample: true })
      .toFile(outputFile);
    assets.push({
      name: basename(source),
      url: `/article-assets/${project.id}/${outputName}`,
      bytes: statSync(outputFile).size,
    });
  }

  const urlsByName = new Map(assets.map((asset) => [asset.name.toLowerCase(), asset.url]));
  const documents = rawDocuments.map(({ rawContent, ...document }) => ({
    ...document,
    content: rewriteImages(redactContent(rawContent), urlsByName),
  }));
  const primaryDocumentId = findPrimaryDocument(documents);
  const detail = {
    project: {
      id: project.id,
      platform: project.platform,
      title: project.title,
      date: project.date,
      stage: project.stage,
      sourceStatus: project.sourceStatus,
      updatedAt: project.updatedAt,
      milestones: project.milestones,
    },
    primaryDocumentId,
    documents,
    assets,
    privacyNote: "这是本机阶段文档的脱敏副本；绝对路径、邮箱、手机号与常见密钥格式已隐藏。",
  };
  const stagedDetailPath = join(stagedDetailRoot, `${project.id}.json`);
  const detailPath = join(detailDirectory, `${project.id}.json`);
  writeFileSync(stagedDetailPath, JSON.stringify(detail), "utf8");

  // Replace generated output only after every document and image was processed successfully.
  rmSync(projectAssetDirectory, { recursive: true, force: true });
  renameSync(stagedProjectAssetDirectory, projectAssetDirectory);
  rmSync(detailPath, { force: true });
  renameSync(stagedDetailPath, detailPath);

  return {
    detailAvailable: documents.length > 0,
    documentCount: documents.length,
    syncedImageCount: assets.length,
    coverUrl: assets[0]?.url ?? "",
  };
}

async function getProjects(root, platform, prefix) {
  const projects = [];
  const directories = listDirectories(root);
  for (const projectDirectory of directories) {
    const directFiles = listFiles(projectDirectory, { direct: true });
    const safeFiles = listFiles(projectDirectory);
    const stageFiles = directFiles
      .filter((file) => /^0[0-6]-.*\.md$/iu.test(basename(file)))
      .sort((a, b) => basename(a).localeCompare(basename(b), "zh-CN"));
    const sourceStatus = getStatus(stageFiles);
    const folderName = basename(projectDirectory);
    const sourceKey = `${platform}:${folderName}`;
    const dateMatch = folderName.match(/^(\d{4}-\d{2}-\d{2})-/);
    const projectId = allocateProjectId(sourceKey, prefix);
    seenProjectIds.add(projectId);
    const milestones = Object.fromEntries(
      Array.from({ length: 7 }, (_, stage) => {
        const key = String(stage).padStart(2, "0");
        return [key, directFiles.some((file) => basename(file).startsWith(`${key}-`))];
      }),
    );
    const project = {
      id: projectId,
      platform,
      title: folderName.replace(/^\d{4}-\d{2}-\d{2}-/, ""),
      date: dateMatch?.[1] ?? "",
      stage: getStage(stageFiles, sourceStatus),
      sourceStatus,
      updatedAt: formatDate(statSync(projectDirectory).mtime),
      markdownCount: safeFiles.filter((file) => extname(file).toLowerCase() === ".md").length,
      imageCount: safeFiles.filter((file) => imageExtensions.has(extname(file).toLowerCase())).length,
      milestones,
    };
    const fingerprint = createFingerprint(projectDirectory, safeFiles);
    const rawDocuments = stageFiles.map((file, documentIndex) => {
      const rawContent = readFileSync(file, "utf8");
      return {
        id: `${project.id}-DOC-${String(documentIndex + 1).padStart(2, "0")}`,
        name: basename(file, ".md"),
        updatedAt: formatDate(statSync(file).mtime),
        characterCount: rawContent.length,
        rawContent,
      };
    });
    const cachedProject = previousCacheProjects[sourceKey];
    const previousProject = previousProjectsById.get(projectId);
    const existingDetail = getExistingDetailSummary(projectId);
    const canSeedCache =
      !forceFullSync && previousCache.version !== 1 && previousProject && existingDetail;
    const canReuse =
      !forceFullSync && existingDetail &&
      ((cachedProject && cachedProject.fingerprint === fingerprint) || canSeedCache);

    let detailSummary;
    let cacheFingerprint = fingerprint;
    let successful = true;
    if (canReuse) {
      detailSummary = existingDetail;
      syncResult.unchanged += 1;
    } else {
      try {
        detailSummary = await createProjectDetail(project, projectDirectory, rawDocuments);
        if (previousProject || cachedProject) syncResult.updated += 1;
        else syncResult.added += 1;
      } catch (error) {
        successful = false;
        syncResult.failed += 1;
        syncResult.errors.push({
          projectId,
          title: project.title,
          message: error instanceof Error ? error.message : String(error),
        });
        detailSummary = existingDetail ?? {
          detailAvailable: false,
          documentCount: 0,
          syncedImageCount: 0,
          coverUrl: "",
        };
        cacheFingerprint = cachedProject?.fingerprint ?? "";
      }
    }

    const projectSummary = { ...project, ...detailSummary };
    projects.push(projectSummary);
    if (successful || cachedProject) {
      nextCacheProjects[sourceKey] = {
        projectId,
        fingerprint: cacheFingerprint,
        updatedAt: project.updatedAt,
      };
    }
  }
  return projects;
}

function getTopicPool(path, platform) {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8");
  const pattern = /^##\s+(?<date>\d{4}-\d{2}-\d{2})[｜|]\s*(?<title>.+?)\r?\n(?<body>.*?)(?=^##\s+\d{4}-\d{2}-\d{2}[｜|]|\s*$)/gmsu;
  return [...text.matchAll(pattern)].map((match) => {
    const status = match.groups.body.match(/^\s*[-*]\s*(?:当前)?状态\s*[:：]\s*(.+?)\s*$/m);
    return {
      platform,
      date: match.groups.date,
      title: match.groups.title.trim(),
      status: status?.[1].replace(/^\*+|\*+$/g, "").trim() ?? "未标注",
    };
  });
}

function getKnowledgeSections(root) {
  return listDirectories(root).map((section) => {
    const notes = listFiles(section).filter((file) => extname(file).toLowerCase() === ".md");
    const latestNote = notes.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
    return {
      name: basename(section),
      noteCount: notes.length,
      updatedAt: latestNote ? formatDate(statSync(latestNote).mtime) : "",
    };
  });
}

function getLabProjects(root) {
  return listDirectories(root)
    .filter((directory) => ![".obsidian", "releases"].includes(basename(directory)))
    .map((directory) => {
      const files = listFiles(directory);
      const readme = join(directory, "README.md");
      let stage = "未标注";
      if (existsSync(readme)) {
        const match = readFileSync(readme, "utf8").match(
          /(?:当前阶段|阶段)\s*[:：]\s*`?(idea|prototype|usable|candidate|promoted|archived)`?/i,
        );
        if (match) stage = match[1].toLowerCase();
      }
      const latestFile = files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
      return {
        name: basename(directory),
        stage,
        markdownCount: files.filter((file) => extname(file).toLowerCase() === ".md").length,
        imageCount: files.filter((file) => imageExtensions.has(extname(file).toLowerCase())).length,
        updatedAt: formatDate(latestFile ? statSync(latestFile).mtime : statSync(directory).mtime),
      };
    });
}

function getBusinessProjects(root) {
  return listDirectories(root)
    .filter((directory) => basename(directory) !== ".obsidian")
    .map((directory) => {
      const files = listFiles(directory);
      const latestFile = files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
      return {
        name: basename(directory),
        markdownCount: files.filter((file) => extname(file).toLowerCase() === ".md").length,
        imageCount: files.filter((file) => imageExtensions.has(extname(file).toLowerCase())).length,
        updatedAt: formatDate(latestFile ? statSync(latestFile).mtime : statSync(directory).mtime),
      };
    });
}

mkdirSync(detailDirectory, { recursive: true });
mkdirSync(assetDirectory, { recursive: true });
mkdirSync(dirname(cachePath), { recursive: true });
resetGeneratedDirectory(stagingDirectory, "snapshot-staging", resolve(workspaceRoot, "work"));

const projects = [
  ...(await getProjects(roots.wechat, "公众号", "GZH")),
  ...(await getProjects(roots.xiaohongshu, "小红书", "XHS")),
];

const previousProjectIds = new Set([
  ...(previousSnapshot.projects ?? []).map((project) => project.id),
  ...Object.values(previousCacheProjects).map((project) => project.projectId),
]);
for (const projectId of previousProjectIds) {
  if (!projectId || seenProjectIds.has(projectId)) continue;
  removeProjectOutputs(projectId);
  syncResult.removed += 1;
}

const generatedAt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
  dateStyle: "short",
  timeStyle: "medium",
}).format(new Date()) + " +08:00";

const snapshot = {
  generatedAt,
  mode: "local-private-content-snapshot",
  sync: {
    status: syncResult.failed > 0 ? "partial" : "success",
    strategy: forceFullSync ? "full" : "incremental",
    durationMs: Date.now() - syncStartedAt,
    added: syncResult.added,
    updated: syncResult.updated,
    unchanged: syncResult.unchanged,
    removed: syncResult.removed,
    failed: syncResult.failed,
    errors: syncResult.errors,
  },
  privacy: {
    included: [
      "项目名称与阶段",
      "选题状态",
      "文章阶段文件（脱敏副本）",
      "正文引用图片",
      "知识库分区统计",
    ],
    excluded: ["本机绝对路径", "客户信息", "账号配置", "Token 和密钥", "网络配置"],
  },
  projects,
  topics: [
    ...getTopicPool(roots.wechatTopics, "公众号"),
    ...getTopicPool(roots.xiaohongshuTopics, "小红书"),
  ],
  knowledgeSections: getKnowledgeSections(roots.knowledge),
  skills: getLabProjects(roots.skills),
  business: getBusinessProjects(roots.business),
};

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, JSON.stringify(snapshot, null, 2), "utf8");
writeFileSync(
  cachePath,
  JSON.stringify(
    {
      version: 1,
      generatedAt,
      projects: nextCacheProjects,
    },
    null,
    2,
  ),
  "utf8",
);
rmSync(stagingDirectory, { recursive: true, force: true });

const syncedImages = projects.reduce((sum, project) => sum + project.syncedImageCount, 0);
console.log(`CitizenZ OS snapshot written: ${outputPath}`);
console.log(`Projects: ${projects.length}`);
console.log(`Detail documents: ${projects.reduce((sum, project) => sum + project.documentCount, 0)}`);
console.log(`Synced images: ${syncedImages}`);
console.log(
  `Changes: +${syncResult.added} ~${syncResult.updated} =${syncResult.unchanged} -${syncResult.removed} !${syncResult.failed}`,
);
