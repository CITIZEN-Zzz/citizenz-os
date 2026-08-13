import { useMemo } from "react";
import type { Platform, Project, ProjectStage } from "../dashboard-types";
import { stageOrder } from "../dashboard-types";
import { HighlightText, StatusBadge } from "./dashboard-ui";

type PipelineFilter<T extends string> = T | "全部";

type PipelineViewProps = {
  projects: Project[];
  query: string;
  stageFilter: PipelineFilter<ProjectStage>;
  platformFilter: PipelineFilter<Platform>;
  onQueryChange: (value: string) => void;
  onStageFilterChange: (value: PipelineFilter<ProjectStage>) => void;
  onPlatformFilterChange: (value: PipelineFilter<Platform>) => void;
  onClearFilters: () => void;
  onOpenProject: (projectId: string) => void;
};

const platformFilters: Array<PipelineFilter<Platform>> = ["全部", "公众号", "小红书"];

export function PipelineView({
  projects,
  query,
  stageFilter,
  platformFilter,
  onQueryChange,
  onStageFilterChange,
  onPlatformFilterChange,
  onClearFilters,
  onOpenProject,
}: PipelineViewProps) {
  const filteredProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("zh-CN");
    return [...projects]
      .filter((project) => stageFilter === "全部" || project.stage === stageFilter)
      .filter((project) => platformFilter === "全部" || project.platform === platformFilter)
      .filter(
        (project) =>
          !normalizedQuery ||
          project.title.toLocaleLowerCase("zh-CN").includes(normalizedQuery) ||
          project.id.toLocaleLowerCase("zh-CN").includes(normalizedQuery),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [platformFilter, projects, query, stageFilter]);

  const hasFilters =
    Boolean(query.trim()) || stageFilter !== "全部" || platformFilter !== "全部";

  return (
    <section className="view">
      <div className="page-intro pipeline-intro">
        <div>
          <p className="kicker">内容管线</p>
          <h1>{projects.length} 个真实项目，一条生产链。</h1>
        </div>
        <p>目录仍是事实来源。这里负责发现卡点、筛选状态和查看资产完整度。</p>
      </div>

      <div className="filters">
        <label className="search-field">
          <span>搜索</span>
          <input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="标题或项目编号"
          />
        </label>
        <div className="filter-group" aria-label="平台筛选">
          {platformFilters.map((platform) => (
            <button
              type="button"
              key={platform}
              className={platformFilter === platform ? "selected" : ""}
              aria-pressed={platformFilter === platform}
              onClick={() => onPlatformFilterChange(platform)}
            >
              {platform}
            </button>
          ))}
        </div>
        <div className="filter-group" aria-label="状态筛选">
          {(["全部", ...stageOrder] as Array<PipelineFilter<ProjectStage>>).map((stage) => (
            <button
              type="button"
              key={stage}
              className={stageFilter === stage ? "selected" : ""}
              aria-pressed={stageFilter === stage}
              onClick={() => onStageFilterChange(stage)}
            >
              {stage}
            </button>
          ))}
        </div>
        {hasFilters && (
          <button className="clear-filters" type="button" onClick={onClearFilters}>
            清除筛选
          </button>
        )}
        <span className="result-count" aria-live="polite">
          {hasFilters
            ? `已筛选 ${filteredProjects.length} / ${projects.length}`
            : `${filteredProjects.length} 条结果`}
        </span>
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
              onClick={() => onOpenProject(project.id)}
              aria-label={`打开文章：${project.title}`}
            >
              <div className="project-identity">
                <span className="project-meta">
                  <HighlightText text={project.id} query={query} />
                  <i aria-hidden="true">·</i>
                  {project.platform}
                </span>
                <div>
                  <h2>
                    <HighlightText text={project.title} query={query} />
                  </h2>
                  <small>{project.sourceStatus}</small>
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
        <div className="empty-state">
          <strong>没有符合当前条件的项目</strong>
          <span>换一个关键词，或恢复全部平台和状态。</span>
          <button type="button" onClick={onClearFilters}>清除筛选</button>
        </div>
      )}
    </section>
  );
}
