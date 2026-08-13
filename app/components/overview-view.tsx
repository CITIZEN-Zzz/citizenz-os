import type { Project, ProjectStage, Snapshot } from "../dashboard-types";
import { stageCopy, stageOrder } from "../dashboard-types";
import { Metric, StatusBadge } from "./dashboard-ui";

type OverviewViewProps = {
  snapshot: Snapshot;
  recentProjects: Project[];
  onOpenPipeline: (stage?: ProjectStage | "全部") => void;
  onOpenProject: (projectId: string) => void;
  onOpenOpportunities: () => void;
};

function countByStage(projects: Project[], stage: ProjectStage) {
  return projects.filter((project) => project.stage === stage).length;
}

const priorityStages = ["待复盘", "待发布", "写作中"] as const;

function getLatestProject(projects: Project[], stage: ProjectStage) {
  let latest: Project | undefined;
  for (const project of projects) {
    if (
      project.stage === stage &&
      (!latest || project.updatedAt.localeCompare(latest.updatedAt) > 0)
    ) {
      latest = project;
    }
  }
  return latest;
}

export function OverviewView({
  snapshot,
  recentProjects,
  onOpenPipeline,
  onOpenProject,
  onOpenOpportunities,
}: OverviewViewProps) {
  const publishedCount = countByStage(snapshot.projects, "已发布");
  const reviewCount = countByStage(snapshot.projects, "待复盘");
  const publishingCount = countByStage(snapshot.projects, "待发布");
  const knowledgeCount = snapshot.knowledgeSections.reduce(
    (sum, section) => sum + section.noteCount,
    0,
  );
  const imageCount = snapshot.projects.reduce(
    (sum, project) => sum + project.imageCount,
    0,
  );

  return (
    <section className="view overview-view">
      <div className="overview-head">
        <div>
          <p className="kicker">今日工作台</p>
          <h1>今天，先推进最重要的三件事。</h1>
        </div>
        <aside className="today-focus" aria-label="今日优先事项">
          <span>今日优先</span>
          <div className="today-focus-list">
            {priorityStages.map((stage) => {
              const project = getLatestProject(snapshot.projects, stage);
              return (
                <button
                  type="button"
                  key={stage}
                  onClick={() =>
                    project ? onOpenProject(project.id) : onOpenPipeline(stage)
                  }
                >
                  <span className="priority-meta">
                    <b>{countByStage(snapshot.projects, stage)}</b>
                    {stage}
                  </span>
                  <span className="priority-title">
                    {project?.title ?? `暂无${stage}项目`}
                  </span>
                  <small>{stageCopy[stage]}</small>
                  <i aria-hidden="true">→</i>
                </button>
              );
            })}
          </div>
        </aside>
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
          <button type="button" onClick={() => onOpenPipeline()}>
            查看全部项目
          </button>
        </div>
        <div className="pipeline-flow">
          <button
            type="button"
            className="pipeline-step opportunity"
            onClick={onOpenOpportunities}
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
              onClick={() => onOpenPipeline(stage)}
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
                onClick={() => onOpenProject(project.id)}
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
          <p>当前发布记录大多还没有真实阅读、收藏、咨询和成交数据。</p>
          <button type="button" onClick={() => onOpenPipeline("待复盘")}>
            打开复盘队列
          </button>
          <dl>
            <div>
              <dt>待发布</dt>
              <dd>{publishingCount}</dd>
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
  );
}
