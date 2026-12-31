# Changelog

## 0.10.0 (2026-12-31)

### 固定用量面板，直接进入设置

- 悬停侧栏圆环可临时查看用量，左键或右键点击即可固定面板。再次点击圆环、点击面板外或按 Esc 可关闭。用键盘聚焦圆环后，按 Enter 或空格也能固定面板。
- 面板底部的「自动选择」和「外观与布局」可直达对应设置。点击返回，面板会恢复之前的标签页和滚动位置。按 ↓ 可聚焦「用量菜单」，再按 Enter 打开原生菜单。
- 在「外观与布局」中点击背景预览图，可在独立页面更换图片、裁剪、调整位置和调色。按 Esc 可逐级退出裁剪和编辑，已应用的调整会保留。
- 修复「刻度」布局下生成速率文字不可见的问题。窗口变窄时，快捷栏会先缩小间距、隐藏模型图标，仍放不下全部快捷按钮时才隐藏速率。

### Pin the usage panel and jump to settings

- Hover over the sidebar rings to preview usage, or left-click or right-click to keep the panel open. Click the rings again, click outside or press Esc to close it. With the rings focused, Enter or Space also pins the panel.
- Open **自动选择** or **外观与布局** directly from the panel footer. The Back button restores your previous tab and scroll position. Press ↓ on the rings to focus **用量菜单**, then Enter to open the native menu.
- Click the background preview in **外观与布局** to replace, crop, reposition or adjust the colors of an image in a dedicated editor. Esc exits cropping and editing one step at a time and keeps applied changes.
- Fixed invisible generation speed text in the scale layout. As the composer narrows, the shortcut bar tightens spacing and hides model icons before hiding the speed label to keep all shortcuts available.

## 0.9.0 (2026-12-31)

### 在输入框旁查看生成速率

- 打开「外观与布局 → 模型与强度快捷栏 → 显示生成速率」，即可在输入框旁看到最近 10 秒有效生成时间内的平均速率（tok/s）。此功能默认关闭，空间不足时会优先隐藏速率标签。
- 悬停或用键盘聚焦标签，可对比本轮和最近几批输出的均速，查看输出 Token 数、首 Token 延迟、生成耗时、工具耗时和总耗时。按 Esc 收起详情。
- 速率根据本机会话记录估算，扣除已记录的工具等待和已确认的首 Token 延迟。连续请求会保留近期均速，切换账号或间隔超过 10 分钟后重新统计。旧版或不完整的日志可能影响估算结果。

感谢 [@y1sifer](https://github.com/y1sifer) 贡献此功能（[#7](https://github.com/tccpc/codex-ringside/pull/7)）。

### See token generation speed in the composer

- Turn on **显示生成速率** under **外观与布局 → 模型与强度快捷栏** to see the average output rate in tokens per second over the last 10 seconds of active generation. The label is off by default and hides first when space is tight.
- Hover over the label or focus it with the keyboard to compare the current turn with recent batches. The panel shows output tokens, time to first token, generation time, tool time and total duration. Press Esc to close it.
- Ringside estimates speed from local session records, excluding recorded tool waits and confirmed time to first token. Recent averages carry over between requests and reset after an account change or a gap of more than 10 minutes. Older or incomplete logs can affect accuracy.

Thanks to [@y1sifer](https://github.com/y1sifer) for contributing this feature in [#7](https://github.com/tccpc/codex-ringside/pull/7).

## 0.8.1 (2026-12-28)

### 修复任务完成后底部标签仍在转圈的问题

- 只出现在侧栏「最近」里的任务完成后，即使「最近」保持折叠，底部标签也能更新。未读的任务显示绿色对勾，已读的任务从标签栏移除。
- 如果无法确认任务已结束，标签会保留「运行中」状态，避免正在执行的任务从标签栏消失。

### Stop the task spinner when a task finishes in collapsed Recents

- Tasks listed only in Recents now update in the bottom bar even while the section stays collapsed. Finished tasks show a green check until read, then leave the bar.
- If Ringside cannot confirm that a task has finished, it keeps the running indicator visible.

## 0.8.0 (2026-12-23)

### 全站重置预测雷达、浏览器背景护盾与更新恢复加固

- **全站重置预测与纯中文雷达（默认开启）**：后台每 5 分钟匿名读取公开的 Codex Forecast 与 Codex Resets 数据，不发送账号、对话或本机信息。悬停侧栏额度圆环即可查看重置概率摘要条与「重置雷达」Tab，展示未来 24 小时 / 6 小时概率及置信区间、官方定时预告倒计时、纯中文状态总结、近期中位间隔进度条、带「常规重置 / 重置卡」分类标签的简体中文公告译文（悬停可看原文）与双来源外链。出现官方预告、前兆线索/暗示、高概率（默认阈值 40%，可在「外观与布局」调整为 20%–80% 或关闭）或刚完成重置时，侧栏圆环右上角亮起脉冲状态角标并结合剩余额度给出中文建议。仅使用界面内视觉变化，不弹 Toast 或系统通知。
- **内置浏览器与 Webview 背景护盾**：自定义背景现会自动识别内置浏览器侧栏、主内容区及内嵌 Webview，保留其原生不透明底色并同步窗口尺寸与圆角变化。
- **桌面端更新与软重启恢复加固**：增强应用更新或短时软重启后的接管匹配（含窗口可见性检测、后台恢复冷却与防误触保护），并在页面或渲染上下文重置时立即触发快速重扫，减少插件短暂失联。

### Global reset forecast radar, browser surface shields and recovery hardening

- **Global reset forecast and localized Chinese radar (enabled by default)**: Fetches public read-only data from Codex Forecast and Codex Resets at most every 5 minutes without sending account, prompt or local data. Hovering the sidebar rings shows a compact summary strip and a **重置雷达** tab with 24h/6h probabilities and intervals, scheduled reset countdowns, localized Chinese status summaries, median interval progress, categorized Chinese announcement translations (original text on hover) and safe source links. In-UI pulsing corner badges highlight scheduled resets, watch/hint boosts, high probability (default 40%, configurable 20%–80% or off under Appearance & Layout) or recently landed resets with quota-aware tips. Visual only—no toasts or system notifications.
- **Browser and webview surface shields**: Custom backgrounds now preserve native opaque surfaces behind embedded browser panels and webviews while tracking resizes and corner radii.
- **Desktop update and soft-restart recovery hardening**: Improved post-update and brief relaunch matching (including normal-layer onscreen window checks, separate update cooldowns and stricter focus/input guards) plus immediate quick rescans on renderer context resets.

## 0.7.2 (2026-12-14)

### 恢复桌面端更新后的模型快捷栏

- 修复桌面端自动更新并重启后，输入框底部的模型、思考强度和速度快捷栏消失的问题。已开启自动选档的新任务也能再次根据首条草稿选择思考强度。
- 兼容新旧版客户端。切换标签时，如果会话信息不一致或无法确定该用哪个模型选择器，Ringside 会跳过这次切换，保留原有设置。

### Restore model shortcuts after a desktop update

- Fixed an issue that hid the model, reasoning effort and speed shortcuts after the desktop app updated and restarted. Automatic effort selection also works again for the first draft of a new task when enabled.
- Both the previous and current desktop pickers are supported. If the conversation changes or more than one picker could apply, Ringside leaves the selection unchanged.

## 0.7.1 (2026-12-13)

### 固定快捷栏常用模型

- 修复在两个模型间来回切换时，另一个按钮被原生菜单中的其他型号替换的问题。例如，从 Astra 6.2 切回 Astra 6.3 后，Astra 6.2 仍在原位。
- 左右两侧默认均为「自动」。需要填补空位时，优先显示本窗口中通过快捷栏手动切换次数较多的模型。关闭窗口后计数清零。
- 点击侧栏额度圆环，进入「外观与布局 → 模型与强度快捷栏」，可单独固定左侧、右侧或两个位置。重启后保留固定设置，暂不可用的模型恢复后会回到原位。

### Pin your model shortcuts

- Switching back and forth keeps both buttons in place. For example, when you switch from Astra 6.2 back to Astra 6.3, Astra 6.2 stays on the bar.
- Both slots default to Automatic. When a slot needs filling, the bar favors models you select most often through the shortcuts in this window. Counts reset when you close the window.
- Click the sidebar rings and open **外观与布局 → 模型与强度快捷栏** to pin one or both slots. Pins survive restarts. Temporarily unavailable models return to their positions when available again.

## 0.7.0 (2026-12-13)

### 一键切换模型、思考强度和速度

- 在输入框底部直接点选思考强度、Fast、Ultra Fast 或常用模型。再次点击亮起的闪电可恢复标准速度。加速可能消耗更多额度。
- 悬停在模型名上，在对应行点选强度即可同时切换两项。手动选择优先于自动选档，只对当前草稿或会话生效。
- 默认采用「强度优先」布局，左侧选强度，右侧选模型。点击侧栏额度圆环，进入「外观与布局 → 模型与强度快捷栏」，可切换到「刻度」「极简」「模型优先」，也可关闭快捷栏。
- 原生模型按钮默认精简为「…」，点击仍可打开 Codex 原生菜单。关闭「精简原生模型按钮」可恢复完整显示。
- 自动切换时，高亮和刻度平滑移到新位置。发送期间保持快捷栏稳定，系统开启「减少动态效果」时跳过动画。

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/v0.7.0/docs/images/quick-picker.png" width="856" alt="四种快捷栏布局（模拟数据） · Four shortcut bar layouts with sample data">

### One-click model, reasoning effort and speed controls

- Select an effort level, Fast, Ultra Fast or a frequently used model directly in the composer. Click the active lightning bolt again to restore Standard. Acceleration may use more quota.
- Hover over a model name and pick an effort in the desired row to change both at once. Manual choices take priority over automatic selection and apply only to the current draft or thread.
- The default layout puts effort on the left and models on the right. Click the sidebar rings and open **外观与布局 → 模型与强度快捷栏** to switch to a scale, a minimal view or a model-first layout, or to turn the bar off.
- The native **…** button opens the original Codex menu. Turn off **精简原生模型按钮** to bring back its full label and speed icon.
- The bar stays in place while sending. During automatic selection the highlights and scale glide to the new setting unless Reduce Motion is on.

## 0.6.0 (2026-12-13)

### 为新任务自动选择思考强度、模型和速度

- 点击侧栏额度圆环，进入「自动选择」。开启后，Ringside 会根据新任务的首条草稿选择思考强度。你可以限制强度范围，也可以分别开启跨模型选择和自动选速。手动选择会保留，追问不会重新选档。
- 自动选择默认关闭。开启后默认使用本机规则，草稿留在当前窗口。**如果选择判断模型，插件会在你提交前通过 Codex CLI 发送最多 4096 个字符的草稿，消耗额外额度。** 模型不可用或超时时沿用本机判断。
- 背景和底部任务栏设置移到了「外观与布局」。Codex 更新后在后台自动重开时，Ringside 现在可以在后台恢复插件，不会主动将窗口切到前台。

### Automatic reasoning effort, model and speed for new tasks

- Click the sidebar rings and open 自动选择 to choose reasoning effort from the first draft of a new task. Set an effort range and optionally enable model and speed selection independently. Manual choices stick as you edit, and follow-ups keep their settings.
- Automatic selection is off by default. Once enabled, local rules keep the draft in the current window. **Choosing a judge model sends up to 4,096 characters of the draft through the Codex CLI before you submit and uses extra quota.** If the model is unavailable or times out, the local choice stands.
- Background and task bar settings now live under 外观与布局. When Codex reopens in the background after a desktop update, Ringside can restore the add-on without bringing the window to the front.

## 0.5.1 (2026-12-12)

### Fast 和 Ultrafast 费用估算

- 修复加速请求按标准价估算导致金额偏低的问题。切换速度后，后续请求按对应模型的 API 价格计算。Fast（含旧称 Priority）和 Ultrafast 分别计价，Token 数不变。
- 面板会标明所选时段的估算金额包含哪些加速费用。同一请求在归档中重复出现时只统计一次，优先使用带速度记录的副本。
- 未记录速度时按标准价估算。没有对应报价的请求仍计入 Token 总数，金额旁的星号表示仅部分用量已计价。

### Fast and Ultrafast cost estimates

- USD estimates now use the model’s API rate for each request’s recorded speed. Switching between Standard, Fast (formerly Priority) and Ultrafast changes the cost of subsequent requests without changing token counts.
- The panel shows which speed premiums are included in the selected period. Overlapping archives count each request once and retain its recorded speed when available.
- Requests without a recorded speed use Standard rates. Requests without a matching price still count toward total tokens. An asterisk marks a partial cost estimate.

## 0.5.0 (2026-12-12)

### 本机用量

把鼠标移到侧栏的额度圆环上，就能看到今天哪些任务消耗了最多的 Token。想找出一周里的用量高峰，可以切到「近 7 天」→「每日」，点开某一天，再按任务或模型查看明细。

- **查看用量趋势**。支持今日、近 7 天和当前额度周期。面板分别显示输入、输出、缓存命中和推理用量，悬停在数字上可看精确值。
- **查找任务**。任务超过 8 项时，可以搜索任务名称或无标题任务的短编号。
- **理解费用估算**。美元金额按内置 API 标准文本单价估算，实际扣费可能不同。星号表示仅部分 Token 有可用单价。
- **底栏改进**。固定和普通标签会随窗口宽度一起调整。修复了折叠「最近使用」后，已完成任务仍显示运行中的问题。

统计只覆盖这台 Mac 上的会话记录，结果仅缓存在内存中，不上传。记录不完整或无法区分账号时，面板会提示。

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/v0.5.0/docs/images/local-usage.png" width="396" alt="本机用量面板（模拟数据） · Local usage with sample data">

### Local usage by task and model

Hover over the sidebar rings to see which tasks used the most tokens today. To investigate a spike, select the last seven days, open the daily view and pick a date. You can also inspect a current allowance window.

- See token and cost trends, cache hits as a share of input, and reasoning as a share of output. Hover over a count for the exact value.
- Search lists of more than eight tasks by name or by the short ID shown for unnamed tasks.
- USD estimates use bundled standard API text rates. Actual charges can differ. An asterisk marks a subtotal that excludes unpriced tokens.
- Pinned and regular tabs now resize together. A stale copy in collapsed Recents no longer keeps a finished task marked as running.

Reports cover sessions on this Mac, stay in memory and are never uploaded. The panel flags incomplete records and data without account IDs.

## 0.4.0 (2026-12-11)

- Switch between local tasks from a bottom bar grouped by project. The bar shows running, unread, approval and input states for tasks loaded in the Codex sidebar. Click a project name to start a new chat.
- Pin projects from the sidebar or the bottom bar. Choose whether to hide empty projects, show every project or turn the bar off. Pin preferences store hashed project IDs, and task diagnostics report counts without titles.
- Restore usage rings in the wide sidebar and adapt backgrounds to the updated macOS window layers and native glass state.
- Keep a local copy of images selected in the panel or CLI so the agent can load them after the original moves or becomes inaccessible. Replace a missing image directly from the panel.

## 0.3.2 (2026-11-12)

- Retry transient startup conditions after desktop updates: unavailable process arguments, overlapping old/new instances, a retiring debug listener, and slow foreground initialization. Discover candidates within eight seconds and wait up to thirty seconds from launch, retaining input, cooldown, existing-session and normal-quit safeguards.
- Detect process changes in the native watcher even when workspace notifications are missed. Include waiting/skip reasons and timing in startup diagnostics.

## 0.3.1 (2026-11-03)

- Bundle a wallpaper and background preset for fresh installations (cover, 134% zoom, top-left alignment, zero transparency and blur). Preserve existing images, edits and disabled backgrounds on upgrades, reinstalls and Codex Plus migrations.
- Verify preset inclusion in npm packages and standalone bundles, real image preparation, settings preservation and failed-install rollback.

## 0.3.0 (2026-11-03)

- Replace the native sidebar usage icon with Ringside meters in place, preserving its usage menu, management actions and keyboard controls. Restore the native icon when the add-on is removed.
- Show plan, credit balance (including zero/unlimited), reset times and reset cards in the hover details. Clear all account-specific values on expiry, disconnection and account changes.
- Preserve the original background-settings action on ring click, Enter and Space, including interception of the native pointerdown menu. Keep the native usage menu under a separate hover-details action and ArrowDown; right-click and Shift+F10 still open background settings.
- Add Chromium interaction coverage for native replacement, remounting, cleanup, menu actions, background settings and stale/credit-only states.

## 0.2.0 (2026-10-31)

- Automatically check stable GitHub releases every six hours, verify and install newer standalone bundles, and retry failures after one hour. Preserve settings, back up and roll back failed updates without closing the desktop client.
- Add `update`, `update --check`, `update --enable`, `update --disable` and update diagnostics in `status`; serialize updates with installation/uninstallation and cancel stale downloads.
- Add a one-command macOS 13+ installer that verifies release checksums and selects native Apple Silicon or Intel bundles, including when Terminal runs under Rosetta.
- Ship private Node 22.23.4 and precompiled Swift helpers so users do not need Node, Homebrew or Xcode Command Line Tools. LaunchAgents and the installed CLI use the private Node.
- Preserve settings, migration backups and transactional rollback across standalone upgrades; uninstall removes the private runtime too.
- Build/check standalone bundles on both macOS architectures in CI, publish both archives and the installer with checksums, and update English/Chinese installation and release documentation.

## 0.1.1

- Add copyable English and Chinese AI installation prompts to the README, covering prerequisites, installation, existing settings and status verification.
- Present AI-assisted and terminal installation as separate options. Runtime behavior is unchanged.

## 0.1.0

First stable public release. Includes all candidate features, with verified Codex Plus migration, preserved backgrounds and a single active renderer component on the development Mac.

Validation: 85 tests; Node.js 22, 24 and 26 on Apple Silicon; Node.js 24 on Intel; Swift compiled from the published package contents on both architectures. Official publishing uses GitHub Actions OIDC with provenance and matching release checksums.

## 0.1.0-rc.0

First public candidate of Codex Ringside, formerly the local Codex Plus project.

- Usage allowance rings with reset-time tooltips.
- Images, desktop wallpaper, native glass fallback, cropping and color controls.
- Host appearance-mode integration when compatible functions are available.
- Explicit macOS agent installation and guarded startup handoff.
- Transactional Codex Plus migration, local backups and rollback on failure.
- CLI help/version commands; no automatic installation hooks.
- English/Chinese documentation, macOS CI and tag-driven trusted publishing.

Known limits: CLI/panel labels are Chinese; host internals can change; glass and dynamic wallpapers depend on host/macOS behavior. Read the README before installation.
