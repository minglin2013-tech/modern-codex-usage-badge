# Modern Codex Usage Badge · v1.2.1 (macOS, preview)

第三方 ChatGPT Desktop / Codex 界面增强工具，适配新版侧栏。非 OpenAI 官方产品；独立实现，设计灵感来自 [jaykinhoo9/codex-usage-badge](https://github.com/jaykinhoo9/codex-usage-badge)。

## 功能 / Features

- 双圆环：Codex 5 小时、每周剩余额度，自动刷新；无可靠数据时显示 `—`。并非普通 Chat 的使用额度。
- 黄色圆点：标记具有 Work 证据的对话，以及已实际运行的本地 Codex 会话；普通 Chat 与未知类型均不标记。稳定 ID 的已识别 Work 历史可保留。
- 支持 Projects / Recents 的新版 `data-thread-title` 结构；对话更新后重新扫描。
- 单一入口 `install.sh`：安装、覆盖升级、诊断、卸载、启动。无需 `.command`、sudo 或第三方 npm 依赖。

## 安装 / Install

要求：macOS、已安装并登录的 ChatGPT Desktop/Codex、Node.js 22+（推荐 24+，支持内置 WebSocket）、Git。安装仅需用户目录权限。该项目使用非官方 UI 注入接口；请先审阅源码。CDP 本地调试端口允许同机其他进程访问应用窗口，只应在可信设备上开启，不对外网暴露。

**从本仓库安装或覆盖升级：**

```bash
bash install.sh
```

代理可直接 clone 本仓库、检查源码，再在本机执行上面的安装入口。已存在的 1.x 安装无需卸载。安装注册用户级 launch agent，在后台连接 `127.0.0.1:39222`；已有本地 CDP 时自动恢复 UI。

首次安装且没有原版助手：先保存工作并完全退出客户端，再运行（明确选择开启本机 CDP）：

```bash
bash install.sh install --launch
```

如果该客户端构建不支持调试启动参数，注入不可用。安装器不会修改应用包、签名、SIP，也不会强制退出客户端或自动安装 Node。正常从 Dock 打开应用未必启用 CDP；无原助手时，可用 `bash install.sh launch` 启动已完全退出的客户端。不能保证在没有 CDP 的情况下自动注入。原版助手可保留；若其 UI 也成功加载，可能出现重复 Badge。

## v1.2.1 修复

**安装器 r2：** 重复安装时复用配置未改变的 LaunchAgent；配置改变时等待旧服务真正注销，再注册新版。遇到服务在重启时消失或暂时注册冲突会有限次重试，并通过进程 PID 验证后台实际启动。渲染器仍为 1.2.1；不改双环或 Work 标记。此修正已通过模拟 launchctl 测试，真实 macOS 重复安装仍需验证。

- 安装器在用户域启用 LaunchAgent，检查旧服务停止结果；遇到重复注册冲突时检查实际状态并重启本服务，无需 sudo。
- 适配原生 `data-sidebar-chatgpt-conversation-key` 和 `data-app-action-sidebar-thread-id`，保留不同 ID 命名空间。
- 只读查询本机 Codex 目录：针对可见的 ChatGPT 会话 ID，在 `~/.codex/sqlite/codex.db`（或 `codex-dev.db`）的 `local_thread_catalog` 中检查 `source_kind=chatgpt`、`conversation_origin=tpp`；针对可见、本地主机的 Codex 会话，仅在最新 `state_N.sqlite` 的 `threads` 表检查同 ID 是否具有正数 `tokens_used`。两种证据分别计数为 `catalogWork`、`localCodex`。不会读取标题、聊天正文、凭证或账户 ID，也不会修改数据库。尊重 `CODEX_HOME`。若数据库、字段或 ID 不匹配则跳过；不把普通 Chat 的 token 数量当作 Work 证据。
- `doctor` 增加 `nativeCloudIds`、`nativeLocalIds`、`catalog`、`localDb`、`catalogWork`、`localCodex`。标记约每 6 秒复查。旧手动标题记录仅在标题唯一且存在稳定 ID 时迁移。
- `tpp` 为目前公开客户端报告中记录的 Work 来源标记，并非官方稳定 API；旧 Chat 转 Work 的混合对话如果目录没有记录该来源且无其他明确证据，仍可能无法自动识别。已执行的本地 Codex 不等同于云端 Work，诊断单独区分。模拟 SQLite、Chromium 及 launchctl 测试通过，真实 macOS 客户端待验证。

## 自动分类原理 / Automatic classification

1. 读取对话行上的明确模式或历史 Work 属性（只接受明确的 `work`/`chat` 或已使用 Work 的布尔标识）。
2. 可选兼容层：读取单个 DOM 对话行附近的 React props，按字段白名单读取模式、历史状态和会话 ID；只检查最多五层相邻组件，且上层记录需要匹配当前行身份。该接口未经官方支持，真实字段未核实。
3. 若原生 Recents 区域明确暴露已选中的 Work 筛选属性，自动学习该范围内的稳定会话 ID。未证明已选中时不使用。没有稳定 ID 的自动识别只在当前明确证据存在时显示，避免依靠标题长期匹配。
4. 已确认且有稳定 ID 的 Work 历史标记保留在本机 localStorage。为兼容旧版，旧版手动确认的标题记录仍可使用，但不新增自动标题映射。重名或改名可能影响旧记录。

不把模型名称、蓝色 Token 方块、标题关键词、额度变化、普通工具调用当作 Work 证据；仅对原生本地 Codex ID 匹配真实本地执行记录。若新版没有暴露所需元数据，未知对话不会显示黄点。**当前版本使用明确的元数据及本机目录匹配，但尚未在实际目标客户端验证数据库字段和混合会话的覆盖情况，不能保证自动识别所有过去的 Work 会话。** 原生筛选自动学习也取决于客户端是否暴露明确状态，未经过真实客户端验证。

## 维护 / Maintenance

```bash
bash install.sh doctor
bash install.sh uninstall
```

诊断输出包含版本、后台服务状态、CDP、双环及分类计数（`rows`, `stableIds`, `autoProps`, `autoFilter`, `explicitWork`, `catalogWork`, `localCodex`, `catalog`, `localDb`, `marked`, `unknown`）。不会输出聊天正文或完整对话列表。

安装路径：`~/Library/Application Support/ModernCodexUsageBadge`。日志：`~/Library/Logs/ModernCodexUsageBadge.log`。卸载不删除原插件或聊天记录；已注入的 UI 可能在窗口刷新/重启前仍存在，本地分类记录可能保留。后台助手启动后每分钟通过已登录 Codex CLI 查询 `account/rateLimits/read`，正常与 OpenAI 服务通信；不另行上传诊断或对话数据，不读取认证文件、Cookie、API Key 或聊天正文。不提供远程自动更新。

## 开发 / Development

```bash
node --check renderer.js
node --check agent.cjs
node --check setup.cjs
bash -n install.sh
node tests/test.cjs
```

额外浏览器测试依赖 Python Playwright、Chromium 和 websockets，测试使用合成数据和模拟本地 CDP，不读取用户真实会话：`python tests/markers_test.py`, `python tests/auto_test.py`, `python tests/command_test.py`。Linux 测试通过不等于 macOS launchd 或真实客户端测试通过。发布前需确认实际 UI 注入、自动模式识别和安装/卸载行为。

## 文件结构

- `install.sh`：唯一用户安装与维护入口
- `setup.cjs`：用户级后台助手安装及诊断
- `agent.cjs`：本地 CDP 连接及 Codex 配额读取
- `renderer.js`：双环 UI、自动分类和持久化
- `AGENTS.md`：提供给能运行本机终端的编码代理的安装说明
- `tests/`：合成测试

许可 / License：采用 [MIT License](LICENSE)，Copyright (c) 2026 Ming Lin。第三方代码（如有）仍适用其原始版权及许可声明。
