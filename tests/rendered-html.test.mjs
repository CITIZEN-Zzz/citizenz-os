import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the CitizenZ OS dashboard", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>CitizenZ OS<\/title>/i);
  assert.match(html, /市民 Z 的个人工作流系统/);
  assert.match(html, /今日工作台/);
  assert.match(html, /内容管线/);
  assert.doesNotMatch(html, /codex-preview|_sites-preview|Your site is taking shape/i);
  assert.doesNotMatch(html, /[A-Z]:\\Users\\|file:\/\//i);
});

test("keeps workflow features split and design tokens aligned", async () => {
  const [dashboard, article, overview, pipeline, layout, globalCss, articleCss, design] =
    await Promise.all([
      readFile(new URL("../app/citizenz-dashboard.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/components/article-view.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/components/overview-view.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/components/pipeline-view.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
      readFile(new URL("../app/styles/article.css", import.meta.url), "utf8"),
      readFile(new URL("../DESIGN.md", import.meta.url), "utf8"),
    ]);

  assert.match(dashboard, /import \{ ArticleView \}/);
  assert.match(dashboard, /import \{ OverviewView \}/);
  assert.match(dashboard, /import \{ PipelineView \}/);
  assert.match(dashboard, /history\.replaceState/);
  assert.match(article, /getPublishableAssets/);
  assert.match(article, /XiaohongshuCarousel/);
  assert.match(article, /xhs-carousel/);
  assert.match(article, /detailState === "error" \|\| detailState === "empty"/);
  assert.match(article, /xhs-empty-state/);
  assert.match(overview, /onOpenPipeline/);
  assert.match(pipeline, /aria-pressed/);

  assert.match(layout, /@fontsource-variable\/bricolage-grotesque/);
  assert.match(layout, /@fontsource-variable\/noto-sans-sc/);
  assert.match(layout, /@fontsource\/ibm-plex-mono/);
  assert.match(globalCss, /--muted:\s*#686962/i);
  assert.match(globalCss, /--mobile-nav-height:\s*96px/);
  assert.match(articleCss, /\.detail-actions/);
  assert.match(articleCss, /\.xhs-carousel-stage/);
  assert.doesNotMatch(globalCss, /platform-小红书|#fff0a8/i);
  assert.doesNotMatch(design, /next\/font/);
});
