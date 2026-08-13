"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { ArticleView } from "./components/article-view";
import { Metric } from "./components/dashboard-ui";
import { OverviewView } from "./components/overview-view";
import { PipelineView } from "./components/pipeline-view";
import { navigation } from "./dashboard-types";
import {
  SIDEBAR_MAX_WIDTH,
  useSidebarResize,
} from "./use-sidebar-resize";
import type {
  ArticleDetail,
  DetailState,
  Platform,
  ProjectStage,
  Snapshot,
  View,
} from "./dashboard-types";

function formatGeneratedAt(value: string) {
  return value.replace(/:\d{2} [+-]\d{2}:\d{2}$/, "");
}

function formatDuration(value: number) {
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)} 秒`;
}

export function CitizenZDashboard({ snapshot }: { snapshot: Snapshot }) {
  const [view, setView] = useState<View>("overview");
  const [stageFilter, setStageFilter] = useState<ProjectStage | "全部">("全部");
  const [platformFilter, setPlatformFilter] = useState<Platform | "全部">("全部");
  const [query, setQuery] = useState("");
  const [articleDetail, setArticleDetail] = useState<ArticleDetail | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [detailState, setDetailState] = useState<DetailState>("idle");
  const [detailMessage, setDetailMessage] = useState("");
  const [detailRequestVersion, setDetailRequestVersion] = useState(0);
  const sidebar = useSidebarResize();

  const recentProjects = useMemo(
    () =>
      [...snapshot.projects]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 8),
    [snapshot.projects],
  );

  const knowledgeCount = snapshot.knowledgeSections.reduce(
    (sum, section) => sum + section.noteCount,
    0,
  );

  const clearArticleState = useCallback(() => {
    setSelectedProjectId(null);
    setArticleDetail(null);
    setActiveDocumentId("");
    setDetailState("idle");
    setDetailMessage("");
  }, []);

  const beginProject = useCallback((projectId: string) => {
    setDetailState("loading");
    setDetailMessage("");
    setArticleDetail(null);
    setActiveDocumentId("");
    setSelectedProjectId(projectId);
    setView("article");
  }, []);

  function removeProjectFromUrl() {
    const url = new URL(window.location.href);
    url.searchParams.delete("project");
    window.history.replaceState({}, "", url);
  }

  function navigateTo(nextView: Exclude<View, "article">) {
    if (selectedProjectId || new URL(window.location.href).searchParams.has("project")) {
      clearArticleState();
      removeProjectFromUrl();
    }
    setView(nextView);
  }

  function openPipeline(stage: ProjectStage | "全部" = "全部") {
    setQuery("");
    setStageFilter(stage);
    setPlatformFilter("全部");
    navigateTo("pipeline");
  }

  function clearFilters() {
    setQuery("");
    setStageFilter("全部");
    setPlatformFilter("全部");
  }

  function openProject(projectId: string) {
    beginProject(projectId);
    const url = new URL(window.location.href);
    url.searchParams.set("project", projectId);
    window.history.pushState({ projectId }, "", url);
  }

  function closeProject() {
    clearArticleState();
    setView("pipeline");
    removeProjectFromUrl();
  }

  function retryProject() {
    if (!selectedProjectId) return;
    setArticleDetail(null);
    setActiveDocumentId("");
    setDetailState("loading");
    setDetailMessage("");
    setDetailRequestVersion((version) => version + 1);
  }

  useEffect(() => {
    let isActive = true;
    const handlePopState = () => {
      const poppedProjectId = new URL(window.location.href).searchParams.get("project");
      if (poppedProjectId && snapshot.projects.some((project) => project.id === poppedProjectId)) {
        beginProject(poppedProjectId);
      } else {
        clearArticleState();
        setView("pipeline");
      }
    };
    const initialProjectId = new URL(window.location.href).searchParams.get("project");
    if (initialProjectId) {
      if (snapshot.projects.some((project) => project.id === initialProjectId)) {
        queueMicrotask(() => {
          if (isActive) beginProject(initialProjectId);
        });
      } else {
        const url = new URL(window.location.href);
        url.searchParams.delete("project");
        window.history.replaceState({}, "", url);
      }
    }
    window.addEventListener("popstate", handlePopState);
    return () => {
      isActive = false;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [beginProject, clearArticleState, snapshot.projects]);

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
        const primaryDocument =
          detail.documents.find((document) => document.id === detail.primaryDocumentId) ??
          detail.documents[0];
        if (!primaryDocument) {
          setDetailMessage("本机快照中没有可读取的阶段文档，请重新同步后再试。");
          setDetailState("empty");
          return;
        }
        setActiveDocumentId(primaryDocument.id);
        setDetailState("idle");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setDetailMessage("本地详情文件读取失败，请重新同步后再试。");
        setDetailState("error");
      });
    return () => controller.abort();
  }, [detailRequestVersion, selectedProjectId]);

  const shellClassName = [
    "os-shell",
    sidebar.collapsed ? "sidebar-collapsed" : "",
    sidebar.isResizing ? "is-sidebar-resizing" : "",
    !sidebar.collapsed && sidebar.width < 216 ? "sidebar-compact" : "",
  ].filter(Boolean).join(" ");
  const shellStyle = {
    "--sidebar-preferred-width": `${sidebar.width}px`,
  } as CSSProperties;

  return (
    <div className={shellClassName} style={shellStyle}>
      <aside className="sidebar" id="primary-sidebar">
        <button
          className="brand"
          type="button"
          onClick={() => navigateTo("overview")}
          aria-label="返回总览"
        >
          <span className="brand-mark">CZ</span>
          <span>
            <strong>CitizenZ</strong>
            <small>OPERATING SYSTEM</small>
          </span>
        </button>
        <div className="mobile-system-health" aria-label="快照正常">
          <span aria-hidden="true" />
          快照正常
        </div>

        <nav aria-label="主导航">
          {navigation.map((item) => (
            <button
              className={view === item.id ? "nav-item active" : "nav-item"}
              key={item.id}
              type="button"
              title={item.label}
              aria-current={view === item.id ? "page" : undefined}
              onClick={() => navigateTo(item.id)}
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

      <div
        className="sidebar-resizer"
        role="slider"
        tabIndex={0}
        aria-label="调整侧栏宽度"
        aria-controls="primary-sidebar"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={SIDEBAR_MAX_WIDTH}
        aria-valuenow={sidebar.collapsed ? 0 : sidebar.width}
        aria-valuetext={sidebar.collapsed ? "侧栏已收起" : `${sidebar.width} 像素`}
        title="拖动调整侧栏；向左拖过阈值可收起"
        onPointerDown={sidebar.handlePointerDown}
        onPointerMove={sidebar.handlePointerMove}
        onPointerUp={sidebar.handlePointerUp}
        onPointerCancel={sidebar.handlePointerCancel}
        onKeyDown={sidebar.handleKeyDown}
      />

      <main className="workspace">
        <header className="topbar">
          <div>
            {sidebar.collapsed && (
              <button
                className="sidebar-restore"
                type="button"
                aria-label="展开侧栏"
                aria-controls="primary-sidebar"
                onClick={sidebar.expand}
              >
                <span className="sidebar-restore-mark" aria-hidden="true">CZ</span>
                <span className="sidebar-restore-arrow" aria-hidden="true" />
              </button>
            )}
            <span className="topbar-label">市民 Z 的个人工作流系统</span>
            <strong>{navigation.find((item) => item.id === view)?.label ?? "文章详情"}</strong>
          </div>
          <div className="system-health">
            <span aria-hidden="true" />
            快照正常
          </div>
        </header>

        {view === "overview" && (
          <OverviewView
            snapshot={snapshot}
            recentProjects={recentProjects}
            onOpenPipeline={openPipeline}
            onOpenProject={openProject}
            onOpenOpportunities={() => navigateTo("opportunities")}
          />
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
          <PipelineView
            projects={snapshot.projects}
            query={query}
            stageFilter={stageFilter}
            platformFilter={platformFilter}
            onQueryChange={setQuery}
            onStageFilterChange={setStageFilter}
            onPlatformFilterChange={setPlatformFilter}
            onClearFilters={clearFilters}
            onOpenProject={openProject}
          />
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
                  <strong>自动更新</strong>
                  <span>运行“自动同步本机数据.cmd”后，本机文件变化会自动写入网站快照。</span>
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
          <ArticleView
            detail={articleDetail}
            activeDocumentId={activeDocumentId}
            detailState={detailState}
            detailMessage={detailMessage}
            onBack={closeProject}
            onRetry={retryProject}
            onDocumentChange={setActiveDocumentId}
          />
        )}
      </main>
    </div>
  );
}
