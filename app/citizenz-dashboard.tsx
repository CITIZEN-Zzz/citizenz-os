"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Milestones = Record<string, boolean>;

type Project = {
  id: string;
  platform: string;
  title: string;
  date: string;
  stage: string;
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

type ArticleDetail = {
  project: Pick<
    Project,
    "id" | "platform" | "title" | "date" | "stage" | "sourceStatus" | "updatedAt" | "milestones"
  >;
  primaryDocumentId: string;
  documents: Array<{
    id: string;
    name: string;
    updatedAt: string;
    characterCount: number;
    content: string;
  }>;
  assets: Array<{ name: string; url: string; bytes: number }>;
  privacyNote: string;
};

type Topic = {
  platform: string;
  date: string;
  title: string;
  status: string;
};

type Snapshot = {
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

type View =
  | "overview"
  | "opportunities"
  | "pipeline"
  | "knowledge"
  | "skills"
  | "business"
  | "system"
  | "article";

const navigation: Array<{ id: Exclude<View, "article">; label: string; short: string }> = [
  { id: "overview", label: "总览", short: "OV" },
  { id: "opportunities", label: "机会与选题", short: "OP" },
  { id: "pipeline", label: "内容管线", short: "PL" },
  { id: "knowledge", label: "知识资产", short: "KA" },
  { id: "skills", label: "Skill 实验室", short: "SL" },
  { id: "business", label: "商业项目", short: "BZ" },
  { id: "system", label: "系统状态", short: "SY" },
];

const stageOrder = ["写作中", "待发布", "已发布", "待复盘"];

const stageCopy: Record<string, string> = {
  写作中: "继续完成正文与发布版",
  待发布: "确认链接、时间与平台",
  已发布: "进入数据采集周期",
  待复盘: "补充后台数据与结论",
};

function countByStage(projects: Project[], stage: string) {
  return projects.filter((project) => project.stage === stage).length;
}

function formatGeneratedAt(value: string) {
  return value.replace(/:\d{2} [+-]\d{2}:\d{2}$/, "");
}

function formatDuration(value: number) {
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)} 秒`;
}

function StatusBadge({ children }: { children: string }) {
  return (
    <span className={`status-badge status-${children}`}>{children}</span>
  );
}

function Metric({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="metric">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function EmptyState({ children }: { children: string }) {
  return <div className="empty-state">{children}</div>;
}

export function CitizenZDashboard({ snapshot }: { snapshot: Snapshot }) {
  const [view, setView] = useState<View>("overview");
  const [stageFilter, setStageFilter] = useState("全部");
  const [platformFilter, setPlatformFilter] = useState("全部");
  const [query, setQuery] = useState("");
  const [articleDetail, setArticleDetail] = useState<ArticleDetail | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [detailState, setDetailState] = useState<"idle" | "loading" | "error">("idle");

  const recentProjects = useMemo(
    () =>
      [...snapshot.projects]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 8),
    [snapshot.projects],
  );

  const filteredProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("zh-CN");
    return [...snapshot.projects]
      .filter(
        (project) => stageFilter === "全部" || project.stage === stageFilter,
      )
      .filter(
        (project) =>
          platformFilter === "全部" || project.platform === platformFilter,
      )
      .filter(
        (project) =>
          !normalizedQuery ||
          project.title.toLocaleLowerCase("zh-CN").includes(normalizedQuery) ||
          project.id.toLocaleLowerCase("zh-CN").includes(normalizedQuery),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [platformFilter, query, snapshot.projects, stageFilter]);

  const publishedCount = snapshot.projects.filter(
    (project) => project.stage === "已发布",
  ).length;
  const reviewCount = snapshot.projects.filter(
    (project) => project.stage === "待复盘",
  ).length;
  const knowledgeCount = snapshot.knowledgeSections.reduce(
    (sum, section) => sum + section.noteCount,
    0,
  );
  const imageCount = snapshot.projects.reduce(
    (sum, project) => sum + project.imageCount,
    0,
  );

  function openPipeline(stage = "全部") {
    setStageFilter(stage);
    setView("pipeline");
  }

  function openProject(projectId: string, addHistory = true) {
    setDetailState("loading");
    setArticleDetail(null);
    setActiveDocumentId("");
    setSelectedProjectId(projectId);
    setView("article");
    if (addHistory) {
      const url = new URL(window.location.href);
      url.searchParams.set("project", projectId);
      window.history.pushState({ projectId }, "", url);
    }
  }

  function closeProject(addHistory = true) {
    setSelectedProjectId(null);
    setArticleDetail(null);
    setActiveDocumentId("");
    setDetailState("idle");
    setView("pipeline");
    if (addHistory) {
      const url = new URL(window.location.href);
      url.searchParams.delete("project");
      window.history.pushState({}, "", url);
    }
  }

  useEffect(() => {
    const handlePopState = () => {
      const poppedProjectId = new URL(window.location.href).searchParams.get("project");
      if (poppedProjectId && snapshot.projects.some((project) => project.id === poppedProjectId)) {
        setDetailState("loading");
        setArticleDetail(null);
        setActiveDocumentId("");
        setSelectedProjectId(poppedProjectId);
        setView("article");
      } else {
        setSelectedProjectId(null);
        setArticleDetail(null);
        setView("pipeline");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [snapshot.projects]);

  useEffect(() => {
    if (!selectedProjectId) return;
    const controller = new AbortController();
    fetch(`/article-data/${selectedProjectId}.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Detail request failed: ${response.status}`);
        return response.json() as Promise<ArticleDetail>;
      })
      .then((detail) => {
        setArticleDetail(detail);
        setActiveDocumentId(detail.primaryDocumentId);
        setDetailState("idle");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setDetailState("error");
      });
    return () => controller.abort();
  }, [selectedProjectId]);

  const activeDocument = articleDetail?.documents.find(
    (document) => document.id === activeDocumentId,
  );

  return (
    <div className="os-shell">
      <aside className="sidebar">
        <button
          className="brand"
          type="button"
          onClick={() => setView("overview")}
          aria-label="返回总览"
        >
          <span className="brand-mark">CZ</span>
          <span>
            <strong>CitizenZ</strong>
            <small>OPERATING SYSTEM</small>
          </span>
        </button>

        <nav aria-label="主导航">
          {navigation.map((item) => (
            <button
              className={view === item.id ? "nav-item active" : "nav-item"}
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
            >
              <span>{item.short}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-note">
          <span>LOCAL SNAPSHOT</span>
          <strong>数据已脱敏</strong>
          <small>{formatGeneratedAt(snapshot.generatedAt)} 更新</small>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <span className="topbar-label">市民 Z 的个人工作流系统</span>
            <strong>{navigation.find((item) => item.id === view)?.label ?? "文章详情"}</strong>
          </div>
          <div className="system-health">
            <span aria-hidden="true" />
            快照正常
          </div>
        </header>

        {view === "overview" && (
          <section className="view overview-view">
            <div className="overview-head">
              <div>
                <p className="kicker">今日工作台</p>
                <h1>让每次工作，回到下一次循环。</h1>
              </div>
              <p>
                情报发现机会，内容获得流量，Skill 沉淀能力，市场反馈决定下一步。
              </p>
            </div>

            <div className="metric-strip" aria-label="工作流数据概览">
              <Metric value={snapshot.projects.length} label="内容项目" />
              <Metric value={publishedCount} label="已发布" />
              <Metric value={reviewCount} label="待复盘" />
              <Metric value={knowledgeCount} label="知识笔记" />
              <Metric value={imageCount} label="项目图片" />
            </div>

            <section className="pipeline-panel">
              <div className="section-heading">
                <div>
                  <h2>当前生产链路</h2>
                  <p>点击阶段，进入对应项目列表。</p>
                </div>
                <button type="button" onClick={() => openPipeline()}>
                  查看全部项目
                </button>
              </div>
              <div className="pipeline-flow">
                <button
                  type="button"
                  className="pipeline-step opportunity"
                  onClick={() => setView("opportunities")}
                >
                  <span>机会池</span>
                  <strong>{snapshot.topics.length}</strong>
                  <small>已记录选题</small>
                </button>
                {stageOrder.map((stage) => (
                  <button
                    type="button"
                    className={`pipeline-step stage-${stage}`}
                    key={stage}
                    onClick={() => openPipeline(stage)}
                  >
                    <span>{stage}</span>
                    <strong>{countByStage(snapshot.projects, stage)}</strong>
                    <small>{stageCopy[stage]}</small>
                  </button>
                ))}
              </div>
            </section>

            <div className="overview-grid">
              <section className="project-ledger">
                <div className="section-heading compact">
                  <div>
                    <h2>最近推进</h2>
                    <p>按本机项目更新时间排序。</p>
                  </div>
                </div>
                <div className="ledger-table">
                  {recentProjects.map((project) => (
                    <button
                      type="button"
                      className="ledger-row"
                      key={project.id}
                      onClick={() => openProject(project.id)}
                    >
                      <span className="project-code">{project.id}</span>
                      <span className="project-title">{project.title}</span>
                      <StatusBadge>{project.stage}</StatusBadge>
                      <time>{project.updatedAt.slice(5)}</time>
                    </button>
                  ))}
                </div>
              </section>

              <aside className="attention-panel">
                <p className="kicker">需要处理</p>
                <h2>{reviewCount} 个项目等待复盘</h2>
                <p>
                  当前发布记录大多还没有真实阅读、收藏、咨询和成交数据。
                </p>
                <button type="button" onClick={() => openPipeline("待复盘")}>
                  打开复盘队列
                </button>
                <dl>
                  <div>
                    <dt>待发布</dt>
                    <dd>{countByStage(snapshot.projects, "待发布")}</dd>
                  </div>
                  <div>
                    <dt>商业项目</dt>
                    <dd>{snapshot.business.length}</dd>
                  </div>
                  <div>
                    <dt>实时数据</dt>
                    <dd>未接入</dd>
                  </div>
                </dl>
              </aside>
            </div>
          </section>
        )}

        {view === "opportunities" && (
          <section className="view">
            <div className="page-intro">
              <p className="kicker">机会与选题</p>
              <h1>先判断值不值得做。</h1>
              <p>初版读取公众号和小红书选题池，只展示标题、平台和状态。</p>
            </div>
            <div className="topic-summary">
              <Metric value={snapshot.topics.length} label="选题记录" />
              <Metric
                value={snapshot.topics.filter((topic) => topic.platform === "公众号").length}
                label="公众号"
              />
              <Metric
                value={snapshot.topics.filter((topic) => topic.platform === "小红书").length}
                label="小红书"
              />
              <Metric value="未接入" label="实时情报流" />
            </div>
            <div className="topic-board">
              {snapshot.topics.map((topic, index) => (
                <article className="topic-row" key={`${topic.platform}-${topic.date}-${index}`}>
                  <span className="topic-index">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <span className="platform-label">{topic.platform}</span>
                    <h2>{topic.title}</h2>
                  </div>
                  <span className="topic-status">{topic.status}</span>
                  <time>{topic.date}</time>
                </article>
              ))}
            </div>
          </section>
        )}

        {view === "pipeline" && (
          <section className="view">
            <div className="page-intro pipeline-intro">
              <div>
                <p className="kicker">内容管线</p>
                <h1>62 个真实项目，一条生产链。</h1>
              </div>
              <p>目录仍是事实来源。这里负责发现卡点、筛选状态和查看资产完整度。</p>
            </div>

            <div className="filters">
              <label className="search-field">
                <span>搜索</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="标题或项目编号"
                />
              </label>
              <div className="filter-group" aria-label="平台筛选">
                {['全部', '公众号', '小红书'].map((platform) => (
                  <button
                    type="button"
                    key={platform}
                    className={platformFilter === platform ? "selected" : ""}
                    onClick={() => setPlatformFilter(platform)}
                  >
                    {platform}
                  </button>
                ))}
              </div>
              <div className="filter-group" aria-label="状态筛选">
                {["全部", ...stageOrder].map((stage) => (
                  <button
                    type="button"
                    key={stage}
                    className={stageFilter === stage ? "selected" : ""}
                    onClick={() => setStageFilter(stage)}
                  >
                    {stage}
                  </button>
                ))}
              </div>
              <span className="result-count">{filteredProjects.length} 条结果</span>
            </div>

            {filteredProjects.length ? (
              <div className="project-table">
                <div className="project-table-head">
                  <span>项目</span>
                  <span>阶段</span>
                  <span>资产</span>
                  <span>更新</span>
                </div>
                {filteredProjects.map((project) => (
                  <button
                    type="button"
                    className="project-row"
                    key={project.id}
                    onClick={() => openProject(project.id)}
                    aria-label={`打开文章：${project.title}`}
                  >
                    <div className="project-identity">
                      <span>{project.id}</span>
                      <div>
                        <h2>{project.title}</h2>
                        <small>{project.platform} · {project.sourceStatus}</small>
                      </div>
                    </div>
                    <StatusBadge>{project.stage}</StatusBadge>
                    <div className="asset-counts">
                      <span>{project.documentCount} 阶段</span>
                      <span>{project.syncedImageCount} 图</span>
                    </div>
                    <time>{project.updatedAt}</time>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState>没有符合当前条件的项目。</EmptyState>
            )}
          </section>
        )}

        {view === "knowledge" && (
          <section className="view">
            <div className="page-intro">
              <p className="kicker">知识资产</p>
              <h1>长期认知，与具体产物分开。</h1>
              <p>这里只展示知识库分区和数量，不上传笔记正文与本机路径。</p>
            </div>
            <div className="knowledge-map">
              <div className="knowledge-core">
                <span>LLM WIKI</span>
                <strong>{knowledgeCount}</strong>
                <p>条长期知识笔记</p>
              </div>
              <div className="knowledge-sections">
                {snapshot.knowledgeSections.map((section) => (
                  <article key={section.name}>
                    <div>
                      <h2>{section.name}</h2>
                      <span>{section.updatedAt ? `${section.updatedAt} 更新` : "暂无内容"}</span>
                    </div>
                    <strong>{section.noteCount}</strong>
                  </article>
                ))}
              </div>
            </div>
            <div className="boundary-note">
              <strong>当前边界</strong>
              <p>
                网站负责索引、状态和关系。本地知识库继续负责保存可复用规则、来源与方法论。
              </p>
            </div>
          </section>
        )}

        {view === "skills" && (
          <section className="view">
            <div className="page-intro">
              <p className="kicker">Skill 实验室</p>
              <h1>把重复劳动，做成稳定能力。</h1>
              <p>当前快照只统计研发项目与产物数量，生命周期状态仍待补充结构化标记。</p>
            </div>
            <div className="lab-list">
              {snapshot.skills.map((skill, index) => (
                <article key={skill.name} className="lab-row">
                  <span className="lab-number">{String(index + 1).padStart(2, "0")}</span>
                  <div className="lab-name">
                    <h2>{skill.name}</h2>
                    <p>{skill.updatedAt} 更新</p>
                  </div>
                  <div className="lab-stats">
                    <span><strong>{skill.markdownCount}</strong> 文档</span>
                    <span><strong>{skill.imageCount}</strong> 图片</span>
                  </div>
                  <span className="lab-stage">{skill.stage}</span>
                </article>
              ))}
            </div>
            <div className="skill-lifecycle" aria-label="Skill 生命周期">
              {['idea', 'prototype', 'usable', 'candidate', 'promoted'].map((stage) => (
                <span key={stage}>{stage}</span>
              ))}
            </div>
          </section>
        )}

        {view === "business" && (
          <section className="view">
            <div className="page-intro">
              <p className="kicker">商业项目</p>
              <h1>能力只有被购买，才完成验证。</h1>
              <p>初版仅纳入项目名称与资产数量，不上传客户、报价沟通和成交明细。</p>
            </div>
            <div className="business-flow" aria-label="商业验证路径">
              <span>低价入口</span>
              <span>咨询</span>
              <span>付款</span>
              <span>交付</span>
              <span>复购</span>
            </div>
            <div className="business-grid">
              {snapshot.business.map((project) => (
                <article key={project.name}>
                  <span>验证中</span>
                  <h2>{project.name}</h2>
                  <dl>
                    <div><dt>文档</dt><dd>{project.markdownCount}</dd></div>
                    <div><dt>图片</dt><dd>{project.imageCount}</dd></div>
                    <div><dt>最近更新</dt><dd>{project.updatedAt.slice(0, 10)}</dd></div>
                  </dl>
                </article>
              ))}
              <aside>
                <p className="kicker">下一项真实数据</p>
                <strong>咨询 → 成交</strong>
                <p>目前缺少统一的咨询数量、成交金额和流失原因记录。</p>
              </aside>
            </div>
          </section>
        )}

        {view === "system" && (
          <section className="view">
            <div className="page-intro">
              <p className="kicker">系统状态</p>
              <h1>本机是事实来源，网站是可读快照。</h1>
              <p>增量同步只处理新增或变化的文章；默认更新本地，确认后再统一发布线上。</p>
            </div>
            <section className="sync-panel">
              <div className="sync-heading">
                <div>
                  <p className="kicker">LOCAL INCREMENTAL SYNC</p>
                  <h2>{snapshot.sync.status === "success" ? "最近同步完成" : "最近同步部分完成"}</h2>
                </div>
                <span className={`sync-state ${snapshot.sync.status}`}>
                  {snapshot.sync.status === "success" ? "正常" : "有失败项"}
                </span>
              </div>
              <div className="sync-metrics">
                <Metric value={`+${snapshot.sync.added}`} label="新增" />
                <Metric value={`~${snapshot.sync.updated}`} label="更新" />
                <Metric value={snapshot.sync.unchanged} label="未变化" />
                <Metric value={`-${snapshot.sync.removed}`} label="移除" />
                <Metric value={snapshot.sync.failed} label="失败" />
              </div>
              <footer className="sync-footer">
                <div>
                  <strong>一键更新</strong>
                  <span>双击项目目录中的“同步本机数据.cmd”，完成后刷新此页面。</span>
                </div>
                <div>
                  <strong>{formatDuration(snapshot.sync.durationMs)}</strong>
                  <span>{formatGeneratedAt(snapshot.generatedAt)} 完成</span>
                </div>
              </footer>
              {snapshot.sync.errors.length > 0 && (
                <div className="sync-errors">
                  {snapshot.sync.errors.map((error) => (
                    <p key={error.projectId}>
                      <strong>{error.projectId}</strong> {error.title}：{error.message}
                    </p>
                  ))}
                </div>
              )}
            </section>
            <div className="system-grid">
              <section>
                <h2>自动化计划</h2>
                <div className="automation-list">
                  {[
                    ["08:50", "AI / Agent 每日简报", "每日"],
                    ["09:00", "GitHub 项目与机会雷达", "每日"],
                    ["每 5 分钟", "官方公告监控", "持续"],
                    ["18:00", "AIHOT 晚间增量筛选", "每日"],
                  ].map(([time, name, cadence]) => (
                    <article key={name}>
                      <time>{time}</time>
                      <div><strong>{name}</strong><span>{cadence}</span></div>
                      <span className="connection-state">未接入</span>
                    </article>
                  ))}
                </div>
              </section>
              <section className="privacy-panel">
                <h2>快照隐私报告</h2>
                <div>
                  <strong>已纳入</strong>
                  <p>{snapshot.privacy.included.join("、")}</p>
                </div>
                <div>
                  <strong>已排除</strong>
                  <p>{snapshot.privacy.excluded.join("、")}</p>
                </div>
                <footer>
                  <span>模式</span>
                  <code>{snapshot.mode}</code>
                </footer>
              </section>
            </div>
          </section>
        )}

        {view === "article" && (
          <section className="view article-view">
            <button type="button" className="back-button" onClick={() => closeProject()}>
              ← 返回内容管线
            </button>

            {detailState === "loading" && (
              <div className="detail-message">正在读取文章详情…</div>
            )}

            {detailState === "error" && (
              <div className="detail-message error">
                <strong>详情读取失败</strong>
                <span>请重新生成本机快照后再试。</span>
              </div>
            )}

            {articleDetail && activeDocument && (
              <>
                <header className="article-header">
                  <div>
                    <div className="article-eyebrow">
                      <span>{articleDetail.project.id}</span>
                      <span>{articleDetail.project.platform}</span>
                      <StatusBadge>{articleDetail.project.stage}</StatusBadge>
                    </div>
                    <h1>{articleDetail.project.title}</h1>
                    <p>{articleDetail.project.sourceStatus}</p>
                  </div>
                  <dl className="article-summary">
                    <div><dt>创建日期</dt><dd>{articleDetail.project.date || "未标注"}</dd></div>
                    <div><dt>阶段文档</dt><dd>{articleDetail.documents.length}</dd></div>
                    <div><dt>同步图片</dt><dd>{articleDetail.assets.length}</dd></div>
                    <div><dt>最近更新</dt><dd>{articleDetail.project.updatedAt}</dd></div>
                  </dl>
                </header>

                <div className="document-tabs" role="tablist" aria-label="文章阶段文件">
                  {articleDetail.documents.map((document) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeDocumentId === document.id}
                      className={activeDocumentId === document.id ? "active" : ""}
                      key={document.id}
                      onClick={() => setActiveDocumentId(document.id)}
                    >
                      <span>{document.name.slice(0, 2)}</span>
                      {document.name.replace(/^\d{2}-/, "")}
                    </button>
                  ))}
                </div>

                <div className="article-layout">
                  <article className="article-paper">
                    <header>
                      <div>
                        <span>当前文件</span>
                        <strong>{activeDocument.name}</strong>
                      </div>
                      <div>
                        <span>{activeDocument.characterCount.toLocaleString("zh-CN")} 字符</span>
                        <time>{activeDocument.updatedAt}</time>
                      </div>
                    </header>
                    <div className="markdown-body">
                      {/* Generated article assets are already local and do not need a remote image loader. */}
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          a: ({ children, ...props }) => (
                            <a {...props} target="_blank" rel="noreferrer">
                              {children}
                            </a>
                          ),
                          img: ({ alt, ...props }) => (
                            // The snapshot only emits local, allow-listed article asset URLs.
                            <img {...props} alt={alt ?? "文章配图"} loading="lazy" />
                          ),
                        }}
                      >
                        {activeDocument.content}
                      </ReactMarkdown>
                    </div>
                  </article>

                  <aside className="article-sidecar">
                    <section>
                      <span className="kicker">工作流进度</span>
                      <ol className="milestone-list">
                        {Object.entries(articleDetail.project.milestones).map(([stage, done]) => (
                          <li className={done ? "done" : ""} key={stage}>
                            <span>{done ? "✓" : stage}</span>
                            {[
                              "选题",
                              "素材",
                              "配图",
                              "草稿",
                              "发布版",
                              "发布记录",
                              "复盘",
                            ][Number(stage)]}
                          </li>
                        ))}
                      </ol>
                    </section>

                    <section className="privacy-callout">
                      <span className="kicker">PRIVATE SNAPSHOT</span>
                      <p>{articleDetail.privacyNote}</p>
                    </section>

                    {articleDetail.assets.length > 0 && (
                      <section>
                        <div className="sidecar-heading">
                          <strong>同步图片</strong>
                          <span>{articleDetail.assets.length}</span>
                        </div>
                        <div className="asset-gallery">
                          {articleDetail.assets.map((asset) => (
                            <a href={asset.url} target="_blank" rel="noreferrer" key={asset.url}>
                              {/* The export script guarantees these are local article assets. */}
                              <img src={asset.url} alt={asset.name} loading="lazy" />
                              <span>{asset.name}</span>
                            </a>
                          ))}
                        </div>
                      </section>
                    )}
                  </aside>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
