# CitizenZ OS

市民 Z 的个人工作流网站。公众号、小红书、知识资产、Skill 与商业项目以本机目录为事实来源，网站只读取经过脱敏和压缩的快照副本。

## 本地运行

要求 Node.js `>=22.13.0`。

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。

## 数据同步

双击项目根目录的 `同步本机数据.cmd` 可执行增量同步，只处理新增或变化的文章。也可以使用命令：

```bash
npm run snapshot       # 增量同步
npm run snapshot:full  # 重建全部快照
```

需要持续自动同步时，双击项目根目录的 `自动同步本机数据.cmd`，或运行：

```bash
npm run snapshot:watch
```

监听程序启动时会先同步一次，之后在本机数据源发生变化时自动更新快照。连续保存会合并处理；保持该窗口开启，关闭窗口或按 `Ctrl+C` 即可停止。自动同步仅更新本机文件，不会上传或部署网站。

生成结果位于 `app/data/snapshot.json`、`public/article-data/` 和 `public/article-assets/`。同步脚本负责过滤本机路径、联系方式及其他私密内容。

## 代码结构

- `app/citizenz-dashboard.tsx`：视图切换、文章路由和数据读取
- `app/components/`：总览、内容管线、文章详情与共享 UI
- `app/styles/`：对应功能的样式
- `scripts/export-snapshot.mjs`：本机数据导出与脱敏
- `scripts/watch-snapshot.mjs`：监听本机数据变化并触发增量同步
- `DESIGN.md`：设计令牌和界面规则
- `.openai/hosting.json`：Sites 托管配置

## 验证命令

```bash
npm run lint        # ESLint
npx tsc --noEmit    # TypeScript
npm test            # 完整构建与服务端渲染回归测试
```

线上发布与本机同步分开执行；本机的小改动不会自动更新已部署网站。
