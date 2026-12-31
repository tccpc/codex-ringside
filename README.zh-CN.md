<div align="center">

# Codex Ringside

**为 Mac 版 Codex 装上「一键切换栏 · 实时速率表 · 用量透视 · 重置雷达 · 智能选档 · 任务底栏 · 氛围背景」**

[English](README.md) · **简体中文**

<p>
  <a href="https://github.com/tccpc/codex-ringside/releases/latest"><img src="https://img.shields.io/github/v/release/tccpc/codex-ringside?style=flat-square&color=087c60&label=Release" alt="Latest Release"></a>
  <img src="https://img.shields.io/badge/macOS-13%2B%20(Apple%20Silicon%20%26%20Intel)-1f2328?style=flat-square&logo=apple&logoColor=white" alt="macOS 13+">
  <img src="https://img.shields.io/badge/Install-Zero%20Dependencies-2563eb?style=flat-square" alt="Zero Dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-657380?style=flat-square" alt="MIT License"></a>
</p>

也在 Mac 上用 Antigravity？[Antigravity Ringside](https://github.com/tccpc/antigravity-ringside) 提供额度圆环、实时生成速率和项目任务栏，可与 Codex Ringside 同时使用。[下载最新版](https://github.com/tccpc/antigravity-ringside/releases/latest)

<p>
  <a href="#30-秒快速安装">⚡ 一键安装</a> ·
  <a href="#核心功能一览">✨ 功能与动画演示</a> ·
  <a href="#自动更新迁移与运维">🔄 自动更新与运维</a> ·
  <a href="#安全与隐私">🔒 安全与隐私</a> ·
  <a href="#开发与参与贡献">🛠 参与贡献</a>
</p>

<p><sub>非官方开源社区插件，与 OpenAI 无关。不修改应用签名包，随时可一键卸载并恢复原状。<br>部分额度圆环设计参考 <a href="https://github.com/Lorie7813/codex-usage-card">Codex Usage Card</a>，详见 <a href="NOTICE">NOTICE</a>。</sub></p>

<br>

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/background-settings.png" width="880" alt="Codex Ringside 全景效果：侧栏额度圆环、背景设置面板与桌面视觉增强">

</div>

---

## 为什么大家都在用 Codex Ringside？

原版 Mac 桌面端 Codex 很好用，但高频重度使用时会遇到几个痛点：**切模型/思考强度要连点好几次下拉菜单**、**不知道这一轮输出有多快**、**看不清每个任务到底烧了多少 Token**、**小改动忘降档白白烧额度**、**多项目并行时切窗口费劲**。

Codex Ringside 就是为了把这些高频体验一次补齐：

| 优势 | 带给你的体验 |
| --- | --- |
| ⚡ **零门槛一键装** | 一条命令搞定，**自带专用 Node 与预编译原生 helper**，无需安装 Node、npm、Homebrew、Xcode 工具或输入 `sudo` |
| 🎯 **高频操作一步直达** | 输入框底部直接点选模型、思考强度、Fast / Ultra Fast，多项目任务分组停靠底栏，切换不再翻菜单 |
| 📊 **额度与速度全透明** | 侧栏圆环实时显示剩余额度与余额，悬停看本机任务/模型 Token 与等价美元估算，还能实时盯紧 `tok/s` 与首 Token 延迟 |
| 🧠 **智能省额度不费心** | 新任务首条草稿自动评估难度并匹配思考强度、模型与速度；更有全站重置预测雷达，帮你把握消耗节奏 |
| 🛡 **无侵入、隐私克制** | **不改动 `app.asar` 与应用签名**；本机用量只缓存在内存、默认本地规则判断草稿、零遥测，卸载后还原原生图标 |

> [!TIP]
> **系统要求**：macOS 13 或更高版本（Apple Silicon 与 Intel 通用）及已登录的兼容桌面客户端。开发验证宿主为 `/Applications/ChatGPT.app`（`26.1027.30824`）；其他版本依赖相同内部结构。命令行与设置面板目前使用中文。

---

## 30 秒快速安装

### 方式一：终端一键安装（推荐）

复制下面这一条命令粘贴到 macOS 终端即可（自 `0.2.0` 起提供）：

```bash
curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash
```

脚本会自动识别你的真实芯片架构（即使终端运行在 Rosetta 下），通过 HTTPS 下载对应架构发行包并校验 SHA-256，安装到当前用户目录，**不会影响你的系统 Node、Homebrew 或终端配置，也不会强关正在使用的客户端**。

安装后如果侧栏圆环还没出现，保存当前工作，用 `⌘Q` 退出客户端再重新打开原图标即可。

<details>
<summary><b>更多安装选项（观察模式、自定义应用路径、先审阅脚本、指定版本）</b></summary>

- **观察模式**（禁用自动重开接管，完全手动重开客户端）：
  ```bash
  curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash -s -- --observe
  ```
- **应用不在默认路径**（先导出路径再执行一键安装）：
  ```bash
  export CODEX_RINGSIDE_APP="/Applications/ChatGPT.app"
  ```
- **先下载审阅脚本或指定版本**：从 [Releases](https://github.com/tccpc/codex-ringside/releases) 下载 `install.sh`，阅读后运行 `/bin/bash install.sh` 或加上 `--version 0.8.1`。
- **常用运维命令**（无需 npm）：
  ```bash
  "$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
  "$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
  ```

</details>

### 方式二：让 AI 助手帮你安装

把下面整段提示词复制给能在你的 Mac 上执行命令的 AI 助手：

```text
请帮我在这台 Mac 上安装 Codex Ringside：https://github.com/tccpc/codex-ringside
先阅读 README，说明安装内容和本机调试端口的用途。
检查 macOS 13+ 和已登录的兼容客户端，不支持时停止。
使用 README 的一键安装入口；安装包自带 Node 和 helper，不要为此安装 Homebrew、Node 或 Xcode 命令行工具。
保留已有设置；应用不在默认位置时，先 export CODEX_RINGSIDE_APP 为检测到的路径。
安装后运行："$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
告诉我后台是否正常、圆环是否显示，并给出卸载命令。
需要重开客户端时提醒我保存工作后手动操作，不要主动关闭或强制结束客户端。
```

<details>
<summary><b>方式三：开发者 npm / 源码安装 & 安装目录说明</b></summary>

如果你本机已安装 **Node.js 22+ 与 Xcode Command Line Tools**：

```bash
npx codex-ringside@latest install
```

此方式在本机编译 Swift helper，无 npm install 生命周期钩子（仅下载不会启动后台）。如果 `npx` 因 Homebrew 动态库缺失崩溃，请直接使用方式一。npm 用户可用 `npx codex-ringside@latest <命令>` 执行状态查询、背景设置与卸载。

| 路径 | 说明 |
| --- | --- |
| `~/Library/Application Support/CodexRingside` | 主程序、专用 Node 及许可证（一键安装）、helper、设置与状态 |
| `~/Library/LaunchAgents/com.codexringside.agent.plist` | 用户级后台守护任务 |
| `~/Library/Logs/CodexRingside` | 后台与自动更新日志 |
| `~/Library/Application Support/CodexRingside Backups` | 安装与升级迁移备份 |

宿主应用路径按 `CODEX_RINGSIDE_APP` → 旧变量 `CODEX_PLUS_APP` → 已保存路径 → `/Applications/ChatGPT.app` 顺序解析。

</details>

---

## 核心功能一览

下面每一项功能均附有**基于项目真实 UI 源码渲染**的交互动画或截图（使用脱敏模拟数据，方便直接预览操作手感）。

### 1. 输入框一键切换模型、思考强度与速度

**告别层层下拉菜单**：常用模型、思考强度（6 档）与加速档位直接摊开在输入框底部，点一下就能切换，而且只影响当前草稿或会话，不改动全局默认。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/quick-picker-demo.gif" width="840" alt="快捷栏一键切换思考强度、Fast / Ultra Fast 速度与二维矩阵同时切换模型和强度（模拟数据）">
  <br><sub>演示：点击切强度 → 点单/双闪电切速度 → 点当前模型展开二维矩阵，一格同时切换模型与强度（模拟数据）</sub>
</p>

- **单步直达**：点另一个模型保留当前强度，点强度保留当前模型。默认将原生模型按钮精简为 `…`，点击仍可打开 Codex 原生菜单。
- **二维矩阵一次换两项**：悬停模型名或点击当前高亮模型（或聚焦后按 `Enter`，方向键移动、`Enter` 确认、`Esc` 退出），即可在 `模型 × 强度` 网格中预览并一键同时切换两项。不支持的组合标记横线；Codex 所需的 Ultra 确认照常提示。
- **双闪电速控**：单闪电为 **Fast**，双闪电为 **Ultra Fast**，再次点击已亮图标恢复标准速度。当前模型不支持某加速档时，悬停灰色闪电可点击菜单底部带模型名的组合同时切换（加速可能消耗更多额度；**Ultra Fast 与思考强度 Ultra 相互独立**）。
- **固定常用模型**：在「外观与布局 → 模型与强度快捷栏」可单独或同时固定「左侧常显模型」「右侧常显模型」并在重启后保留。默认为「自动」：来回切换两模型时保持原位，有空位时优先显示本窗口手动切换次数最多的模型（关窗清零）。切到第三个模型且空间足够时会并排展示。
- **平滑过渡与自适应**：自动切换时高亮和刻度平滑滑移，手动点选与发送始终立即生效；系统开启「减少动态效果」时自动跳过动画。窗口变窄时逐步折叠，为原生控件留足空间。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/quick-picker.png" width="840" alt="强度优先、刻度、极简与模型优先四种快捷栏布局（模拟数据）">
  <br><sub>四种内置布局，可在「外观与布局 → 模型与强度快捷栏」即时切换并持久化</sub>
</p>

| 布局 | 操作方式 |
| --- | --- |
| **强度优先（默认）** | 左侧选强度，中间切速度，右侧选模型，不可选档位变灰 |
| **刻度** | 悬停预览，点击或拖动松开确认；按 `Esc` 或在刻度外松开取消 |
| **极简** | 仅显示当前强度与模型，悬停或点击展开可选列表 |
| **模型优先** | 保留原有从左到右「模型 → 强度 → 速度」顺序 |

两个显示开关均默认开启：关闭「精简原生模型按钮」可恢复原生完整按钮并保留快捷栏；关闭「模型与强度快捷栏」则仅保留 Codex 原生控件（再次开启时自动恢复此前的精简偏好）。

---

### 2. 实时输出速率与首 Token 延迟（TTFT）

**这轮生成到底有多快？卡在思考还是卡在工具？** 在「外观与布局 → 模型与强度快捷栏」开启「显示生成速率」后，输入框底部会并排显示实时 `tok/s` 标签，悬停或聚焦即可展开 **8 项性能指标**。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/throughput-demo.gif" width="820" alt="输入框实时输出速率标签与 8 项生成速度详情面板（模拟数据）">
  <br><sub>演示：流式输出实时更新速率与 ≈ 首 Token 延迟，悬停查看 8 项详情，完成后自动替换为精确 TTFT（模拟数据）</sub>
</p>

- **8 项独立指标**：对比**近期均速**（近 10 秒有效生成）、**本轮均速 / 上轮均速**、**历史均速**（同模型同档位近最多 10 批），并完整展示**输出 Token**、**首 Token 延迟（TTFT）**、**生成耗时（估算）**、**工具耗时**与**总耗时**。
- **动态首字延迟反馈**：流式输出期间用 `≈` 标记从任务开始到首条助手消息启动的估算耗时；若先出现思考事件则标为「首段回复耗时」。官方 TTFT 就绪后立即替换临时值，且只有正式 TTFT 参与速率计算。
- **速率标签宽度固定**，默认关闭。开启后，草稿或暂无匹配样本时显示 `— tok/s`。窗口变窄时，快捷栏会先缩小间距，再隐藏模型图标。仍放不下全部快捷按钮时，才隐藏速率标签。

<details>
<summary><b>展开查看速率估算口径与账号边界说明</b></summary>

- Token 数分批到达，计算时会扣除已记录的工具等待与已知首 Token 延迟；优先使用本轮用量记录，旧日志仅在同一轮、同一提供方内核对快照（不完整日志的输出量为估算值）。这是基于本机会话事件的估算值，非服务端官方计时。
- 若在首段回复前先调用工具或收到完整用量批次，TTFT 会延后至本轮结束确认；结束后无官方 TTFT 时显示 `—`。
- 仅合并同一会话、服务商、模型和速度档位的样本，不使用跨会话参考值。连续发送时标签保留仍有效的近期均速，本轮统计立即重置；距上一轮结束超过 10 分钟后发新请求会清空旧样本。
- 切换账号会清空测量窗口。后台重启或升级后，确认同一账号与登录文件时保留原统计边界；检查点缺失或无效可能使旧会话延迟到下次请求才显示速率。

</details>

---

### 3. 侧栏额度圆环 & 本机 Token 用量分析

**不用打开网页后台，余量与消耗一眼看清。** 侧栏额度圆环取代原生用量图标。悬停可临时查看每个任务、每个模型在本机消耗的 Token 与等价美元估算。左键或右键点击圆环都能固定同一面板，再点圆环、点击面板外或按 `Esc` 即可关闭。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/local-usage-demo.gif" width="492" alt="悬停额度圆环查看本机用量：今日、近 7 天、每日下钻与模型明细（模拟数据）">
  <br><sub>演示：悬停双圆环 → 切换「近 7 天」→ 打开「每日」下钻高峰日期 → 切换「模型」视图（模拟数据）</sub>
</p>

- **直观额度圆环**：账号返回几个有效窗口就画几个圆环（如 5 小时 / 周），自动按余量从青绿渐变过渡至黄橙（≤50%）和橙红（<10%）。悬停详情显示套餐、各窗口重置时间、可用重置卡及额度余额（取整分组显示，零余额显示 `0`，无限额显示「不限额」，纯余额账号显示余额摘要而非虚构百分比环）。数据过期（超过 150 秒）、断连或切换账号会自动清空旧值。
- **多维用量透视**：默认查看**今日**，可切换**近 7 天**（含今天）或**当前额度周期**。支持在**任务**、**模型**、**每日**三个视图间切换，点击某天即可下钻查看当天明细；任务超过 8 项时支持按标题或无标题短编号搜索。
- **趋势图与占比条**：两张小图呈现 Token 与估算费用趋势，进度条直观对比**缓存命中占输入比例**和**推理占输出比例**。数量自动按「万」「亿」缩写（最多两位小数），悬停可看精确值。
- **面板底部**的「自动选择」和「外观与布局」分别直达对应设置页，点返回按钮可回到用量面板。「用量菜单」打开官方菜单，保留「管理用量」。旧版客户端若无兼容的原生用量按钮，显示独立圆环并隐藏「用量菜单」。卸载后自动恢复原图标。
- **聚焦圆环后**，按 `Tab` 进入面板，按 `Enter` 或空格固定面板。若有「用量菜单」，按 `↓` 聚焦该按钮，再按 `Enter` 打开。

<details>
<summary><b>展开查看本机统计与 API 等价美元估算规则（含静态视图参考）</b></summary>

- **统计范围**：总 Token = 输入（含缓存命中）+ 输出（含推理）。自动合并同一任务的续写日志，重复归档仅计一次（优先保留带速度记录的副本）；与主任务共用会话 ID 的子代理计入主任务。
- **费用估算**：按每次请求的模型与记录速度档位，采用内置 [OpenAI API 文本单价](https://developers.openai.com/api/docs/pricing.md)估算等价美元。**Fast**（含旧称 Priority）与 **Ultrafast** 分别计价，未记录速度时按标准价；加速加价不影响 Token 总数。缓存写入按 30 分钟计算，不含工具费。无对应报价显示 `—`，金额旁的 `*` 表示仅包含已计价部分。
- 统计仅覆盖**这台 Mac** 上的记录，可能与账号全局用量和实际扣费存在差异。账号匹配规则与缺失提示见[安全与隐私](#安全与隐私)。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/local-usage.png" width="380" alt="本机用量静态面板参考（模拟数据）">
</p>

</details>

---

### 4. 全站重置预测雷达

**额度快见底了，要不要等全站重置？还是现在放心用？** 默认开启的「重置雷达」匿名聚合公开的重置预测与历史公告，在用量面板里展示重置节奏。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/reset-radar-demo.gif" width="492" alt="侧栏圆环脉冲角标与纯中文全站重置雷达面板（模拟数据）">
  <br><sub>演示：圆环右上角脉冲状态角标 → 悬停见摘要条 → 点击切到纯中文「重置雷达」查看预告、间隔与公告（模拟数据）</sub>
</p>

- **用量面板**的「额度与用量」视图内提供紧凑摘要条，点击即可切换至「重置雷达」Tab，查看未来 **24 小时 / 6 小时**概率与置信区间、官方定时预告倒计时、纯中文状态总结、距上次重置与近期中位间隔进度条、模型实时准度（24h 技巧分）及安全外链。
- **公告自动分类翻译**：最近全站记录以简体中文呈现，自动标注 **常规重置** / **重置卡** 标签，悬停可查看英文原文。
- **克制的界面内角标提醒**：出现**官方定时预告**、**前兆线索/暗示推高概率**、**24h 概率达阈值（默认 40%）**或**刚刚完成重置/发放重置卡**时，侧栏圆环右上角亮起脉冲状态角标，并结合你当前剩余额度给出中文消费建议。浏览雷达后收敛为静态圆点，**不弹 Toast，不发系统通知**。
- **随时自定义**：在「外观与布局 → 全站重置预测提醒」可一键关闭，或自由调节高概率提醒阈值（`20%`–`80%`）。
- **匿名只读**：后台最多每 5 分钟匿名请求一次 [Codex Forecast](https://codex.lunarwerx.com/)（`/api/v1/forecast`、`/stats`）与 [Codex Resets](https://codex-resets.com/zh-CN)（`/api/v1/status`、`/api/v1/resets`、`/zh-CN.md`）公开数据，不携带任何账号、对话或本机信息。

---

### 5. 新任务自动选择思考强度、模型与速度

**改个错别字不用动用 Astra Ultra，重构全站也不必每次手动升档。** 将鼠标悬停在侧栏圆环上，点击面板底部的「自动选择」。开启后只需直接写需求，Ringside 会只针对**新任务的首条草稿**自动匹配合适档位。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/auto-effort-demo.gif" width="840" alt="新任务首条草稿随任务复杂度自动平滑切换模型、思考强度与速度，手动选择后锁定不被覆盖（模拟数据）">
  <br><sub>演示：改错别字 → 复杂排查 → 并行重构自动滑移档位；手动点选「极高」后继续编辑仍锁定在「极高」（模拟数据）</sub>
</p>

- **只在首条草稿介入，手动永远优先**：输入或粘贴后立即在本地生效，手动点选过档位后本条草稿不再自动覆盖；后续追问保持不变，全局默认值不受影响。
- **六档范围自由控**：支持**轻度 → Ultra** 六档范围调节（默认**轻度到极高**），拖动端点或点击刻度即可设置；上下限相同可锁定档位，或在草稿中单独写一行 `思考强度：高` 显式指定（仍受范围、模型支持与 Codex 确认限制）。
- **模型与速度独立开关**：「跨模型自动选择」与「自动选择速度」默认关闭，可分别按需开启；两者依据任务本身难度决策（即使把最低强度调高，改错别字仍走简单任务的模型与速度）。可单独设定「最低模型 / 最高模型」边界，面板会实时预览调整结果。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/auto-effort-settings.png" width="440" alt="自动选择完整设置面板：六档滑块、判断模型、跨模型上下限与速度权限（模拟数据）">
  <br><sub>悬停侧栏额度圆环 → 面板底部「自动选择」（默认关闭，开启后持久化保存）</sub>
</p>

| 任务难度 | 预填执行模型 | 自动选速偏好（需分别勾选权限） | 典型草稿示例（本地规则参考） |
| --- | --- | --- | --- |
| **简单（轻度）** | GPT-6 Luna | 标准 | `修正 README 中的错别字`、`hi`、`1+1` |
| **常规（中）** | GPT-6.2 Sol | Fast → 标准 | `给首页增加一个按钮` |
| **复杂（高）** | GPT-6.3 Astra | Ultra Fast → Fast → 标准 | `排查登录崩溃的根因` |
| **极高** | GPT-6.3 Astra | Ultra Fast → Fast → 标准 | `帮我重构整个项目`、`重做全站 UI，保持交互不变`、`设计生产环境数据库零停机迁移方案` |
| **Max** | GPT-6.3 Astra | Ultra Fast → Fast → 标准 | `严格证明同一个分布式协议的安全性，穷举验证边界条件` |
| **Ultra** | GPT-6.3 Astra | Ultra Fast → Fast → 标准 | `重构整个项目的 UI 和交互`、`并行完成三项独立任务，分别重构缓存、排查内存泄漏和进行安全审计` |

<details>
<summary><b>展开了解：本地规则 vs 判断模型、外发隐私提示与模型排序说明</b></summary>

- **默认「本机规则」**：输入即判、零延迟、零额外额度，草稿文字**完全留在当前窗口**。常见问候（如 `hi`、`你好`）和简单算式直接判为简单任务；继续补充真实需求后会按完整草稿重新评估。
- **可选「判断模型」**：推荐先试 GPT-6 Luna（也可选 GPT-6.2 Sol）。**注意：选择判断模型会在提交前发送最多 4,096 个字符的首条草稿（长文本取首尾）到内置 Codex CLI 进行临时只读判断，并消耗额外额度。** 插件不附加文件、历史消息或项目内容，也不写入日志。输入停顿约 0.5 秒且有焦点时后台复核，频繁修改时后续间隔约 4 秒；提前发送、超时、不可用、明确指定强度、上下限固定或本地已明确判为 Ultra 时保留本机结果。
- **模型边界排序**：按 `Luna → Terra → Sol → Astra` 排序，同系列旧版在前；设定边界后仅在区间内选择最接近偏好且支持允许强度的模型，无可用组合时不修改原选择。
- **速度权限**：需在「自动选择速度」下分别勾选 Fast 和 Ultra Fast（两者均[消耗额外额度](https://learn.chatgpt.com/docs/agent-configuration/speed)），均未勾选时仅使用标准。无法确认速度权限或受组织管控时保持原设置。
- 规则参考 [OpenAI 推理强度指南](https://developers.openai.com/api/docs/guides/reasoning#reasoning-effort)与 [Codex 模型指南](https://developers.openai.com/codex/models/)，两种判断方式均可能误判。

</details>

---

### 6. 底部项目任务标签栏

**多项目同时跑多个任务，不用再在侧栏上下翻找。** 窗口底部按项目分组停靠活跃任务，一眼分辨哪些在跑、哪些做完了等你验收、哪些卡在等你点确认。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/task-tabs-demo.gif" width="840" alt="底部项目任务标签栏：运行中/待验收/待确认状态、右键固定项目与点击切任务（模拟数据）">
  <br><sub>演示：右键「移动端」固定到左下角独立区 → 点击绿色对勾「验收动效」切换任务并消除未读标记（模拟数据）</sub>
</p>

- **三色状态一眼辨识**：**蓝色转圈** = 运行中；**绿色对勾** = 待验收（未读）；**橙色图标** = 待确认或待输入。即使任务只出现在折叠的「最近」中，完成后也能正确更新状态（无法确认结束时保留运行中，避免误隐）。
- **项目直达与独立固定**：左键点项目名直接在该项目开新聊天，同时在侧栏滚动并短暂高亮定位；右键（或聚焦按 `Shift+F10`）选择**固定到底栏**可将项目（含空项目）按顺序固定在左下角独立滚动区，与客户端原生「置顶」互不影响。也可在侧栏项目名上右键直接固定。
- 在「外观与布局 → 底部任务栏」或底栏最右侧的设置按钮中，可选**仅有任务时（默认）**、**项目常显**或**关闭标签栏**。底栏关闭时，从侧栏固定项目会自动恢复「仅有任务时」。
- **范围说明**：仅展示 Codex 侧栏已加载的本地任务（含项目折叠后仍保留的行），不打开项目文件或对话数据库。

---

### 7. 自定义背景、桌面壁纸对齐与系统毛玻璃

**让编码界面更有你的个人风格。** 首次安装即自动启用内置渔船壁纸预设（铺满、缩放 134%、左上对齐、零模糊零透明），升级、重装与迁移会完整保留你的现有配置与图片。

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/background-demo.gif" width="800" alt="实时切换自定义背景来源、透明模糊滑块、桌面壁纸、毛玻璃与浅色外观模式（模拟数据）">
  <br><sub>演示：内置壁纸 → 调节透明度与模糊 → 切换桌面壁纸 → 系统毛玻璃回退 → 同步切换浅色外观模式（模拟数据）</sub>
</p>

| 来源 | 效果说明 |
| --- | --- |
| `default` **关闭** | 恢复 Codex 原生纯色背景 |
| `image` **图片** | 任意自选图片，支持铺满、适应、拉伸、居中、平铺、拖拽移位、滚轮缩放、裁剪与亮度/对比度/饱和度调色 |
| `wallpaper` **壁纸** | 读取 macOS 桌面壁纸，按窗口在屏幕上的实时位置精准对齐 |
| `glass` **毛玻璃** | 调用系统原生毛玻璃；窗口失焦、不透明或过大时自动回退为模糊壁纸，避免突兀跳成纯色 |

- **外观模式**可选跟随系统、浅色或深色，与客户端设置实时同步。
- **编辑图片**时，悬停侧栏圆环，打开「外观与布局」，点击背景预览图即可更换图片、裁剪、调整位置和调色。按 `Esc` 逐级退出裁剪和编辑，返回时保留已应用的调整。
- **内置浏览器与 Webview 护盾**：自动识别内置浏览器侧栏、主内容区及内嵌 Webview，保留其原生不透明底色并实时跟随尺寸与圆角变化。终端、代码块、画布与嵌入网页同样保持原样。
- **图片自动备份**：通过面板或 CLI 选图后会自动复制一份到 `CodexRingside/user-images`，移动或删除原图也不影响显示。

<details>
<summary><b>展开查看背景 CLI 命令、推荐壁纸网站与使用限制</b></summary>

#### CLI 控制（5 秒内生效）

```bash
# 设置图片、透明度与模糊
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background image ~/Pictures/photo.jpg --transparency 50 --blur 8

# 保持当前来源，仅调整布局/缩放/位置或裁剪（左,上,宽,高 百分比；--crop none 取消）
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --layout contain --zoom 120 --y 20
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --crop 10,0,80,60

# 关闭自定义背景
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background default
```

不带参数运行 `background` 可打印当前配置；`--help` 查看完整参数，`--version` 查看版本。

#### 推荐壁纸网站

| 网站 | 特点 |
| --- | --- |
| [Wallhaven](https://wallhaven.cc/) | 综合壁纸图库，支持关键词、分辨率与宽高比筛选 |
| [WallpaperHub](https://www.wallpaperhub.app/) | Windows、Surface 与 Fluent Design 风格高清壁纸 |
| [Peapix](https://peapix.com/) | Bing 每日壁纸与 Windows Spotlight 风景摄影 |
| [Unsplash](https://unsplash.com/wallpapers) | 高质量摄影壁纸，覆盖自然、旅行、建筑等主题 |
| [Pexels](https://www.pexels.com/search/desktop%20wallpaper/) | 桌面、4K 与深色系摄影壁纸分类丰富 |

#### 已知限制

- 宿主窗口属性由主进程控制，不改官方包无法实现无模糊真透明；原生毛玻璃仅在窗口聚焦、未开启不透明窗口且小于 3840×2160 物理像素时生效（否则自动回退模糊壁纸）。
- 动态/航拍壁纸通过系统接口只能拿到静态图，建议需要精确匹配时改用 `image` 来源。切换桌面空间后壁纸最多需 60 秒刷新，拖动窗口时可能有轻微跟随延迟。
- 宿主客户端大版本更新可能影响 DOM 识别、额度读取或主题同步，遇到异常可先关闭背景或卸载。

</details>

---

## 自动更新、迁移与运维

### 自动更新（默认开启）

后台启动约 1 分钟后检查 GitHub 最新稳定发行版，之后每 **6 小时**检查一次；发现新版本后自动下载对应架构安装包、校验 SHA-256 与版本/运行时，由独立任务平滑替换程序与专用 Node 并**只重启插件后台，不关闭你的 Codex 窗口**。跳过草稿、预发行与降级；失败后 1 小时重试，启动未就绪时自动回滚至备份。

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update           # 立即检查并更新
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --check   # 仅检查不安装
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --disable # 关闭自动更新
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --enable  # 开启自动更新
```

更新日志位于 `~/Library/Logs/CodexRingside/update.log` 与 `update.err.log`。指定版本安装后仍会跟随正式版，如需固定版本请执行 `update --disable`。

### 状态诊断与故障排查

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
```

| 关键字段 | 含义 |
| --- | --- |
| `agent: "running"` | 后台守护进程正常运行 |
| `cdp.windows[].card.placed` | 侧栏额度圆环已挂载（`replacesNative: true` 表示原地替换官方图标） |
| `cdp.windows[].background.applied` | 背景已生效（`nativeGlass: false` 表示宿主当前暂停毛玻璃） |
| `cdp.windows[].taskTabs` | 底部任务栏模式、可见性、项目组数、任务数及最近是否失败 |
| `update` | 已安装/最新版本、更新开关、检查时间（Unix 毫秒）及最近错误 |
| `startup.event` / `startup.reason` | 等待或跳过启动接管的原因（含 `ageMs`、`inputIdleMs`、`desktopUpdate`、`shown`） |

> 分享 `status` 输出前请先脱敏其中的本机路径和窗口 URL。若圆环未出现，请确认已登录兼容客户端、路径正确、端口 `39222` 未被占用，并查看 `~/Library/Logs/CodexRingside`。

### 一键卸载

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
```

卸载会移除新旧后台与自动更新任务，将专用 Node、程序、设置与日志移至废纸篓，并清除当前窗口注入的界面（保留安装备份，不改动桌面应用包）。调试端口会保持到该客户端进程退出，下次正常启动后关闭。

<details>
<summary><b>展开了解：从 Codex Plus 迁移、工作原理与启动保护机制</b></summary>

#### 从 Codex Plus 迁移与备份

- 已有 Ringside 设置优先；首次迁移会保留旧版 Codex Plus 设置与图片，停用 `com.codexplus.agent`，并在 `CodexRingside Backups/install-*` 保存备份与 `receipt.json`。安装、更新与卸载共用互斥锁。卸载不删备份，确认正常后可手动清理（备份含本机路径与图片，请勿上传）。
- 迁移与重装会保留观察模式。如需重新开启自动接管，退出后台后将安装目录 `settings.json` 中的 `allowClientRestart` 改为 `true` 再重新安装。
- npm/源码用户也可运行 `npx codex-ringside@latest update`，成功后已安装副本会转为自带专用 Node 的独立包，不改动源码目录。

#### 工作原理

- **额度**：启动内置 `codex app-server`，通过 stdio 调用 `account/rateLimits/read`，每 60 秒刷新一次。
- **界面注入**：通过本机调试端口 `127.0.0.1:39222` 注入 UI，不修改受完整性校验保护的 `app.asar`。
- **启动接管**：仅在安全条件满足时将刚从原图标启动的无调试端口实例优雅退出（仅使用系统 `terminate()`，拒绝退出或 10 秒超时即放弃）并带端口重开一次。

#### 启动保护机制

- **页面/渲染进程重载**：调试端口仍可用时，后台在上下文重置瞬间立即触发快速重扫（并辅以每 5 秒定期扫描）。
- **普通启动**：仅接管首次发现不超过 8 秒的唯一新实例，且后台启动前已在运行的窗口永远不动；要求已完成启动、在前台、启动后无键鼠滚动输入、端口空闲且距上次尝试超过 120 秒。
- **桌面更新与软重启恢复**：兼容新旧构建号切换（3 分钟内）及带调试端口会话短时软重启（60 秒内，容忍进程短暂重叠）。若新进程留在后台从未展示前台窗口，启动满 3 秒后可在后台静默重开而不抢焦点；前台重开前仍需至少 1 秒无输入。刚启动即更新时允许在至少 10 秒间隔下穿透一次 120 秒冷却期。原生 helper 每秒检测进程变更，临时竞态最长重试至启动后 30 秒。

</details>

---

## 安全与隐私

- **本机调试端口无认证风险**：`127.0.0.1:39222` 仅绑定本机，但本机任何程序都可通过它在桌面渲染器内执行 JavaScript。**请勿转发、代理或暴露 39222 端口，仅在你信任其他本机软件的机器上使用。**
- **无遥测、本地优先**：任务栏仅在窗口内读取侧栏元数据，设置只保存模式和固定项目 ID 散列值；不打开项目文件或 Codex 对话数据库。`auth.json` 仅查看修改时间用于检测账号切换，不读取内容。
- 首次打开用量面板时，Ringside 从本机读取 `CODEX_HOME`（默认 `~/.codex`）下 `sessions/` 与 `archived_sessions/` 的 **JSONL 用量元数据**（环境支持时含 `.jsonl.zst`）及 `session_index.jsonl` 标题。跳过消息正文，结果仅缓存在内存中发送给当前窗口，不上传不落盘。接口返回账号 ID 时仅统计匹配会话。缺少账号 ID 时仅统计同样缺失的记录并在面板警示。
- **自动选档边界**：默认本地规则，草稿不出当前窗口。主动选择判断模型后，提交前最多将首条草稿的 4,096 个字符（长文本取首尾）经内置 Codex CLI 进行临时只读判断（会消耗额外额度），不附带文件或历史消息，也不写入日志。
- **公开接口与更新**：重置预测雷达最多每 5 分钟匿名请求公开只读接口（[Codex Forecast](https://codex.lunarwerx.com/)、[Codex Resets](https://codex-resets.com/zh-CN)）；自动更新仅访问 GitHub 公开 Release API（可用 `update --disable` 关闭），两者均不发送账号令牌、设置或本机路径。
- **图片存储**：用户图片与缓存壁纸全部保存在本机 `CodexRingside/user-images` 与 `CodexRingside/background`。

完整说明与漏洞反馈方式见 [SECURITY.md](SECURITY.md)。

---

## 开发与参与贡献

开发与源码构建需要 **Node.js 22+** 与 **Xcode Command Line Tools**（普通用户一键安装无需这些工具）。项目无运行时 npm 依赖。

```bash
git clone https://github.com/tccpc/codex-ringside.git
cd codex-ringside
npm ci --ignore-scripts
npm run verify
```

- `npm run verify`：执行语法检查、全部单元测试以及真实打包后的 CLI 与 Swift 源码编译验证。
- `npm run build:standalone`：构建当前架构的独立发行包。
- `npm run check:standalone`：在隔离环境（系统开发工具不可用）下用包内真实 Node 和 helper 验证安装、重装与回滚。
- **离线调试卡片 UI**：在仓库根目录运行 `python3 -m http.server 4173 --bind 127.0.0.1`，访问 `http://127.0.0.1:4173/test/fixtures/card.html`（模拟数据与渐变图）。

欢迎提交 Issue 与 PR！请查阅：
[贡献指南 (CONTRIBUTING.md)](CONTRIBUTING.md) · [发布指南 (docs/RELEASING.md)](docs/RELEASING.md) · [更新日志 (CHANGELOG.md)](CHANGELOG.md) · [MIT 许可证 (LICENSE)](LICENSE) · [上游署名 (NOTICE)](NOTICE)
