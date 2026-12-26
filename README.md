# 明鉴 Adverica

[![License: MIT + NO CLAUDE](https://img.shields.io/badge/License-MIT%20%2B%20NO%20CLAUDE-red.svg)](LICENSE)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)

[中文](#中文说明) · [English](#english)

---

## 中文说明

面向中国大陆日化快消团队的本地广告与包装合规审查工作台。市场人员提交文案和设计稿，研发核对功效证据，法规与法务复核风险、审批版本。法规变化后，团队可以回溯受影响的历史项目，并对照新旧审查结果。

内置 **123 条 Playbook 规则（`v0.4.0`）**，覆盖织物洗护、家居清洁、个人护理（普通/特殊/儿童）、牙膏及消毒产品初筛，已通过**元典官方法律 MCP** 核验 25 项现行法规来源与条号（含《反不正当竞争法（2025修订）》第 9/12 条、《明码标价和禁止价格欺诈规定》第 16/17 条、《消费者权益保护法实施条例》第 14 条及《广告法》第 38 条第三款）。无需模型密钥即可进行本地文字初筛。审查结果供人工决策使用，未命中风险不代表可以直接发布。

### 核心特性

| 模块 | 能力说明 |
| --- | --- |
| **中英双语界面** | 左侧栏底部提供 **`中 / EN`** 切换；英文模式下工作台品牌自动显示 **`Adverica`**，覆盖全部导航、看板、123 条规则名称、25 条法规来源、报告导出与 MCP 预设 |
| **可折叠图文导航** | 浅色图文分组侧边栏，一键展开 / 折叠（`216px ↔ 64px`）；「批量审查」「经验库」常驻侧边栏，主机模式下 **「协作审批」** 作为一级入口置于「审查工作台」与「项目档案」之间 |
| **素材与图文审查** | 支持广告文案、海报、包装 PDF 与电商长图；通过 macOS Vision OCR 识别文字并在原图定位风险；视觉与文本 AI 审查均采用非阻塞后台进度条（配旋转指示器、耗时计时与一键取消） |
| **多物料批量矩阵审查** | [tabular.js](tabular.js) 提供 Tabular Review 视图，支持加载示例、批量粘贴或导入 CSV/TXT；按「综合风险 + 绝对化/虚假、医疗/药妆、量化/专利、特殊功效/儿童、其他风险」5 列展示，点击单元格下钻原文与法条依据，支持行级核验锁定、一键转单稿精审与 Excel 友好 CSV 导出 |
| **品牌/品类过审经验库** | [memory.js](memory.js) 支持将人工采纳/忽略/确认结论一键 **「沉淀为经验」**，独立页面管理并支持 JSON 导入导出；后续审查同品牌/同品类时自动按相关性注入最多 12 条定案口径至大模型 Context |
| **AI / MCP 全链路审计轨迹** | [audit-ui.js](audit-ui.js) 记录模型/规则版本、耗时、输入输出字符、每次 MCP 工具调用（检索词、命中/空结果过滤/缓存/失败、耗时）与人工决策时间线；支持导出 `adverica.audit.v1` JSON，或勾选附入中英双语审查报告附录 |
| **法律文件级报告** | 预览、打印/PDF 及 Word（`.docx`）均按正式审查意见书输出：**一、广告内容 → 二、法律风险 → 三、处罚案例（含 MCP 实时检索与大模型归纳，无则写未发现）→ 四、修改建议（含大模型总体建议）→ 五、规则和法律依据**（可选附六、AI/MCP 审计轨迹），末尾自动标注 AI 生成免责声明 |
| **10 家大模型默认推理** | 内置 Kimi、DeepSeek、智谱 GLM、通义千问、MiniMax、小米 MiMo、**OpenAI GPT、Google Gemini、xAI Grok** 及 **自定义 OpenAI 兼容端点**；测试通过后自动设为默认审查模型；非敏感设置自动记忆，密钥支持 macOS 系统钥匙串加密保存 |
| **实时 MCP 检索桥接** | 预置 9 家法律/商业调查 MCP（其中 **8 家已预置经核实的官方 Streamable HTTP 端点**：威科先行、北大法宝、企查查、启信宝、元典、得理、法研、聚法案例；法意保留官网入口并支持手动填入租户地址），支持配置草稿导入导出、逐工具启停与空结果自动过滤；[mcp-bridge.mjs](mcp-bridge.mjs) 在审查时自动并行检索法规、标准、处罚案例、司法案例与企业信息 |
| **证据链与归档** | 对照检测报告、备案凭证、专利证书核验指标冲突与缺证；按品牌 / 产品 / SKU 保存不可变版本并支持差异对比 |
| **团队协作与看板** | 市场 / 研发 / 法规 / 法务四岗审批流、催办通知（企微 / 飞书 / 邮件）、统计看板与 Excel 导出 |
| **防误操作保护** | 存在未保存复核记录或非示例输入文案时，刷新/关闭页面触发 `beforeunload` 提示 |

### 快速开始

推荐使用 macOS 和 **Node.js 24**（最低要求 **Node.js 22.13+**，需支持 `node:sqlite`）。运行依赖已随仓库提供，无需 `npm install`。

```sh
git clone https://github.com/TimCheung-jx/Adverica.git
cd Adverica
node server.mjs --open
```

也可以在 macOS 双击「`启动明鉴.command`」。默认监听 `http://127.0.0.1:52239/`，保持终端运行，按 `Ctrl+C` 停止服务。

**第一次试用**：选择洗发露示例，点击「开始审查」。点击风险片段查看命中规则、依据与改写建议，再从[模拟样例](样例/)选择检测报告核对指标。完成后可点击「导出报告」查看正式法律意见书格式的预览 / PDF / Word。

> 图片识别与 PDF 渲染依赖 macOS Vision、PDFKit 与 Swift（Xcode 命令行工具，可运行 `xcrun swift --version` 检查）。直接双击打开 `明鉴-广告审查工作台.html` 仅提供离线文字模式；OCR、模型调用、项目存档、团队协作和规则管理需通过主机服务启动。

### 数据与外部服务

- 默认监听本机回环地址 `127.0.0.1:52239`。局域网协作需单独配置 HTTPS、成员账号与项目权限。
- 档案及数据库保存在仓库同级的 `明鉴本地档案/`，可能包含原稿与业务信息，请勿提交到版本库。
- 启用大模型后，审查采用非阻塞后台调用（显示实时进度、耗时并支持一键取消）。非敏感配置与过审经验保存在浏览器 `localStorage`；API Key / MCP Token 支持加密保存至 macOS 系统钥匙串或仅留内存，不会写入报告、日志或导出配置文件。
- 请勿将真实密钥、业务档案或私有证书提交到仓库。

### 专项指南

[工作台与模型配置](使用说明.md) · [局域网协作](局域网使用指南.md) · [通知与催办](通知与催办配置指南.md) · [法规监测](法规监测指南.md) · [条款比对与批量重审](条款比对与批量重审.md)

---

## English

**Adverica** is a local-first advertising and packaging compliance review workbench tailored for teams selling FMCG / daily-chemical products in Mainland China. Marketing teams submit copy and artwork, R&D verifies efficacy evidence, and Regulatory & Legal teams review risks and approve versions.

It ships with **123 Playbook rules (`v0.4.0`)** covering fabric care, home care, personal care / cosmetics (general, special, kids), toothpaste, and disinfectants—cross-checked against **25 current-effective legal sources** via live Yuandian MCP (including 2025 Anti-Unfair Competition Law Art. 9/12, Price Fraud Provisions Art. 16/17, Consumer Rights Implementing Regulations Art. 14, and Advertising Law Art. 38(3)). Local rule screening works offline with zero API keys. Results support human legal review; zero hits does not guarantee compliance.

### Highlights

- **Bilingual UI (`中 / EN`)**: Switch languages anytime from the bottom of the left sidebar. In English mode, the workbench displays **`Adverica`**, translates navigation, dashboards, exported `.docx` memos, all **123 rule names**, **25 legal source titles**, and **9 MCP presets**, while keeping ad copy and legal citations accurate in Chinese.
- **Collapsible Grouped Sidebar**: Clean light sidebar (`216px ↔ 64px`) organized into Workspace (**Review, Batch Review, Approvals, Projects, Analytics**), Compliance (**Rules, Playbook Memory, Export Report**), and Settings.
- **Tabular Batch Review ([tabular.js](tabular.js))**: Matrix view across multiple SKUs/assets (rows = SKUs, columns = Superlatives/False, Medical/Rx, Quantified/Patent, Special/Kids, Other Risks). Paste lines or import CSV/TXT, drill into any cell for exact snippets and citations, lock reviewed rows, jump to single-copy review, or export UTF-8 BOM CSV.
- **Compounding Experience Library ([memory.js](memory.js))**: Save human rulings (`Accept` / `Ignore` / `Confirm`) as reusable brand/category lessons with JSON import/export; up to 12 most relevant lessons are automatically injected into subsequent AI review prompts.
- **AI & MCP Audit Trail ([audit-ui.js](audit-ui.js))**: Secret-free telemetry tracking model/provider, Playbook version, elapsed time, prompt/output sizes, every MCP tool call (query, hit/empty/cached/error, latency), and human decisions. Export `adverica.audit.v1` JSON or optionally append the trail to exported memos.
- **Formal Legal Opinion Reports**: Preview, Print/PDF, and bilingual `.docx` exports follow a clean 5-part legal memo structure: **1. Ad Content · 2. Legal Risks · 3. Penalty Cases · 4. Revision Suggestions · 5. Rules & Legal Basis** (plus optional Audit Trail appendix and AI disclaimer footer).
- **10 AI Model Providers (Non-Blocking, Auto-Activated)**: Supports Kimi, DeepSeek, Zhipu GLM, Qwen, MiniMax, Xiaomi MiMo, **OpenAI GPT, Google Gemini, xAI Grok**, and a **Custom OpenAI-compatible Endpoint**. Testing a connection automatically activates the model; background reviews show a live progress bar, timer, and cancel button. Non-sensitive preferences persist in `localStorage`; secrets can be stored in macOS Keychain.
- **Live MCP Retrieval Bridge ([mcp-bridge.mjs](mcp-bridge.mjs))**: 9 legal & corporate MCP presets (**8 pre-configured with verified official Streamable HTTP endpoints**: WKInfo, PKULaw, Qichacha, Qixinbao, Yuandian, Deli, Fayan, Jufa Case; Lawyee provides its official portal link for manual tenant URL entry) with per-tool toggles, empty-payload filtering, and draft JSON import/export.
- **Multi-Modal Evidence & Team Workflow**: macOS Vision OCR & bounding boxes for posters/packaging/long images, lab/filing/patent evidence cross-checks, immutable SKU version archiving, 4-role approval workflow, notification reminders (WeCom / Feishu / Email), analytics dashboard, and Excel export.

### Quick Start

Requires **Node.js 22.13+** (Node.js 24 recommended) with built-in `node:sqlite`. Zero `npm install` needed.

```sh
git clone https://github.com/TimCheung-jx/Adverica.git
cd Adverica
node server.mjs --open
```

The local workbench starts at `http://127.0.0.1:52239/`. To switch to the English interface, expand the left sidebar and click **`EN`** near the bottom.

- On macOS, you can also double-click `启动明鉴.command`.
- OCR and PDF rendering use macOS Vision, PDFKit, and Swift (`xcrun swift --version`).
- Opening `明鉴-广告审查工作台.html` directly runs offline text-only mode.

### Privacy & Security

- Listens on `127.0.0.1:52239` by default. LAN collaboration requires explicit HTTPS setup and team accounts.
- Archives and SQLite state live outside the repo in `../明鉴本地档案/` and are git-ignored.
- When an AI provider is active, reviews run non-blocking in the background with a live timer and cancel button. Non-sensitive preferences and experience entries live in `localStorage`; API keys and MCP tokens are stored only in memory or macOS Keychain and are never exported to reports, logs, or JSON files.

---

## 开发与测试 / Development & Tests

```sh
node build.cjs                  # Rebuild single-file HTML bundle
node test.mjs                   # Core rule engine test
node verify-amendments.mjs      # Clause diff, dual approval & batch rerun tests
node verify-notifications.mjs   # Notification queue, timeout & retry tests
```

Optional Playwright end-to-end test:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node verify-amendment-ui.cjs
```

## 许可证 / License

Copyright © 2026 **Tim Cheung**. Released under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE) (`LicenseRef-MITNC-1.0`, source-available).

Third-party components retain their respective licenses: [fflate](LICENSE-fflate), [Lucide](LICENSE-lucide), and [Nodemailer](vendor/nodemailer/LICENSE).
