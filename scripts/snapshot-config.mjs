export const snapshotRoots = Object.freeze({
  knowledge: "D:/llm-wiki/wiki",
  wechat: "D:/AgentCorps/hermes/writing/公众号/文章",
  wechatTopics: "D:/AgentCorps/hermes/writing/公众号/选题池.md",
  xiaohongshu: "D:/AgentCorps/hermes/writing/小红书/笔记",
  xiaohongshuTopics: "D:/AgentCorps/hermes/writing/小红书/选题池.md",
  skills: "D:/AgentCorps/hermes/skills-lab",
  business: "D:/AgentCorps/hermes/business",
});

export const snapshotWatchSources = Object.freeze([
  { label: "知识资产", path: snapshotRoots.knowledge, type: "directory" },
  { label: "公众号文章", path: snapshotRoots.wechat, type: "directory" },
  { label: "公众号选题池", path: snapshotRoots.wechatTopics, type: "file" },
  { label: "小红书笔记", path: snapshotRoots.xiaohongshu, type: "directory" },
  { label: "小红书选题池", path: snapshotRoots.xiaohongshuTopics, type: "file" },
  { label: "Skill 实验室", path: snapshotRoots.skills, type: "directory" },
  { label: "商业项目", path: snapshotRoots.business, type: "directory" },
]);
