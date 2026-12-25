<div align="center">

# openchamber-whiteboard

**在 OpenChamber 内原生提供：代码锚定的可视化评审画布、泳道时序图、验证覆盖率与基于 Tree-sitter 的语义差异。**

[English](./README.md) · **简体中文**

[![CI](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/ci.yml/badge.svg)](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/ci.yml)
[![CodeQL](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/codeql.yml/badge.svg)](https://github.com/KoriSeng/openchamber-whiteboard/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/KoriSeng/openchamber-whiteboard)](https://github.com/KoriSeng/openchamber-whiteboard/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![OpenChamber](https://img.shields.io/badge/OpenChamber-%3E%3D%202.7.0-3b82f6.svg)](https://openchamber.dev)
[![OpenCode](https://img.shields.io/badge/OpenCode-%3E%3D%202.2.0-8b5cf6.svg)](https://opencode.ai)

<p>
  <img src="./docs/demo.gif" alt="openchamber-whiteboard 交互式讲解演示" width="100%" />
</p>

[静态截图](./docs/hero.png) · [技术设计文档（英文）](./OPENCHAMBER_WHITEBOARD_TDD.md) · [安全与认证（英文）](./SECURITY.md) · [反馈问题](https://github.com/KoriSeng/openchamber-whiteboard/issues)

</div>

> [!NOTE]
> 本文是 [README.md](./README.md) 的简体中文版本。**以英文版为准**：两者不一致时，请以英文版为准。界面中的功能名称与按钮文字使用的是 Whiteboard 简体中文界面的实际译文，首次出现时附上英文原文。欢迎提交修正。

---

## 为什么选择 `openchamber-whiteboard`？

在远程 **Coder 工作区**中评审大型 AI 生成的改动，或阅读不熟悉的模块，不应该依赖反向 SSH 隧道，也不应该只能信任一大段文字描述。`openchamber-whiteboard` 把 [`devdotfast/whiteboard`](https://github.com/devdotfast/whiteboard) 的可视化验证工作流，原生带进了 [`openchamber/openchamber`](https://github.com/openchamber/openchamber)：

- **对照真实代码核实每一条说法：** 每个节点、边、风险提示和决策都带有 `CodeAnchor`（`filePath`、`startLine`、`endLine`、`symbol`）。点击任何元素，即可跳转到对应的 Git 差异和带行号的源码片段。
- **不直接访问回环地址 URL（适配 Coder）：** 界面与服务之间的所有调用都经由 OpenChamber 已认证的 `host.serviceRequest` 代理，在 Coder 的 HTTPS Web 代理和企业防火墙之后也能开箱即用。
- **零配置的 OpenCode 插件：** 安装一个扩展，就会通过 `contributes.opencodePlugin` 自动注册全部 `whiteboard_*` 智能体工具（运行时不依赖任何外部 npm 包）。
- **预打包交付：** 已提交的产物（`page/index.html` 是内联了 CSS 和 JS 的单文件 HTML，另有 `service/main.js`、`service/wasm/*.wasm`、`plugin/index.js`）无需运行时编译，加载即用。
- **兼容 Coder 与 `SameSite=Lax` 代理：** OpenChamber 以 `sandbox="allow-scripts"`（不透明的 `null` 源）渲染扩展框架，浏览器因此不会在单独的 `.css`/`.js` 子资源请求中携带 `SameSite=Lax` 的会话 Cookie（例如 Coder 的 `coder_signed_app_token`）。由于 `page/index.html` 内联了全部 CSS 和 JS，没有任何外部资源请求，Whiteboard 可以在 Coder 的 `share = "owner"` 代理后正常加载，无需放宽代理或 Cookie 设置。

---

## 主要功能

| 功能 | 作用 |
| --- | --- |
| **直接渲染的面板与多项目页面** | 在 **Whiteboard** 侧栏面板中点击任意评审卡片，即可就地打开其交互式图示（最大化时无缝展开）；也可以在全局 **Pages → Whiteboard Review** 视图中跨项目切换（`GET /projects`）。 |
| **评审标签与按标签视图** | 评审可选 `tags`（`kind:value`），自动附加 `project:` / `date:` / `session:` 标签并继承 `.openchamber/whiteboard.json` 的 `defaultTags`；面板提供**按项目 / 按标签**两视图，按 kind 分组（自动：有 `task` 优先，否则带标签评审最多的 kind），支持卡片内联增删 chip、按 chip/标题/只看当前标签筛选。面板的**按标签**视图只显示当前项目（`GET /reviews?dir=&tag=`），完整页（**Pages → Whiteboard Review**）保留跨项目的**按标签**视图（`GET /all-reviews`，仅供完整页）。另有 `GET /default-tags`、`POST /reviews/:id/tags`。 |
| **泳道时序图 + ELK 图画布** | 把 `sequence` 图示渲染成带垂直生命线的泳道（**泳道 \| 图** 切换），同时提供基于 React Flow + ELK + `@chenglou/pretext` 的确定性自动布局（**紧凑 \| 宽松** 密度、小地图、**上一步 / 下一步** 讲解栏）。 |
| **验证与未引用变更守卫** | 跨会话记录已核对的逻辑文件；标出未被评审中任何位置锚定的已修改逻辑文件（**未引用**筛选 + 一键**询问智能体**）；把文件分组为**差异视角**（Diff Lenses）；检测过期分支（**已过期（+N）• 刷新**）。 |
| **多语言 Tree-sitter AST 与 `.gitattributes`** | 内置 TypeScript、TSX、JavaScript、Python、Go、Rust、Java 的 WASM 解析器，并为 C#、Kotlin、Swift、Ruby 等提供线性时间的启发式解析；同时支持 `.gitattributes` 的 `linguist-generated` / `linguist-vendored` 折叠和伪代码摘要。 |
| **风险提示、决策记录与反向查找** | 提供按严重程度区分的**风险提示**（`security`、`breaking`、`warning`、`info`）、`agent-autonomous`（智能体自主）与 `user-directed`（用户主导）的决策、**画布**反向查找高亮（差异 → 图示），以及 `/` 和 `Escape` 键盘快捷键。 |
| **与代码托管平台无关的导出（导出 ▾）与堆叠评审** | **一键导出 ▾** 下拉菜单提供**复制 Markdown**、**保存 Markdown（.md）**（带 Mermaid：`flowchart`、`sequenceDiagram`）和**保存交互式 HTML（.html）**（紧凑、自包含的 SVG + 差异/决策查看器，可安全用于沙箱化的 PR/MR iframe）。通过 `parentReviewId` / `stackOrder` 把多步骤工作整理成清晰的堆叠评审。 |
| **简体中文界面** | **设置 → 语言** 可选 **自动 \| English \| 简体中文**。界面、导出的 HTML 与 Markdown 报告、服务错误提示，以及从界面发出的聊天提示词都会跟随所选语言。默认是英文。 |
| **Small Model 快速草稿、内置技能与自动评审** | 通过 OpenChamber 的 Small Model 生成评审和逐文件的伪代码摘要（**快速草稿** / **生成摘要**），内置 `whiteboard-review` 技能（`contributes.skills`），并可在 Whiteboard 顶栏与侧栏角标的**设置**按钮中配置轮后的 **关闭 \| 提示 \| 自动草稿** 以及**决策**偏好。 |

---

## 架构

```mermaid
flowchart LR
  Agent["OpenCode Agent<br/>(whiteboard_* tools)"] --> Plugin["OpenCode Plugin<br/>plugin/index.js"]
  Plugin --> Store[("Project JSON Store<br/>~/.config/openchamber/whiteboard/<hash>/")]
  Store <-->|"fs.watch + atomic JSON"| Service["Loopback Service<br/>127.0.0.1 + Bearer Auth<br/>git diff + web-tree-sitter"]
  Service <-->|"Authenticated Proxy"| Host["OpenChamber Host<br/>(Coder / Desktop / Web)"]
  Host <-->|"serviceRequest + postMessage"| UI["Sandboxed Guest UI<br/>Unified Rail Panel & Full-Screen Page"]
```

---

## 快速开始（在 OpenChamber 中安装）

1. 打开 OpenChamber（`>= 2.7.0`）→ **Settings → Extensions → Add**。
2. 通过 Git URL 直接安装：

   ```text
   https://github.com/KoriSeng/openchamber-whiteboard.git
   ```

   *（也可以从 [GitHub Releases](https://github.com/KoriSeng/openchamber-whiteboard/releases) 下载 `openchamber-whiteboard-v*.zip`，用 `gh attestation verify` 校验，或选择本地克隆的文件夹。）*
3. 批准所请求的能力（`files`、`model`、`service`、`opencodePlugin`、`skills`、`instructions`）。
4. 在任意工作区中：
   - 点击工作区栏的**快速草稿**，即刻通过 Small Model 生成评审 *（仅基于 git diff，不会获取聊天中的决策）*；
   - 点击**说明流程**，通过 `fs.watch` 实时追踪任意子系统；
   - 在会话菜单中点击**在聊天中评审** / **在 Whiteboard 中说明变更**，获得由智能体基于真实代码生成的完整图示和决策记录；或者
   - 点击 Whiteboard 顶栏的**设置** *（OpenChamber 的 **Settings → Extensions** 只管理能力授权，Whiteboard 自己的偏好保存在这里）*，选择多文件改动之后的 **关闭 | 提示 | 自动草稿**，以及决策记录的 **按需 | 实时循环**，并可在**语言**中切换界面语言。
5. 在侧栏面板中点击任意评审即可直接查看；也可以打开 **Pages → Whiteboard Review**，使用完整的多项目分栏评审视图。

---

## 决策记录模式（按需 vs. 实时循环）与已知限制

在 Whiteboard 顶栏的 **设置 → 决策** 中，可以切换 Whiteboard 记录 `agent-autonomous`（智能体自主）与 `user-directed`（用户主导）决策的方式：

<p>
  <img src="./docs/settings.gif" alt="Whiteboard 设置栏：轮后自动化（关闭、提示、自动草稿）、实时循环决策记录，以及快速草稿的已知限制说明" width="100%" />
</p>

| 模式 | 工作方式 | 是否读取聊天记录？ | 能否记录决策？ |
| --- | --- | --- | --- |
| **按需**（On Demand）*（默认，在聊天中评审）* | 当你在做出改动的同一个编码会话里点击**在聊天中评审**时，回顾性地记录决策（此时智能体的上下文里仍有这段对话）。过程中没有额外的工具开销。 | **否** | **能** *（在编码会话中运行时）* |
| **实时循环**（Live Loop）*（`设置 → 决策：实时循环`）* | 使用 OpenChamber 的 `contributes.instructions`（`setInstructions`），要求智能体在任务进行中通过 `whiteboard_add_decision` 把重要的自主取舍记录到当前分支的评审里。切换回**按需**会立即清除这条指令。 | **否** | **能** *（智能体工作时即时记录）* |
| **快速草稿**（Small Model / 自动草稿，已知限制） | 只把 `git diff` 和 AST 符号元数据发送给 OpenChamber 无状态的 Small Model（`host.generate()`）。速度快、成本低，**但无法记录决策**（`decisions` 始终为空）。 | **否** | **否，这是设计上的已知限制** |

> [!NOTE]
> **为什么快速草稿无法记录决策（已知限制）：** `openchamber-whiteboard` 有意**不**申请 OpenChamber 的 `transcript` 或 `conversation` 能力，因此扩展永远不会读取你的聊天历史。由于**快速草稿**（以及**自动草稿**）只能看到 `git diff`，它无法区分哪些是用户指示的、哪些是智能体自主选择的。需要决策记录时，请使用**在聊天中评审**（在当前编码会话中），或启用 **设置 → 决策：实时循环**。

---

## 智能体工具（`whiteboard_*`）

| 工具 | 用途 |
| --- | --- |
| `whiteboard_create_review` | 创建 `diff` 评审（`baseRef` → `headRef`，并记录 `headSha`）或 `explain` 评审，可选 `parentReviewId` 和 `stackOrder` 用于堆叠评审，以及可选 `tags`（`kind:value`；自动合并 `project:` / `date:` 与 `.openchamber/whiteboard.json` 的 `defaultTags`）。 |
| `whiteboard_add_diagram` | 添加 `architecture`、`sequence` 或 `er` 图示，节点/边 ID 经过校验，时序图带 `order`，并附带 `CodeAnchor`。 |
| `whiteboard_annotate_diff` | 为每个被修改的符号附加或更新易读的 `pseudocode` 摘要（重要性分 `high` / `medium` / `low`）。 |
| `whiteboard_add_decision` | 记录 `agent-autonomous` 或 `user-directed` 决策，包含 `rationale`、`alternativesConsidered` 和代码 `anchors`。 |
| `whiteboard_set_lenses` | 用路径/glob 模式把变更文件整理成命名的主题章节（**差异视角**）。 |
| `whiteboard_add_callout` | 添加按严重程度区分的风险提示（`info`、`warning`、`breaking`、`security`），锚定到源码行。 |
| `whiteboard_export_artifact` | 按需把评审导出为自包含的交互式 `.html` 或 `.md` + Mermaid，保存到评审存储目录或安全的项目相对路径。 |
| `whiteboard_list_reviews` | 列出当前项目目录下已保存的评审；支持精确 `tag` 筛选。 |

> 工具名称、参数和返回内容始终是英文，不随界面语言变化。

---

## 分享评审（PR / MR 制品与离线查看）

Whiteboard 有意保持与代码托管平台无关（不需要任何 GitHub/GitLab OAuth 令牌，也不额外申请扩展能力）。由于 OpenChamber 以 `sandbox="allow-scripts"` 渲染扩展 iframe（不带 `allow-downloads`，这会让 Web/Coder 上的 `<a download>` 链接被静默拦截），**导出 ▾ → 保存**会把产物干净地写到仓库之外的 `~/.config/openchamber/whiteboard/<hash>/exports/<review-id>.<ext>`（与 `whiteboard_export_artifact` 一致，因此 `git status` 保持干净），并弹出一条常驻提示，带有一键**复制**已保存路径的按钮：

- **GitHub Pull Request 制品（公开预览）：** 点击**导出 ▾ → 保存交互式 HTML（.html）**，从提示中复制路径，然后在终端发布（也可以让智能体通过 `whiteboard_export_artifact` + GitHub MCP 的 `pull_request_artifacts` 来完成）：

  ```bash
  gh pr-artifact publish <pr-number> --file <copied-export-path> --name "Whiteboard Review"
  ```

  *（或者选择**复制 Markdown**，把 Mermaid 图示、风险提示和决策直接粘贴到任意 PR 描述或评论中，适用于所有 GitHub 套餐，即使企业/EMU 组织没有启用 PR 制品也可以。）*
- **GitLab Merge Request：** 保存 `.html`，并通过 `.gitlab-ci.yml` 的 `artifacts:expose_as` 公开（会在 MR 小部件上直接加一个 **"View exposed artifact"** 链接），或使用 GitLab Pages / Review App 预览 URL；也可以把**复制 Markdown** 的内容粘贴到 MR 描述或备注中。
- **Bitbucket / Forgejo / 离线评审：** 直接在任意浏览器中打开已保存的 `.html` 文件（零外部请求、不使用 `localStorage`，可安全用于 `sandbox="allow-scripts"` 的 iframe），或分享 `.md` 摘要。

---

## 开发与验证

```bash
npm install
npm run typecheck
npm run build
npm run notices
npm run check
npm test
```

初始架构规范见 [OPENCHAMBER_WHITEBOARD_TDD.md](./OPENCHAMBER_WHITEBOARD_TDD.md)（英文），发布说明见 [CHANGELOG.md](./CHANGELOG.md)（英文）。

## 致谢与许可证

- 为 [`openchamber/openchamber`](https://github.com/openchamber/openchamber)（`@openchamber/sdk`）而构建
- 灵感来自 [`devdotfast/whiteboard`](https://github.com/devdotfast/whiteboard)
- 简体中文本地化由 [@smdd-laj](https://github.com/smdd-laj) 贡献（[#11](https://github.com/KoriSeng/openchamber-whiteboard/pull/11)）
- 基于 [MIT 许可证](./LICENSE) 发布
- 打包进预构建产物的第三方运行时依赖（React Flow、遵循 EPL-2.0 的 ELK.js、`@chenglou/pretext`、React、D3 模块、`@openchamber/sdk`、`web-tree-sitter` 以及 Tree-sitter 语法 WASM）已在 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) 中注明
