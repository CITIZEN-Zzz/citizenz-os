"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import type { KeyboardEvent, TouchEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ArticleAsset, ArticleDetail, DetailState } from "../dashboard-types";
import { StatusBadge } from "./dashboard-ui";

type ArticleViewProps = {
  detail: ArticleDetail | null;
  activeDocumentId: string;
  detailState: DetailState;
  detailMessage: string;
  onBack: () => void;
  onRetry: () => void;
  onDocumentChange: (documentId: string) => void;
};

const auxiliaryAssetPattern = /(contact[-_\s]?sheet|联系表|联络表|拼图|总览图)/i;

function assetOrder(asset: ArticleAsset) {
  if (/(^|[-_\s])(cover|封面)([-_\s.]|$)/i.test(asset.name)) return 0;
  const numbered = asset.name.match(/(?:^|[-_\s])(\d{1,2})(?=[-_\s.]|$)/);
  return numbered ? Number(numbered[1]) : 500;
}

export function getPublishableAssets(assets: ArticleAsset[]) {
  return assets
    .filter((asset) => !auxiliaryAssetPattern.test(asset.name))
    .sort((left, right) => {
      const orderDifference = assetOrder(left) - assetOrder(right);
      return orderDifference || left.name.localeCompare(right.name, "zh-CN", { numeric: true });
    });
}

function documentDomId(prefix: "tab" | "panel", documentId: string) {
  return `article-${prefix}-${documentId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

type XiaohongshuCarouselProps = {
  assets: ArticleAsset[];
  title: string;
};

function XiaohongshuCarousel({ assets, title }: XiaohongshuCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const activeAsset = assets[activeIndex];
  const hasPrevious = activeIndex > 0;
  const hasNext = activeIndex < assets.length - 1;

  function showPrevious() {
    if (hasPrevious) setActiveIndex((index) => index - 1);
  }

  function showNext() {
    if (hasNext) setActiveIndex((index) => index + 1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    if (event.key === "ArrowLeft" && hasPrevious) {
      event.preventDefault();
      showPrevious();
    }
    if (event.key === "ArrowRight" && hasNext) {
      event.preventDefault();
      showNext();
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    }
    if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(assets.length - 1);
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLAnchorElement>) {
    setTouchStartX(event.touches[0]?.clientX ?? null);
  }

  function handleTouchEnd(event: TouchEvent<HTMLAnchorElement>) {
    if (touchStartX === null) return;
    const touchEndX = event.changedTouches[0]?.clientX;
    setTouchStartX(null);
    if (touchEndX === undefined) return;

    const distance = touchEndX - touchStartX;
    if (Math.abs(distance) <= 44) return;
    event.preventDefault();
    if (distance > 44) showPrevious();
    if (distance < -44) showNext();
  }

  return (
    <div
      className="xhs-carousel"
      role="region"
      aria-label="小红书成片轮播图"
      aria-roledescription="轮播图"
    >
      <div
        className="xhs-carousel-stage"
        role="group"
        aria-label={`小红书成片，第 ${activeIndex + 1} 张，共 ${assets.length} 张`}
      >
        <figure>
          <a
            href={activeAsset.url}
            target="_blank"
            rel="noreferrer"
            title="打开原图"
            onKeyDown={handleKeyDown}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={() => setTouchStartX(null)}
          >
            <img
              key={activeAsset.url}
              src={activeAsset.url}
              alt={`${title} 第 ${activeIndex + 1} 张`}
              loading={activeIndex === 0 ? "eager" : "lazy"}
            />
          </a>
          <figcaption>
            <span>{String(activeIndex + 1).padStart(2, "0")}</span>
            <span>{activeAsset.name}</span>
          </figcaption>
        </figure>

        {assets.length > 1 && (
          <>
            <button
              className="xhs-carousel-control previous"
              type="button"
              aria-label="查看上一张"
              disabled={!hasPrevious}
              onClick={showPrevious}
            />
            <button
              className="xhs-carousel-control next"
              type="button"
              aria-label="查看下一张"
              disabled={!hasNext}
              onClick={showNext}
            />
          </>
        )}
      </div>

      <div className="xhs-carousel-footer">
        <span className="xhs-carousel-count" aria-live="polite" aria-atomic="true">
          <strong>{String(activeIndex + 1).padStart(2, "0")}</strong>
          <span>/ {String(assets.length).padStart(2, "0")}</span>
        </span>
        {assets.length > 1 && (
          <div className="xhs-carousel-thumbnails" aria-label="选择成片图片">
            {assets.map((asset, index) => (
              <button
                type="button"
                className={index === activeIndex ? "active" : ""}
                aria-label={`查看第 ${index + 1} 张`}
                aria-current={index === activeIndex ? "true" : undefined}
                key={asset.url}
                onClick={() => setActiveIndex(index)}
              >
                <img src={asset.url} alt="" loading="lazy" />
                <span>{String(index + 1).padStart(2, "0")}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="detail-skeleton" role="status" aria-live="polite">
      <span className="sr-only">正在读取文章详情</span>
      <div className="skeleton-header">
        <i />
        <i />
        <i />
      </div>
      <div className="skeleton-layout">
        <div className="skeleton-paper">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="skeleton-sidecar">
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}

export function ArticleView({
  detail,
  activeDocumentId,
  detailState,
  detailMessage,
  onBack,
  onRetry,
  onDocumentChange,
}: ArticleViewProps) {
  if (detailState === "loading") {
    return (
      <section className="view article-view">
        <button type="button" className="back-button" onClick={onBack}>
          ← 返回内容管线
        </button>
        <DetailSkeleton />
      </section>
    );
  }

  if (detailState === "error" || detailState === "empty") {
    return (
      <section className="view article-view">
        <button type="button" className="back-button" onClick={onBack}>
          ← 返回内容管线
        </button>
        <div className={`detail-message ${detailState}`}>
          <strong>{detailState === "error" ? "详情读取失败" : "没有可读取的阶段文档"}</strong>
          <span>{detailMessage}</span>
          <div className="detail-actions">
            <button type="button" onClick={onRetry}>重新读取</button>
            <button type="button" className="secondary" onClick={onBack}>返回内容管线</button>
          </div>
        </div>
      </section>
    );
  }

  if (!detail) return null;
  const activeDocument =
    detail.documents.find((document) => document.id === activeDocumentId) ?? detail.documents[0];
  if (!activeDocument) return null;

  const isXiaohongshu = detail.project.platform === "小红书";
  const documents = detail.documents;
  const publishableAssets = isXiaohongshu ? getPublishableAssets(detail.assets) : [];
  const activeIndex = documents.findIndex((document) => document.id === activeDocument.id);

  function selectDocument(documentId: string) {
    if (documentId === activeDocument.id) return;
    onDocumentChange(documentId);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();

    let nextIndex = index;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + documents.length) % documents.length;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % documents.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = documents.length - 1;

    const nextDocument = documents[nextIndex];
    selectDocument(nextDocument.id);
    requestAnimationFrame(() => {
      document.getElementById(documentDomId("tab", nextDocument.id))?.focus();
    });
  }

  return (
    <section className="view article-view">
      <button type="button" className="back-button" onClick={onBack}>
        ← 返回内容管线
      </button>

      <header className="article-header">
        <div>
          <div className="article-eyebrow">
            <span>{detail.project.id}</span>
            <span>{detail.project.platform}</span>
            <StatusBadge>{detail.project.stage}</StatusBadge>
          </div>
          <h1>{detail.project.title}</h1>
          <p>{detail.project.sourceStatus}</p>
        </div>
        <dl className="article-summary">
          <div><dt>创建日期</dt><dd>{detail.project.date || "未标注"}</dd></div>
          <div><dt>阶段文档</dt><dd>{detail.documents.length}</dd></div>
          <div><dt>同步图片</dt><dd>{detail.assets.length}</dd></div>
          <div><dt>最近更新</dt><dd>{detail.project.updatedAt}</dd></div>
        </dl>
      </header>

      <div className="document-tabs" role="tablist" aria-label="文章阶段文件">
        {documents.map((articleDocument, index) => {
          const isActive = activeIndex === index;
          return (
            <button
              type="button"
              role="tab"
              id={documentDomId("tab", articleDocument.id)}
              aria-controls={documentDomId("panel", articleDocument.id)}
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              className={isActive ? "active" : ""}
              key={articleDocument.id}
              onClick={() => selectDocument(articleDocument.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <span>{articleDocument.name.slice(0, 2)}</span>
              {articleDocument.name.replace(/^\d{2}-/, "")}
            </button>
          );
        })}
      </div>

      <div className={isXiaohongshu ? "article-layout xhs-layout" : "article-layout"}>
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

          {isXiaohongshu && (
            <section className="xhs-story" aria-label="小红书成片预览">
              <div className="xhs-story-heading">
                <div>
                  <span className="kicker">XIAOHONGSHU STORY</span>
                  <strong>成片顺序</strong>
                </div>
                <span>{publishableAssets.length} 张 · 保留原始比例</span>
              </div>
              {publishableAssets.length ? (
                <XiaohongshuCarousel
                  key={detail.project.id}
                  assets={publishableAssets}
                  title={detail.project.title}
                />
              ) : (
                <div className="xhs-empty-state">
                  <strong>还没有可展示的成片</strong>
                  <p>请在项目目录运行“同步本机数据.cmd”，完成后刷新此页面。</p>
                </div>
              )}
            </section>
          )}

          <div
            className="document-panel"
            key={activeDocument.id}
            id={documentDomId("panel", activeDocument.id)}
            role="tabpanel"
            aria-labelledby={documentDomId("tab", activeDocument.id)}
          >
            <div className="markdown-body">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  a: ({ children, ...props }) => (
                    <a {...props} target="_blank" rel="noreferrer">
                      {children}
                    </a>
                  ),
                  img: ({ alt, ...props }) => (
                    <img {...props} alt={alt ?? "文章配图"} loading="lazy" />
                  ),
                }}
              >
                {activeDocument.content}
              </ReactMarkdown>
            </div>
          </div>
        </article>

        <aside className="article-sidecar">
          <div className="sidecar-sticky">
            <section>
              <span className="kicker">工作流进度</span>
              <ol className="milestone-list">
                {Object.entries(detail.project.milestones).map(([stage, done]) => (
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
              <p>{detail.privacyNote}</p>
            </section>
          </div>

          {!isXiaohongshu && detail.assets.length > 0 && (
            <section>
              <div className="sidecar-heading">
                <strong>同步图片</strong>
                <span>{detail.assets.length}</span>
              </div>
              <div className="asset-gallery">
                {detail.assets.map((asset) => (
                  <a href={asset.url} target="_blank" rel="noreferrer" key={asset.url}>
                    <img src={asset.url} alt={asset.name} loading="lazy" />
                    <span>{asset.name}</span>
                  </a>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}
