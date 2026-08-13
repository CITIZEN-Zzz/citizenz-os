export type Milestones = Record<string, boolean>;

export const stageOrder = ["写作中", "待发布", "已发布", "待复盘"] as const;

export type ProjectStage = (typeof stageOrder)[number];
export type Platform = "公众号" | "小红书";

export type Project = {
  id: string;
  platform: Platform;
  title: string;
  date: string;
  stage: ProjectStage;
  sourceStatus: string;
  updatedAt: string;
  markdownCount: number;
  imageCount: number;
  milestones: Milestones;
  detailAvailable: boolean;
  documentCount: number;
  syncedImageCount: number;
  coverUrl: string;
};

export type ArticleDocument = {
  id: string;
  name: string;
  updatedAt: string;
  characterCount: number;
  content: string;
};

export type ArticleAsset = {
  name: string;
  url: string;
  bytes: number;
};

export type ArticleDetail = {
  project: Pick<
    Project,
    "id" | "platform" | "title" | "date" | "stage" | "sourceStatus" | "updatedAt" | "milestones"
  >;
  primaryDocumentId: string;
  documents: ArticleDocument[];
  assets: ArticleAsset[];
  privacyNote: string;
};

export type Topic = {
  platform: Platform;
  date: string;
  title: string;
  status: string;
};

export type Snapshot = {
  generatedAt: string;
  mode: string;
  sync: {
    status: "success" | "partial";
    strategy: "incremental" | "full";
    durationMs: number;
    added: number;
    updated: number;
    unchanged: number;
    removed: number;
    failed: number;
    errors: Array<{ projectId: string; title: string; message: string }>;
  };
  privacy: { included: string[]; excluded: string[] };
  projects: Project[];
  topics: Topic[];
  knowledgeSections: Array<{
    name: string;
    noteCount: number;
    updatedAt: string;
  }>;
  skills: Array<{
    name: string;
    stage: string;
    markdownCount: number;
    imageCount: number;
    updatedAt: string;
  }>;
  business: Array<{
    name: string;
    markdownCount: number;
    imageCount: number;
    updatedAt: string;
  }>;
};

export type View =
  | "overview"
  | "opportunities"
  | "pipeline"
  | "knowledge"
  | "skills"
  | "business"
  | "system"
  | "article";

export const navigation: Array<{
  id: Exclude<View, "article">;
  label: string;
  short: string;
}> = [
  { id: "overview", label: "总览", short: "OV" },
  { id: "opportunities", label: "机会与选题", short: "OP" },
  { id: "pipeline", label: "内容管线", short: "PL" },
  { id: "knowledge", label: "知识资产", short: "KA" },
  { id: "skills", label: "Skill 实验室", short: "SL" },
  { id: "business", label: "商业项目", short: "BZ" },
  { id: "system", label: "系统状态", short: "SY" },
];

export const stageCopy: Record<ProjectStage, string> = {
  写作中: "继续完成正文与发布版",
  待发布: "确认链接、时间与平台",
  已发布: "进入数据采集周期",
  待复盘: "补充后台数据与结论",
};

export type DetailState = "idle" | "loading" | "error" | "empty";
