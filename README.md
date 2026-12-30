# Xuanbai Slide Skill（玄白工坊 · AI Agent 商业提案技能）

> **开源工作流骨架 + 云端高定渲染引擎**：面向 Claude Code / Cursor / Antigravity / Codex 等主流 AI Agent。
> 本地免费完成简报梳理与大纲打磨；真正生成 **20 套展览级零白卡版式** 与 **100% 原生可编辑 PowerPoint (`.pptx`)** 时，自动跳转 **Xuanbai Slide（玄白工坊）独立网站** 登录授权并共享积分钱包。

---

## 核心特性（Core Features）

- **本地基础免费层（零算力消耗）**：内置结构化简报梳理、结论型标题（Action Title）校验与去 AI 官腔规则，安装即可在你的本地 Agent 里先理清思路。
- **云端高定出稿（跳转玄白工坊网站）**：
  - 20 种去卡片化展览级版式（含 `artifact-storm` / `sparkline` / `hero-stat` / `bento` / 建筑动线平面 `flow-map` / 情绪节奏曲线 `curve` / 三层架构 `architecture` / 多维矩阵 `matrix-compare`）。
  - 屏幕商业书面语 + 演讲者自然口播备注（Speaker Notes）双轨直出。
  - Playwright + OOXML 编译 **100% 原生可编辑 `.pptx`**（文字、矢量、配色、备注全部可二次编辑）。
- **透明积分体系**：网页端与本 Skill 共用同一个玄白工坊账号与积分钱包；新用户注册赠送体验积分，支持兑换码秒充与在线充值，未用完预冻结积分自动退回。

---

## 快速安装（Quick Start）

### 1. 克隆到你的 Agent 技能目录

```bash
# Antigravity / 通用 Agent
git clone https://github.com/liyong1994221-collab/xuanbai-slide-skill.git ~/.agents/skills/xuanbai-slide

# Claude Code
git clone https://github.com/liyong1994221-collab/xuanbai-slide-skill.git ~/.claude/skills/xuanbai-slide
```

### 2. 登录关联玄白工坊网站（首次使用）

```bash
# 将 --site 替换为玄白工坊官方独立站点域名（默认读取环境变量 XUANBAI_SITE_URL）
node scripts/xuanbai-slide.mjs login --site https://slide.xuanbaitech.ai
```

运行后会生成一个一次性授权链接，在浏览器中打开玄白工坊网站登录（或注册领取体验积分）并点击「确认授权」，终端即可自动保存专属 API Key 至 `~/.xuanbai/credentials.json`。

### 3. 一键发起云端提案生成并下载可编辑 `.pptx`

```bash
# 查看当前账号与剩余积分
node scripts/xuanbai-slide.mjs whoami

# 仅生成策略定调与色板大纲
node scripts/xuanbai-slide.mjs direction --brief "为新能源汽车品牌制作12页新品发布会提案，含空间动线与情绪曲线" --pages 12

# 端到端生成全套画册 HTML + 原生可编辑 .pptx 并下载到当前目录
node scripts/xuanbai-slide.mjs generate --brief "为银行私行部制作10页年度峰会全案提案" --pages 10 --out ./output
```

---

## 仓库结构

```text
xuanbai-slide-skill/
├── SKILL.md                        # AI Agent 自动识别与调用的核心技能说明
├── scripts/
│   └── xuanbai-slide.mjs           # 零依赖 Node.js 云端桥接 CLI（登录授权 / 积分查询 / 云端出稿 / 下载PPTX）
├── references/
│   └── design-principles.md        # 公开版零白卡商业提案设计方法论
├── LICENSE                         # MIT License
└── README.md
```

---

## 关于我们

由 **南京玄白数字科技有限公司（玄白科技 / XUANBAI TECH）** 出品。
聚焦品牌创意方案、大型公关活动与总裁直播、展具展陈及展馆展厅体验。

**南京玄白数字科技有限公司 ｜ https://njxuanbai.com ｜ 18068830667**
