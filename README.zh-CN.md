# Codex Ringside

[English](README.md) · 简体中文

![背景设置](https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/background-settings.png)

在 Mac 版 Codex 的输入框底部，一键切换模型、思考强度和速度。悬停在侧栏的额度圆环上，可查看剩余额度、重置时间，以及每个任务和模型在本机消耗的 Token。点击圆环，在「自动选择」里开启自动选择思考强度，或在「外观与布局」里调整快捷栏、背景和底部任务栏。悬停面板中的「用量菜单」保留了官方的「管理用量」等操作。

这是非官方插件，与 OpenAI 无关。原理参考 [Codex Usage Card](https://github.com/Lorie7813/codex-usage-card)，署名见 [NOTICE](NOTICE)。

## 本机用量

悬停在额度圆环上，默认查看**今日**用量。可切换到**近 7 天**（含今天），或选择当前额度周期。周期起点由接口返回的重置时间减去窗口时长得出。每日统计和重置时间使用同一系统时区。

- 切换**任务**、**模型**或**每日**查看明细。点击日期可查看当天的任务和模型。任务超过 8 项时，可搜索任务名或无标题任务的短编号。
- 两张小图分别显示 Token 和估算费用的变化趋势。下方的进度条显示缓存命中占输入的比例，以及推理占输出的比例。
- Token 数达到一万或一亿时用“万”或“亿”显示，最多保留两位小数。悬停在数字上可查看精确值。
- 总 Token 数等于输入加输出。输入已包含缓存命中，输出已包含推理。同一任务的多段日志合并统计，重复归档只计一次。与主任务共用会话 ID 的子任务计入主任务。
- 按模型和每次请求的速度档位，使用内置的 [OpenAI API 文本单价](https://developers.openai.com/api/docs/pricing.md)估算等价美元。Fast（含旧称 Priority）和 Ultrafast 分别计价，未记录档位时按标准价。加价只影响金额，Token 数不变。
- 缓存写入按 30 分钟计算，不含工具费。模型或档位没有对应报价时，该次用量不计入金额。无可用价格时显示“—”，星号表示金额仅包含已计价部分。

统计仅覆盖这台 Mac 上的记录，可能与账号总用量和实际扣费有差异。账号匹配规则及记录缺失提示见[隐私](#隐私)。

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/local-usage.png" width="396" alt="按任务查看本机用量（模拟数据）">

## 底部任务标签

窗口底部按项目排列任务标签，点击标签就能通过 Codex 原生侧栏切到对应任务。蓝色转圈表示运行中，绿色对勾表示待验收（未读），橙色图标表示待确认或待输入。打开任务后，未读标记可能随之消失。标签栏只识别侧栏已加载的本地任务，包括项目折叠后仍保留的任务。

点击侧栏圆环，进入「外观与布局」→「底部任务栏 · 项目分组」，选择「仅有任务时」（默认）、「项目常显」或「关闭标签栏」。也可以从标签栏右端的设置按钮进入。

右键点击左侧项目名，选择「固定到底栏」，空项目也能直接固定。再次右键可选「取消底栏固定」。这不影响客户端原有的「置顶」操作。标签栏已关闭时，固定项目会恢复「仅有任务时」模式。

左键点击底栏的项目名，在该项目中打开新任务输入框，左侧列表会滚动到对应项目并短暂高亮。点击任务标题则返回已有会话。右键点击项目名，选择「固定到底栏」或「取消固定」，也可以聚焦项目名后按 Shift+F10 打开菜单。固定项目按固定顺序留在左下角，单独滚动，任务结束后仍会显示。客户端未在侧栏列出的项目没有可定位的项目行。

## 一键切换模型、思考强度和速度

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/quick-picker.png" width="856" alt="强度优先、刻度、极简和模型优先四种快捷栏布局（模拟数据）">

快捷栏直接显示模型、版本、思考强度和速度。点另一个模型可保留当前强度，点强度可保留当前模型。默认将原生按钮收成「…」，点击它可打开 Codex 原生菜单。

**想同时换两项，把鼠标移到模型名上，或点击当前高亮的模型，然后点目标模型那一行的强度。** 也可以聚焦当前模型，按 Enter 展开，用方向键移动，按 Enter 选定或 Esc 退出。

展开后，左侧是模型和版本，顶部是强度。蓝勾标出当前组合，鼠标移到圆点所在的格子就能预览档位，点击整格即可选中。横线表示该组合不可选。Codex 需要确认 Ultra 时会照常提示。窗口变窄时，快捷栏会逐步收起，给原生控件留出空间。

**单闪电是 Fast，双闪电是 Ultra Fast。** 点击切换速度，再点亮着的闪电恢复标准速度。当前模型不支持某档加速、但有其他模型支持当前思考强度和该速度时，悬停在灰色闪电上，点菜单底部带模型名的组合即可同时切换。加速可能消耗更多额度。Ultra Fast 与思考强度 Ultra 相互独立。

手动选择只对当前草稿或会话生效，优先于自动选档，不改全局默认值。无需开启自动选择。

开启自动选择后，选中标记会平滑移到新档位，手动点选和发送始终立即生效。系统开启「减少动态效果」时会跳过过渡动画。

点击侧栏额度圆环，进入「外观与布局 → 模型与强度快捷栏」选择布局。切换后立即生效并保存，当前任务的模型、强度和速度保持不变。

在「左侧常显模型」和「右侧常显模型」中可以**固定常用模型**，例如左边选 GPT-6.3 Astra，右边选 GPT-6.2 Astra。重启后仍保留这两个位置。切到第三个模型时，空间足够就会同时显示三个模型，并高亮当前模型。暂不可用的模型恢复后会回到原位。

两个位置默认都是「自动」。来回切换时，两个按钮保持原位。需要填补空位时，优先显示在本窗口中通过快捷栏手动切换次数较多的模型，次数相同则优先显示最近选过的模型。关闭窗口后计数清零。

| 布局 | 操作方式 |
|---|---|
| 强度优先（默认） | 左侧点强度，中间切速度，右侧选模型。不可选的档位变灰。 |
| 刻度 | 悬停预览，点击刻度或拖动后松开选定。按 Esc 或在刻度外松开可取消。 |
| 极简 | 只显示当前强度和模型，悬停或点击展开选择。 |
| 模型优先 | 保留原有的模型、强度、速度顺序。 |

两个显示开关默认开启。

- 关闭「精简原生模型按钮」可恢复原生模型名、强度和加速图标，同时保留快捷栏。
- 关闭「模型与强度快捷栏」只保留 Codex 原生控件。再次开启时会沿用之前的精简设置。

## 新任务自动选择思考强度、模型和速度

点击侧栏的**额度圆环 → 自动选择 → 自动选择思考强度**。默认关闭，开启一次后会记住设置。

**只判断新任务的首条草稿。** 输入或粘贴任务描述后，Codex 原生选择器会显示所选档位。手动选档后，继续编辑会保留你的选择。追问不会重新判断，全局默认值保持不变。

六档刻度显示自动选择范围，默认是**轻度到极高**。拖动两端圆点调整范围，也可以点击某一档移动较近的端点。要覆盖全部六档，保留「最低强度」为轻度，将「最高强度」调到 **Ultra**。只有当前模型支持且已在 Codex 中启用的档位才可选。Ultra 可能调用子代理，若 Codex 要求确认，仍由你决定。

| 任务描述示例 | 本机规则建议（限制范围前） |
|---|---|
| 修正 README 中的错别字 | 轻度 |
| 给首页增加一个按钮 | 中 |
| 排查登录崩溃的根因 | 高 |
| 帮我重构整个项目 | 极高 |
| 重做全站 UI，保持交互不变 | 极高 |
| 设计生产环境数据库零停机迁移方案 | 极高 |
| 严格证明同一个分布式协议的安全性，穷举验证边界条件 | Max |
| 重构整个项目的 UI 和交互 | Ultra |
| 并行完成三项独立任务，分别重构缓存、排查内存泄漏和进行安全审计 | Ultra |

上下限相同可固定档位。也可以在草稿里单独写一行 `思考强度：高`，仍受范围限制。插件会在范围内选择最接近建议的可用档位，找不到时保留原设置。缺少其他档位时，不会自动升到 Ultra。

**判断模型**默认使用本机规则。想用模型判断时，推荐先试 GPT-6 Luna，也可选 GPT-6.2 Sol，详见 [OpenAI 模型选择指南](https://developers.openai.com/api/docs/guides/model-selection)。判断模型只评估难度，不受执行模型上下限影响。

**选择判断模型会在提交前发送草稿并消耗额外额度。** 输入时插件先在本机选档，你可以直接发送。输入停顿约半秒且输入框仍有焦点时，模型会在后台复核。继续编辑会取消旧请求，第一次修改可快速复核，频繁修改时后续请求间隔约 4 秒。提前发送、模型不可用或超时时保留本机选择。固定或指定强度时，插件仅在本机评估难度。

单独输入 `hi`、`你好` 等常见问候或 `1+1` 这样的简单算式时，插件直接在本机判为简单任务。若继续输入「你好，帮我排查登录崩溃」，插件会按完整的任务描述重新判断。

本机规则会区分改动范围和实际工作内容。全项目同时重做界面和交互时，视觉设计和操作流程可以分开推进。只改登录页、替换所有按钮的颜色，或明确要求串行时，不会因此推荐 Ultra。已在本机明确判为 Ultra 的草稿无需等待模型复核。是否启用 Ultra 仍取决于强度范围、模型支持和 Codex 的确认。

规则和判断提示参考 [OpenAI 推理强度指南](https://developers.openai.com/api/docs/guides/reasoning#reasoning-effort)和 [Codex 模型指南](https://developers.openai.com/codex/models/)。具体映射由 Ringside 实现，两种方式都可能误判。

### 跨模型自动选择与速度

「自动选择」中的**跨模型自动选择**和**自动选择速度**默认都关闭，可以分别开启。模型和速度按任务本身的难度选择。例如，把最低强度设为高，修改拼写仍会使用简单任务的模型和速度。

**最低模型**和**最高模型**默认均为「不限」，可以分别设置。设为同一型号即可固定执行模型。只设置最低模型为 GPT-6.2 Sol 时，简单任务原本偏好的 GPT-6 Luna 会自动调整为 GPT-6.2 Sol。面板会预览调整结果，解除限制后原偏好会恢复。

模型范围按 Luna、Terra、Sol、Astra 排列，同系列按版本从旧到新排序。这是插件的选档约定，实际表现因任务而异。设定任一边界后，插件只在区间内选择最接近偏好且支持范围内强度的可用模型，找不到时不做自动修改。未设边界时，若偏好模型不可用，则沿用当前模型。

| 任务难度 | 预填执行模型 | 自动选速顺序 |
|---|---|---|
| 简单（轻度） | GPT-6 Luna | 标准 |
| 常规（中） | GPT-6.2 Sol | Fast → 标准 |
| 复杂（高及以上） | GPT-6.3 Astra | Ultra Fast → Fast → 标准 |

打开**自动选择速度**后，可分别勾选 Fast 和 Ultra Fast。加速可能[消耗更多额度](https://learn.chatgpt.com/docs/agent-configuration/speed)，两项都不勾选时只用标准。插件会跳过未允许或不支持的加速档位，无法确认速度权限时保留原设置。**Ultra Fast 是速度档位，与思考强度 Ultra 相互独立。**

## 工作原理

- **额度**：启动 Codex 内置的 `codex app-server`，通过 stdio 调用 `account/rateLimits/read`，每 60 秒刷新一次。
- **显示**：通过本机调试端口 `127.0.0.1:39222` 在侧栏官方用量按钮内替换图标，保留原生菜单、键盘操作和“管理用量”等账号功能。找不到兼容的官方按钮时，回退为独立圆环；卸载会恢复原图标。
- **背景**：同样通过调试端口，把 Codex 外壳层的背景清空，在页面最底层放一张图片。窗口属性由主进程控制，插件改不了，所以“透明”透出的是 Codex 自带的系统毛玻璃，壁纸来源显示的是对齐到屏幕位置的桌面壁纸。
- **启动**：Codex 的 `app.asar` 受完整性校验保护，不能修改，只能让它带调试端口启动。后台任务发现你从原图标打开 Codex 时，会在安全条件都满足的情况下有序退出，再带端口重开一次。

账号有几个额度窗口就显示几个圆环。圆环是分段刻度样式，环内显示剩余百分比和窗口名称（“5小时”或“周”）。额度充足时为青绿渐变，50% 及以下转为黄橙，低于 10% 转为橙红。

悬停详情显示套餐、各窗口的剩余百分比及重置时间、可用重置卡，以及接口提供的额度余额。余额按整数分组显示，例如 `12,346`；零余额显示 `0`，无限额度显示“不限额”，未返回余额时不猜测数值。只有余额、没有百分比窗口时，侧栏显示余额摘要。连接失败、数据超过 150 秒未更新或账号切换时，会清除旧数值并提示重试。重置、购买和管理操作继续由官方菜单处理。

## 安装

一键安装需要 **macOS 13 或更高版本**（Apple Silicon 或 Intel），以及已登录的兼容桌面客户端。**无需自行安装 Node.js、npm、Homebrew 或 Xcode Command Line Tools。** 安装包自带专用 Node 和预编译 helper。开发验证使用 `/Applications/ChatGPT.app`，版本 `26.1027.30824`；其他客户端版本依赖相同内部结构，未逐一验证。命令行和设置面板目前使用中文。

### 方式一：一键安装（推荐）

在终端粘贴这一条命令：

```bash
curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash
```

从 **0.2.0** 版本开始提供。脚本自动识别芯片架构（包括 Rosetta 下的终端），通过 HTTPS 下载对应安装包，校验 SHA-256 后安装到当前用户目录。安装和后台运行均使用插件自带的 Node，不依赖或更改系统 Node、Homebrew、终端配置，也不需要 `sudo`。安装过程不会关闭正在使用的客户端。

如果圆环还没出现，保存工作，用 ⌘Q 退出客户端，再点原图标打开。后台可能在符合下文条件时将刚启动的客户端重开一次。

只观察、不自动重开客户端：

```bash
curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash -s -- --observe
```

想先审阅脚本，可以从 [Releases](https://github.com/tccpc/codex-ringside/releases) 下载 `install.sh`，阅读后执行 `/bin/bash install.sh`。加上 `--version 0.2.0` 可指定发行版本。应用不在默认位置时，先设置路径，再执行一键安装命令：

```bash
export CODEX_RINGSIDE_APP="/Applications/ChatGPT.app"
```

安装后查看状态和卸载也不需要 npm：

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
```

### 方式二：让 AI 帮你安装

把下面整段提示词复制给能在你的 Mac 上运行命令的 AI 助手：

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

### 方式三：npm / 源码安装

适用于已有 **Node.js 22+ 和 Xcode Command Line Tools** 的开发者：

```bash
npx codex-ringside@latest install
```

此方式在本机编译 Swift helper，需要本机 Node 能正常运行。如果 `npx` 因 Homebrew 动态库缺失崩溃，直接使用方式一。仅下载 npm 包不会安装或启动后台；没有安装生命周期脚本。npm 用户仍可使用 `npx codex-ringside@latest <命令>` 查看状态、设置背景和卸载。

| 位置 | 内容 |
|---|---|
| `~/Library/Application Support/CodexRingside` | 程序、专用 Node 及许可证（一键安装）、helper、设置和状态 |
| `~/Library/LaunchAgents/com.codexringside.agent.plist` | 后台任务 |
| `~/Library/Logs/CodexRingside` | 日志 |
| `~/Library/Application Support/CodexRingside Backups` | 安装和迁移备份 |

应用路径按 `CODEX_RINGSIDE_APP`、旧变量 `CODEX_PLUS_APP`、保存的应用路径、默认 `/Applications/ChatGPT.app` 的顺序选择。

## 升级和从 Codex Plus 迁移

从本版起，**自动更新默认开启**。后台启动约一分钟后检查 GitHub 的最新正式发行版，之后每 6 小时检查一次；检查时间会保存，重启后台不会重复下载。发现更高版本后，自动下载对应架构的完整安装包，校验 SHA-256、版本及运行时，再升级程序和专用 Node。跳过草稿和预发行版，不会降级。网络或安装失败会记录原因，一小时后重试。

更新由独立任务执行，只重启插件后台，不关闭正在使用的客户端。现有应用路径、观察模式、背景、图片和自动更新开关都会保留；新后台未就绪时恢复原文件、运行时和运行状态。下载期间卸载、重新安装或关闭自动更新，会取消这次自动安装。

也可以立即更新、只检查或控制自动更新：

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --check
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --disable
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --enable
```

`status` 的 `update` 字段显示当前/最新版本、自动更新开关、检查时间、下次检查时间和失败原因；时间字段为 Unix 毫秒时间戳。更新日志在 `~/Library/Logs/CodexRingside/update.log` 和 `update.err.log`。指定版本安装后仍会跟随正式版；需要固定版本或保留源码改动时，运行 `update --disable`。

旧版用户先重新执行一次一键安装命令，获得自动更新功能。已有新版设置优先；首次从 Codex Plus 迁移会保留旧版设置，并停用 `com.codexplus.agent`。安装、更新切换和卸载共用互斥锁，不会互相覆盖。

备份保留在 `~/Library/Application Support/CodexRingside Backups/install-*`。`receipt.json` 记录原路径及后台运行状态，`0` 是原 Ringside 安装，`1` 是原 Codex Plus 安装。卸载不会删除备份，确认新版正常后可手动清理。

迁移和重装保留观察模式；`--observe` 可明确关闭自动接管。要重新开启，退出后台后将安装目录 `settings.json` 的 `allowClientRestart` 改为 `true`，再重新安装。备份包含本地路径及图片，不要上传。npm / 源码用户可用 `npx codex-ringside@latest update` 执行相同更新；更新成功后，已安装副本转为包含专用 Node 的独立安装，不修改源码工作区。继续用 `npx codex-ringside@latest install` 则仍需开发工具。

## 自定义背景

首次安装会自动应用安装包内置的壁纸：图片来源、铺满布局、缩放 134%、左上对齐、透明度和模糊均为 0，亮度、对比度和饱和度均为 100%，不裁剪。图片保存在插件自己的目录内，无需另行下载或选择。升级、重装和从 Codex Plus 迁移都会保留已有图片和设置；之前未启用背景的用户也会继续保持关闭。可随时在面板中换图、调整参数或选择“关闭”。窗口比例不同会影响取景，客户端的浅色／深色模式保持用户自己的选择。

点击侧栏圆环，选择**外观与布局**，或从悬停面板的「背景设置」直达。也可以右键点击圆环，或聚焦后按 Enter、空格或 Shift+F10 打开设置。先选来源，再调效果，所有调节都立即生效。

在悬停面板点击「用量菜单」，或聚焦圆环后按向下键，可打开官方菜单。没有兼容的官方按钮时，插件会隐藏这个入口。

在「外观与布局」中还能将 Codex 的**外观模式**切换为跟随系统、浅色或深色。它和设置页的「模式」是同一个设置，改动会保存，并在两边同步。找不到兼容的内部设置函数时，控件自动隐藏。

**来源**决定背景是什么：

| 来源 | 背景 |
|---|---|
| `default` 关闭 | Codex 原样 |
| `image` 图片 | 你选的图片，按窗口摆放 |
| `wallpaper` 壁纸 | 桌面壁纸，按窗口在屏幕上的位置对齐 |
| `glass` 毛玻璃 | 系统毛玻璃，实时透出桌面和其他窗口 |

**效果**用透明度和模糊两个滑块自由调节，毛玻璃来源本身就是模糊的，只有透明度。

**图片编辑**只对图片来源生效：

- 拖动预览调位置，滚轮缩放，也可以用缩放、水平、垂直滑块
- 布局：铺满、适应、拉伸、居中、平铺
- 裁剪：拖动方框选区域，“匹配窗口”会框出和窗口同比例的最大区域
- 调色：亮度、对比度、饱和度

换一张图片时，位置、缩放、裁剪和调色会重置，透明度和模糊保留。如果透明度已经高到看不见图片（95% 以上），选图片或切到图片、壁纸来源时会回到默认的 45%。

也可以用命令行设置，5 秒内生效：

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background image ~/Pictures/photo.jpg --transparency 50 --blur 8
```

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --layout contain --zoom 120 --y 20
```

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --crop 10,0,80,60
```

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background default
```

只写选项时保留当前来源，不带参数时打印当前设置。`--crop` 的四个数是左、上、宽、高的百分比，`--crop none` 取消裁剪。完整选项见不带参数运行安装目录内的 `bin/codex-ringside` 的用法提示。

使用限制：

- **看不到其他窗口的情况**：窗口属性由主进程控制，不改 Codex 就做不到清晰的真透明。提高透明度后，窗口聚焦时透出的是带模糊的系统毛玻璃，失焦时透出的是纯色底。
- **毛玻璃有条件**：Codex 只在窗口聚焦、且窗口小于 3840×2160 物理像素时开启毛玻璃，Retina 屏上约等于 1920×1080pt，或者在设置里开了不透明窗口时也不会有。条件不满足时，毛玻璃来源自动换成模糊后的壁纸，不会跳成纯色。
- **壁纸可能不准**：动态壁纸和航拍壁纸只能拿到系统提供的静态图，和屏幕上的画面可能不同，这时改用图片来源。
- **切换有延迟**：切换桌面空间后，壁纸最多 60 秒才更新；拖动窗口时壁纸有轻微跟随延迟。
- **页面自动适配**：内容区里方角、无边框、占满区域的不透明层会被当作页面背景清除，设置页这类圆角卡片变成半透明磨砂，文字依然清楚。终端、代码块和内嵌网页不处理。设计不同的页面可能漏掉，这时自带背景的地方保持原样。

### 壁纸网站推荐

可以从这些网站挑选背景图片：

| 网站 | 推荐内容 |
|---|---|
| [Wallhaven](https://wallhaven.cc/) | 综合壁纸图库，可按关键词、分辨率和宽高比筛选 |
| [WallpaperHub](https://www.wallpaperhub.app/) | Windows、Surface 和 Fluent Design 风格壁纸，提供多种设备尺寸 |
| [Peapix](https://peapix.com/) | Bing 每日壁纸与 Windows Spotlight 图片，适合寻找风景、建筑和自然摄影 |
| [Unsplash](https://unsplash.com/wallpapers) | 摄影类高清壁纸，涵盖自然、旅行、动物等主题 |
| [Pexels](https://www.pexels.com/search/desktop%20wallpaper/) | 摄影图库，提供桌面、4K 和深色壁纸等分类 |

下载图片到本机后，点击侧栏圆环，进入「外观与布局」，选择 `image` 图片来源并选取文件。也可以先将图片设为 macOS 桌面壁纸，再选择 `wallpaper` 壁纸来源，让背景与桌面对齐。

## 查看状态

下载失败或 SHA-256 校验失败时，安装器会在更改现有安装前停止，可在网络恢复后重试。发行版缺少安装包时，请选择 0.2.0 或更高版本。通过一键入口安装后，无需检查系统 Node 或编译工具。

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
```

重点看 `cdp.windows[].card.placed`，`replacesNative` 为 `true` 表示已替换官方用量图标；`credits` 和 `plan` 显示当前余额和套餐。背景看 `background`（保存的设置）和 `cdp.windows[].background`：`applied` 表示已生效，`nativeGlass` 为 `false` 表示 Codex 此刻关闭了毛玻璃。`startup.reason` 会说明等待或跳过接管的具体原因，`ageMs` 和 `inputIdleMs` 分别是当时的进程年龄和输入空闲时间。输出可能包含本机路径，分享前请先脱敏。

`cdp.windows[].taskTabs` 显示各窗口的模式、可见性、项目组数、任务数和上次刷新是否失败。默认模式下，没有符合条件的任务和固定项目时，底栏自动隐藏。

## 卸载

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
```

新旧后台任务和自动更新任务会被移除，专用 Node 随程序一起卸载，程序、设置和日志进废纸篓，安装备份保留。当前窗口的注入界面会移除；调试端口会保持到客户端退出，下次正常启动后关闭。桌面应用文件未改动。

## 什么时候会重启 Codex

如果 Codex 只重载了页面或更换了渲染进程，原来的调试端口仍可用，后台会在下一次扫描时重新加载插件，每 5 秒扫描一次。

从原图标正常启动时，重启需要同时满足以下条件。

- 这是新进程，且只有一个实例，后台任务启动前就在运行的窗口永远不动
- 首次发现时启动不超过 8 秒；接管时已完成启动、在前台，启动后没有按键、点击或滚动
- 进程参数里没有调试端口，且端口空闲
- 距上次尝试超过 120 秒

退出只用系统的 `terminate()`，从不强杀。Codex 拒绝退出或 10 秒内没退出就放弃。

**Codex 更新后自动重开**时，后台会比对新旧进程。观察到旧进程消失后 60 秒内，同一应用以新进程、新构建号启动，才按更新处理。前台和输入检查有两处调整，其余保护条件仍生效。

- 如果新进程始终在后台，启动满 3 秒且已就绪后，可以在后台重开一次。Ringside 不会主动把窗口切到前台。
- 系统输入计时也包含其他应用的操作。启动后的前 8 秒内，如果新版 Codex 从未显示窗口、从未进入前台，且另一个应用在前台，Ringside 会忽略此时检测到的输入。重开前至少要有 1 秒无输入。窗口出现、Codex 进入前台或无法确认窗口状态后再检测到输入，本次就会跳过。

参数暂时不可读、旧进程短暂重叠、端口尚未释放或窗口尚未就绪时，会等到新进程启动后最多 30 秒。原生 helper 每秒检查一次进程变化，弥补更新替换应用时可能漏掉的启动通知。状态未变时不启动额外的快照进程。`status` 中的 `startup.desktopUpdate` 表示识别到客户端更新，`startup.shown` 表示重开后是否主动显示窗口。

所以这些情况下本次不会出现圆环：打开后马上开始操作、登录时自动启动且一直在后台、Codex 已经开着时才安装、两分钟内连续重开，或启动等待超时。保存工作后用 ⌘Q 退出，再从原图标打开并等圆环出现。原因记录在 `status` 的 `startup.event` 和 `startup.reason` 里。

## 风险

- **调试端口没有认证**：端口只绑定本机，但本机任何进程都能通过它在 Codex 窗口里执行 JS。不要转发或代理 39222 端口，也不要在装了不可信软件的机器上使用。
- **依赖内部接口**：依赖的 app-server 行为、侧栏 DOM 和外壳结构可能随客户端升级变化，导致额度或背景功能失效。发现异常时关闭背景或卸载插件。
- **启动变慢**：每次从原图标打开会多等几秒，窗口会重开一次。

## 隐私

任务栏在当前窗口内读取侧栏元数据，设置只保存显示模式及固定项目 ID 的散列值。插件不读取项目文件或 Codex 会话数据库，没有遥测。

自动选档仅保存开关、强度及模型上下限、判断和执行模型 ID 及速度偏好。开启时通过内置 app-server 查询登录类型和可用模型。选择本机规则时，草稿文字仅在当前窗口分析。选择判断模型后，插件会在正式提交前将最多 4096 个字符（长文本取首尾）的首条草稿通过本机后台传给内置 Codex CLI，使用当前 ChatGPT 登录进行临时只读判断。插件不传附件、历史消息或项目文件，不把草稿写入自己的日志和设置。若不希望提交前外发草稿，请选择本机规则。

首次悬停时，插件从 `CODEX_HOME`（默认 `~/.codex`）下的 `sessions/` 和 `archived_sessions/` 读取 JSONL 用量元数据，运行环境支持时也读取 `.jsonl.zst` 压缩文件。任务名取自 `session_index.jsonl`。插件跳过消息正文，统计结果仅缓存在内存中，只发给请求明细的本机窗口，不上传、不写入磁盘。

接口返回账号 ID 时，只统计账号匹配的会话。如果接口缺少账号 ID，只统计同样缺少账号 ID 的记录，这些记录可能来自多个账号。面板会提示未区分账号或部分记录无法读取、匹配的情况。

`auth.json` 只看修改时间，用来发现账号切换，不读内容。app-server 自身的网络请求由 Codex CLI 发出。自动更新会请求 GitHub 的公开发行接口并下载发行包，不使用账号令牌，不发送本机设置、路径或图片。可以用 `update --disable` 关闭自动请求。

通过面板或命令行新选的图片会在 `CodexRingside/user-images` 中保存一份副本，移动原图后背景仍可使用。面板可能会先缩小大图。转换后的图片和系统壁纸缓存在 `CodexRingside/background` 中。图片和设置都保存在本机，不会上传。

## 开发

开发和源码构建仍需要 Node.js 22+ 与 Xcode Command Line Tools。一键安装的普通用户不需要这些工具。

```bash
npm ci --ignore-scripts
npm run verify
```

`npm run build:standalone` 构建本机架构的完整安装包，`npm run check:standalone` 使用包内真实 Node 和 helper，在系统开发工具不可用的隔离环境下验证安装、重装和回滚。CI 分别在 Apple Silicon 与 Intel 上运行此检查。

卡片样式可以用 `test/fixtures/card.html` 调试，不需要真实的 Codex。

完整开发和发布流程见 [贡献指南](CONTRIBUTING.md)、[发布指南](docs/RELEASING.md)；漏洞请通过 [私密安全报告](https://github.com/tccpc/codex-ringside/security/advisories/new) 提交。
