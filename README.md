# Codex Ringside

English · [简体中文](README.zh-CN.md)

Switch models, reasoning effort and speed directly in the Codex composer on macOS. Track local token usage, switch between project tasks and optionally let Ringside choose reasoning effort for new tasks.

Hover over the sidebar rings to see your plan, remaining allowance, credit balance, reset times and reset cards. Click a ring to configure **自动选择** (Automatic selection) or customize your background and task bar under **外观与布局** (Appearance and layout). The hover panel's usage-menu button preserves the native menu and its management actions.

Credit balances are grouped and rounded to whole credits, including zero. Unlimited balances are labeled explicitly, and missing balances are omitted. Credit-only accounts show a balance summary instead of a percentage ring. Account changes, connection failures and data older than 150 seconds clear old account values. On older clients without a compatible usage button, a separate ring opens Ringside settings. Removing the add-on restores the native icon.

**Unofficial community add-on. Not affiliated with or endorsed by OpenAI.** Parts are adapted from [Codex Usage Card](https://github.com/Lorie7813/codex-usage-card); see [NOTICE](NOTICE).

![Usage ring and background settings](https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/background-settings.png)

## Local usage

Hover over the ring to see **本机用量**. Choose today, the last seven local calendar days including today, or a current allowance window. Each window starts one server-reported duration before its reset time. Daily totals and reset times use the same system time zone.

- Switch between **任务** (tasks), **模型** (models) and **每日** (days). Select a date to inspect its tasks and models. Lists of more than eight tasks support search by title or the short ID shown for unnamed tasks.
- The charts show token and cost trends. The bars show the share of input served from cache and the share of output used for reasoning.
- Token counts use 万 (10,000) and 亿 (100,000,000) with up to two decimal places. Hover over a count for its exact value.
- Total tokens equal input plus output. Input includes cache hits and output includes reasoning. Ringside merges continued logs for the same task and counts duplicate archive records once. Subagents count toward the parent task when they share a session ID.
- Ringside estimates USD per request using bundled [OpenAI API text rates](https://developers.openai.com/api/docs/pricing.md) for the model and recorded speed. Fast (formerly Priority) and Ultrafast have separate rates. Requests without a recorded speed use Standard rates. Speed premiums leave token counts unchanged.
- Cache writes assume 30-minute retention. Estimates exclude tool fees and requests without a published rate for the model and speed. A dash means no price is available. An asterisk marks a subtotal that excludes unpriced tokens.

These figures cover records on this Mac. They can differ from account-wide usage and actual charges. See [Security and privacy](#security-and-privacy) for account matching and gaps in the records.

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/local-usage.png" width="396" alt="Local usage by task with sample data">

## Output speed

Enable **显示生成速率** under **外观与布局 → 模型与强度快捷栏**. Hover or focus the label to compare the last 10 seconds of active generation with the current turn and up to 10 recent batches for the same model and tier. While the next request waits for output, the label keeps the recent speed from matching samples in this thread. Turn statistics reset immediately. Starting a new turn after more than 10 minutes of inactivity clears the previous speed samples. Output counts arrive in batches. Per-turn usage records take priority. Older logs use matching snapshots within the same turn and provider, so incomplete logs can produce approximate counts. Reported tool waits and known first-token latency are excluded. These are estimates, not server-side timings.

During a turn, ≈ marks the time from task start to the first assistant message start. If reasoning came first the panel labels it as first reply latency instead. A tool or a completed usage batch before any reply defers TTFT until completion. Only the final reported TTFT affects speed calculations.

The label is off by default. With the shortcuts enabled and enough space, it keeps a fixed position and shows — tok/s on drafts and whenever there is no matching measurement. The eight tooltip fields fill independently. A completed turn without official TTFT shows a dash. No cross-thread reference values are used.

Only samples from the same model, speed tier and provider are combined. Login changes clear the measurement window. For a thread with a different known creator, eligibility is inferred from the sign-in boundary because the client does not expose per-turn identity.

Restarting or updating the agent preserves the measurement boundary when the same account and sign-in file are confirmed. A missing or invalid checkpoint can delay measurements in older threads until the next request.

## Bottom task tabs

Click a tab at the bottom of the window to open the task through the Codex sidebar. Tabs are grouped by project. A blue spinner marks running tasks, a green check marks unread tasks for review, and amber icons indicate requests for approval or input. Opening a task can clear its unread marker. Ringside can only show local tasks that Codex has loaded in the sidebar, including rows it keeps loaded in collapsed projects.

Click the usage ring and open **外观与布局 → 底部任务栏 · 项目分组**, or use the settings button at the right end of the bar. Choose **仅有任务时** (default, hide empty projects), **项目常显** (show all projects) or **关闭标签栏** (hide the bar). Click a project name in the bottom bar to start a new chat. When the sidebar lists that project, it scrolls into view and is briefly highlighted. Click a task title to resume the existing chat.

Right-click a project name or focus it and press Shift+F10. Choose **固定到底栏** to pin the project or **取消固定** to unpin it. Pinned projects stay on the left in pin order and scroll independently. You can also right-click a project in the sidebar and choose **固定到底栏** or **取消底栏固定**, independently of the built-in Pin action. This works even for empty projects. Pinning from the sidebar when the bar is off re-enables **仅有任务时**.

## One-click model, effort and speed selection

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/quick-picker.png" width="856" alt="Effort-first, scale, minimal and model-first layouts with sample data">

The shortcut bar shows model names, versions, effort and speed. Click another model to keep the current effort or click a level to keep the current model. By default, the native button collapses to **…**. Click it to open the original Codex menu.

**To change both settings, hover over a model name or click the highlighted model, then click a level in the desired model's row.** With the current model focused, press Enter to open the list, use the arrow keys to move, then press Enter to select or Escape to dismiss.

The grid lists models and versions down the left and effort levels across the top. A blue check marks the current pair. Hover over a dot to preview the level and click anywhere in the cell to select it. A dash marks an unavailable combination. Codex still handles any required Ultra confirmation. As space shrinks, the bar collapses to leave room for native controls.

**One lightning bolt selects Fast and two select Ultra Fast.** Click the active icon again to restore Standard. If the current model lacks a speed, hover over the dimmed icon to see a compatible model at the current effort. Click the named combination at the bottom of the menu to switch both. Acceleration can use more quota. Ultra Fast is independent of Ultra reasoning effort.

Manual choices apply to the current draft or thread and take priority over automatic selection. Global defaults stay unchanged. The bar works with automatic selection off.

When automatic selection is enabled, the highlights slide to the new settings. Manual clicks and sending take effect immediately. Ringside skips these transitions when Reduce Motion is on.

Click the usage ring and open **外观与布局 → 模型与强度快捷栏**. The layout changes immediately and persists across restarts without changing your model, effort or speed.

**Pin your preferred models** with **左侧常显模型** (left) and **右侧常显模型** (right). For example, pin GPT-6.3 Astra on the left and GPT-6.2 Astra on the right. Pins are saved locally. If you switch to a third model, the bar shows it alongside the pins when space permits and highlights the active model. Temporarily unavailable pins return to their positions when available again.

Both slots default to **自动** (Automatic). Switching between the two shortcuts keeps them in place. When a slot needs filling, the bar favors the models you switch to most often through the shortcuts in this window. The most recent choice wins a tie. Counts stay in memory for the lifetime of the window.

| Layout | Controls |
|---|---|
| 强度优先 (default) | Click an effort on the left, speed in the middle or model on the right. Unavailable levels are dimmed. |
| 刻度 | Hover to preview, then click or drag to a stop. Press Escape or release outside the scale to cancel. |
| 极简 | Hover over or click the current effort or model to reveal the other choices. |
| 模型优先 | Keep the original order of model, effort and speed. |

Both display switches are on by default.

- Turn off **精简原生模型按钮** to restore the original model name, effort and speed icon while keeping the shortcuts.
- Turn off **模型与强度快捷栏** to use only the native controls. Re-enabling the bar restores your previous compact button preference.

## Automatic reasoning effort, model and speed for new tasks

Click the usage ring, open **自动选择** (Automatic selection) and enable **自动选择思考强度** (Automatic reasoning effort). This preference is off by default and persists across restarts.

**Only the first draft of a new task is eligible.** Type or paste your request and check the selection in the native Codex picker. Manual choices take precedence for the rest of that draft. Follow-ups leave the selection alone, and global defaults stay unchanged.

The six-level scale shows the allowed range, initially **Light to Extra High**. Drag either endpoint or click a level to move the nearer bound. To allow all six levels, keep **最低强度** at Light and raise **最高强度** to **Ultra**. Each level must be supported by the selected model and enabled in Codex. Ultra can use subagents. Any confirmation Codex requires remains up to you.

| Example request | Local suggestion before applying limits |
|---|---|
| Fix a typo in the README | Light |
| Add a button to the home page | Medium |
| Debug a login crash | High |
| Refactor the entire project | Extra High |
| Redesign the UI across the entire app. Keep the interactions unchanged. | Extra High |
| Plan a zero-downtime production migration | Extra High |
| Formally verify a single distributed protocol for all possible interleavings | Max |
| Redesign the UI and interactions across the entire app | Ultra |
| Run independent tasks in parallel to refactor the cache, debug a memory leak and conduct a security audit | Ultra |

Set equal bounds to lock the effort, or request a level on its own line, such as `Reasoning effort: High`. Ringside chooses the nearest available level within the bounds or keeps the current selection if none qualifies. A missing level alone never triggers Ultra.

**判断模型** (Classifier) defaults to local rules. For model-based classification, try GPT-6 Luna first or switch to GPT-6.2 Sol. See [OpenAI’s model selection guidance](https://developers.openai.com/api/docs/guides/model-selection). The classifier estimates difficulty independently of execution model bounds.

**Choosing a classifier model sends draft text before submission and uses additional allowance.** Local rules apply as you type, so you can send immediately. After a pause of about half a second in the focused composer, the classifier reviews the choice in the background. Edits cancel an outdated request. Ringside can review a quick revision immediately after the next pause, then allows one more request every four seconds during continuous edits. Sending early, a timeout or an unavailable classifier leaves the local choice in effect. Explicit effort requests and equal bounds skip remote classification.

Ringside classifies common greetings such as `hi` and simple arithmetic such as `1+1` locally as Simple. If you continue typing a request such as “Hi, help me debug a login crash”, Ringside reassesses the full draft.

Ringside considers what will change and how widely it applies. A product-wide redesign can split visual design and interaction flows between agents. Editing one page, recoloring every button or requesting sequential work does not qualify on that basis. Clear local Ultra selections skip classifier review. Your effort bounds, model support and any Codex confirmation still apply.

The rules and classifier prompt draw on [OpenAI reasoning guidance](https://developers.openai.com/api/docs/guides/reasoning#reasoning-effort) and the [Codex models guide](https://developers.openai.com/codex/models/). Ringside's estimates can be wrong.

### Execution model and speed

Under **自动选择**, **跨模型自动选择** (Automatic model selection) and **自动选择速度** (Automatic speed) are separate switches. Both are off by default. Model and speed follow task difficulty, so raising the effort floor to High still leaves a typo fix in the Simple category.

**最低模型** and **最高模型** optionally set the lowest and highest execution models. Both default to **不限** (unrestricted). Set them to the same model to pin it. A minimum of GPT-6.2 Sol raises a simple task from GPT-6 Luna to Sol without changing the saved preference or restricting the classifier. The panel previews the effective choices. Clearing the bounds restores your preferences.

Ringside orders the model families Luna, Terra, Sol and Astra, with older versions first in each family. Performance depends on the task. With either bound set, Ringside looks for the nearest model in that interval that supports an allowed effort. If none qualifies, the native selection stays unchanged. Without bounds, an unavailable preference falls back to the current model.

| Difficulty | Suggested model | Automatic speed preference |
|---|---|---|
| Simple (Light) | GPT-6 Luna | Standard |
| Routine (Medium) | GPT-6.2 Sol | Fast → Standard |
| Complex (High or above) | GPT-6.3 Astra | Ultra Fast → Fast → Standard |

Enable **自动选择速度** and allow Fast and Ultra Fast separately. Both [consume additional usage](https://learn.chatgpt.com/docs/agent-configuration/speed). With neither checked, automatic speed chooses Standard. Unsupported or disallowed tiers are skipped. If speed eligibility is unknown or managed by your organization, Ringside leaves the native setting alone. Speed selection never changes the model. Ultra Fast speed and Ultra reasoning are separate settings.

## Install

One-command installation requires **macOS 13+** (Apple Silicon or Intel) and a signed-in compatible desktop client. **You do not need Node.js, npm, Homebrew or Xcode Command Line Tools.** The release includes a private Node runtime and a precompiled helper. The development host is `/Applications/ChatGPT.app`, version `26.1027.30824`; other host versions depend on compatible internal interfaces. CLI and panel labels currently use Chinese.

### Option 1: One-command install (recommended)

Paste into Terminal:

```bash
curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash
```

Available starting with release **0.2.0**. The script selects your native architecture (including Apple Silicon terminals running under Rosetta), downloads a release bundle over HTTPS, checks its SHA-256, and installs under your user account. It does not use or change your system Node, shell configuration or Homebrew installation; no `sudo` is required. The background task also uses the private runtime. Installation leaves an already-open desktop session running.

If rings do not appear, save your work, quit the desktop app with ⌘Q, and reopen its original icon. The add-on may reopen a freshly launched client once, subject to the safeguards below.

Observe mode disables that startup handoff:

```bash
curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash -s -- --observe
```

To inspect the installer before running it, download `install.sh` from [Releases](https://github.com/tccpc/codex-ringside/releases), read it, then run `/bin/bash install.sh`. Use `--version 0.2.0` to select an exact release. To set a custom host path, export it before running the one-command installer:

```bash
export CODEX_RINGSIDE_APP="/Applications/ChatGPT.app"
```

After installation, status and uninstall work without npm:

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
```

### Option 2: Ask an AI assistant

Copy this prompt into an assistant that can run commands on your Mac:

```text
Please install Codex Ringside on my Mac: https://github.com/tccpc/codex-ringside
Read the README and explain what will be installed, including the local debug port.
Check macOS 13+ and a compatible signed-in desktop client. If unsupported, stop.
Use the README's one-command installer. It bundles Node and the helper; do not install Homebrew, Node or Xcode tools for this task.
Preserve existing settings. If the app is outside the default location, export CODEX_RINGSIDE_APP with its detected path.
After installation, run "$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status.
Report whether the agent is running and the ring is placed, and give the uninstall command.
If needed, ask me to save my work and reopen the client manually. Do not close or force-quit it.
```

### Option 3: npm / source installation

For developers who already have **Node.js 22+ and Xcode Command Line Tools**:

```bash
npx codex-ringside@latest install
```

This path compiles the Swift helper locally. It requires a working system Node; if `npx` crashes with a missing Homebrew dynamic library, use Option 1. Downloading the npm package alone never installs or starts the agent: there are no install lifecycle hooks. npm users can continue using `npx codex-ringside@latest <command>` for status, background settings and uninstall.

| Location | Contents |
| --- | --- |
| `~/Library/Application Support/CodexRingside` | Program, private Node and its license (one-command install), helper, settings and state |
| `~/Library/LaunchAgents/com.codexringside.agent.plist` | Background agent |
| `~/Library/Logs/CodexRingside` | Agent logs |
| `~/Library/Application Support/CodexRingside Backups` | Local installation/migration backups |

Host resolution order: `CODEX_RINGSIDE_APP`, legacy `CODEX_PLUS_APP`, saved path, then `/Applications/ChatGPT.app`.

## Upgrade and migrate from Codex Plus

**Automatic updates are enabled by default.** About one minute after the agent starts, it checks the latest stable GitHub Release, then checks every six hours. Check times survive restarts. A newer release is downloaded for the running architecture, verified against its SHA-256 manifest, checked for the expected version/runtime, and installed with its private Node. Drafts, prereleases and downgrades are skipped. Failed checks or installations retry after one hour.

An independent update job restarts only the Ringside agent, leaving the desktop session open. The app path, observe mode, background, images and update preference are preserved. Files are backed up before replacement; if the new watcher fails to become ready, the installer restores previous files, runtime and service state. Uninstalling, reinstalling or disabling updates during a download cancels that automatic installation. A lock prevents overlapping installation, update replacement and uninstall operations.

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --check
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --disable
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --enable
```

These commands update immediately, check only, disable or enable automatic updates. `status` includes an `update` object with the installed/latest versions, preference, check times and last error; timestamps are Unix milliseconds. Update logs are in `~/Library/Logs/CodexRingside/update.log` and `update.err.log`. A version-pinned install still follows future stable releases; disable automatic updates to keep a pinned version or source changes.

Older versions need one manual reinstall to receive this feature. Existing Ringside settings take precedence over Codex Plus settings; first migration preserves the old settings and retires `com.codexplus.agent`.

Backups remain in `CodexRingside Backups/install-*`. `receipt.json` records original paths and service states; `0` contains the previous Ringside installation and `1` the previous Codex Plus installation. Backups can contain private paths and images. Keep them local and remove them manually when satisfied with the upgrade. Uninstall preserves backups.

Reinstalling preserves observe mode; `--observe` explicitly disables startup handoff. To re-enable it, unload the agent, set `allowClientRestart` to `true` in the installed `settings.json`, then reinstall. npm/source users can use `npx codex-ringside@latest update`; a successful update switches the managed installation to the standalone bundle with private Node, without changing the source checkout. `npx codex-ringside@latest install` continues to require development tools.

## Background controls

A fresh installation automatically applies the bundled wallpaper: image source, cover layout, 134% zoom, top-left alignment, zero transparency and blur, 100% brightness/contrast/saturation, and no crop. The image is stored inside the add-on's directory; no separate download or file selection is needed. Upgrades, reinstalls and Codex Plus migrations preserve existing images and settings, including leaving backgrounds off for users who never enabled them. You can change the image, adjust the controls or turn the background off at any time. Framing varies with window proportions; the client's light/dark appearance setting is preserved.

Click a ring and select **外观与布局** (Appearance and layout), or go there directly with **背景设置** in the hover panel. Right-clicking the ring or pressing Enter, Space or Shift+F10 while focused also opens settings. Panel changes apply immediately. CLI changes apply within five seconds.

Open the native usage menu from the hover panel or press ArrowDown while the ring is focused. This entry is hidden on clients without a compatible native usage button.

| Source | Behavior |
| --- | --- |
| `default` | Original appearance |
| `image` | Chosen image, positioned within the window |
| `wallpaper` | Desktop wallpaper aligned with the screen |
| `glass` | Host system glass, with a blurred-wallpaper fallback |

Transparency and blur control the effect. Images support cover, contain, stretch, center and tile layouts; drag positioning, scroll-to-zoom, crop and color adjustments. A new image resets position, crop and color while keeping transparency and blur. If transparency would hide a newly chosen image, it returns to 45% unless explicitly overridden.

The appearance switch uses the host's own system/light/dark setting and synchronizes with its settings page. It is hidden when compatible internal functions cannot be found.

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background image ~/Pictures/photo.jpg --transparency 50 --blur 8
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --layout contain --zoom 120 --y 20
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --crop 10,0,80,60
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background default
```

Options without a source keep the current source. `background` without arguments prints the saved configuration. Crop values are left, top, width and height in percentages; `--crop none` clears the crop. `--help` lists flags and `--version` prints the version; both work without an installed host.

### Limitations

- Native glass depends on the host window state. In the tested host, unfocused, opaque or very large windows lose native glass; the glass source then uses blurred wallpaper. Ringside cannot change native window properties to produce clear transparency.
- Dynamic/aerial wallpapers may expose a different static image through macOS. Use a chosen image when an exact match matters.
- Wallpaper changes can take 60 seconds to refresh; alignment can briefly lag during window movement.
- Background cleanup uses host DOM heuristics. Terminals, code blocks, canvases and embedded web content are left alone; an unfamiliar page may retain opaque areas.
- Host updates can break rate-limit reading, placement or theme integration. Disable the background or uninstall if problems arise.

### Recommended wallpaper sites

Find a background image on these sites:

| Site | Highlights |
| --- | --- |
| [Wallhaven](https://wallhaven.cc/) | A broad wallpaper collection with keyword, resolution and aspect-ratio filters |
| [WallpaperHub](https://www.wallpaperhub.app/) | Windows, Surface and Fluent Design wallpapers in sizes for different devices |
| [Peapix](https://peapix.com/) | Bing daily wallpapers and Windows Spotlight images, including landscapes, architecture and nature photography |
| [Unsplash](https://unsplash.com/wallpapers) | HD photography wallpapers covering nature, travel, animals and more |
| [Pexels](https://www.pexels.com/search/desktop%20wallpaper/) | A photography library with desktop, 4K and dark wallpaper categories |

Download an image to your Mac, click a sidebar ring and open **外观与布局**. Choose the `image` source and select the file. You can also set it as your macOS desktop wallpaper and choose the `wallpaper` source to align the background with your desktop.

## Status and troubleshooting

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
```

Look for `agent: "running"`, `cdp.windows[].card.placed`, and `cdp.windows[].background.applied`. `card.replacesNative` confirms replacement of the native usage icon; `card.credits` and `card.plan` show current allowance details. `nativeGlass: false` means the host disables native glass. `startup.event` and `startup.reason` explain pending or skipped handoffs; `ageMs` and `inputIdleMs` show process age and input idle time at that decision. Status may contain private paths and window URLs; redact it before sharing.

`cdp.windows[].taskTabs` reports the mode, visibility, group and task counts, and whether the last refresh failed. In the default mode, the bar hides when there are no matching tasks or pinned projects.

If no ring appears, verify the signed-in host, application path and whether port 39222 is occupied. Node and Command Line Tools checks apply only to npm/source installations. A missing release asset means that version does not contain a standalone bundle; use 0.2.0 or later. A checksum or download failure stops before changing the installed app; retry when the network is available. Installing while the host is open does not trigger a restart. Save your work and reopen its original icon when convenient. Check `~/Library/Logs/CodexRingside` for errors.

Missing or expired allowance data is shown as unavailable. Account switches reset the app-server connection. The number of rings follows the valid allowance windows returned for your account.

## Startup safeguards

If only a page or renderer restarts and the debug port remains available, the agent immediately schedules a rescan on context reset in addition to its five-second periodic scan.

For ordinary launches, only a new instance discovered within eight seconds is considered. Before handoff it must be the only instance, fully launched, in the foreground, and have received no keyboard, click or scroll input since launch. Its command line must be known with no debug port, port 39222 must be free, and the previous attempt must be over 120 seconds old.

**After a desktop update or managed soft restart**, Ringside matches the replacement process within three minutes for a build change (or within 60 seconds when a debug-enabled session relaunches with the same build, including across brief process overlaps). That replacement qualifies for update recovery:

- If the new process stays in the background without ever showing a foreground window, Ringside can reopen it there once it has finished launching and is at least three seconds old, without requesting focus.
- System input counters include activity in other apps and in-app restart clicks. Ringside discounts input while the replacement has not yet displayed a foreground window and window visibility is known. Foreground handoff still waits for one second of inactivity, and any new input after a foreground window appears (or when visibility is unknown) cancels the handoff. One update recovery is allowed after an initial launch within the 120-second cooldown window (subject to a 10-second minimum gap).

Temporary failures to read arguments, overlapping old/new processes, a retiring port listener and a window still starting are retried until thirty seconds after launch. The native helper checks process changes once per second to catch missed workspace launch notifications. Unchanged state does not spawn additional snapshot processes. In `status`, `startup.desktopUpdate` identifies an update and `startup.shown` records whether Ringside brought the reopened window forward. If startup is skipped or times out, save your work, quit with ⌘Q and reopen the original icon, waiting for the rings before interacting.

An app already running when the agent starts is never handed off. Only normal system `terminate()` is used: refusal or a ten-second exit timeout ends the attempt. User activity during handoff prevents focus stealing. Normal startup can take a few extra seconds and show the window reopening once.

## Uninstall

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
```

This removes current and legacy agents and the update job, moves the private Node runtime and program/settings/logs to the Trash and removes injected UI. Backups remain. The desktop application bundle is unchanged. The debug port remains active until that desktop process exits; the next ordinary launch has no Ringside debug flag.

## Security and privacy

Ringside starts the host's bundled `codex app-server`, reads `account/rateLimits/read` over stdio and refreshes every 60 seconds while a host window is connected. It injects UI through local Chrome DevTools Protocol port 39222 without modifying the signed app bundle.

**The debug endpoint has no authentication.** Local software can execute JavaScript in the desktop renderer through it. Never expose, forward or proxy port 39222. Use this add-on only where you trust the other local software.

Task tabs use sidebar metadata in the window. Preferences store the display mode and hashed IDs of pinned projects. Ringside has no telemetry and does not open project files or the conversation database.

Automatic effort saves its switches, bounds, classifier and execution model IDs and speed preferences. While enabled, Ringside queries the sign-in type and model catalog. Local classification keeps draft text inside the window. Selecting a judge sends up to 4,096 characters from the first draft (both ends for long drafts) through the background agent to the bundled Codex CLI for an ephemeral read-only classification with the current ChatGPT login. Ringside does not attach files, conversation history or project contents, or write the draft to its own logs or settings.

The first hover reads usage metadata from JSONL files under `sessions/` and `archived_sessions/` in `CODEX_HOME` (default `~/.codex`), including `.jsonl.zst` when supported. Task names come from `session_index.jsonl`. Ringside skips message bodies, keeps the report in memory and sends it only to the requesting desktop window. It never uploads the report or writes it to disk.

When the server supplies an account ID, only matching sessions count. Otherwise only records without an account ID count, and they may span multiple accounts. The panel flags unscoped results and warns when records cannot be read or matched.

Ringside checks only the modification time of `auth.json`. The host CLI makes its own network requests. Automatic updates request the public GitHub release API and assets without account tokens or local settings, paths or images. Use `update --disable` to stop automatic requests.

Global reset forecast reminders are enabled by default and fetch public read-only data from [Codex Forecast](https://codex.lunarwerx.com/) (`/api/v1/forecast`, `/stats`) and [Codex Resets](https://codex-resets.com/zh-CN) (`/api/v1/status`, `/api/v1/resets`, `/zh-CN.md`) at most once every 5 minutes while a host window is connected. No account, prompt or local data is sent. In-UI badges highlight scheduled resets, watch/hint boosts, high probability or recently landed resets without system notifications, and hovering offers a localized Chinese **重置雷达** tab with intervals, reset categories and translated announcements. Turn it off or change the threshold (20%–80%) under Appearance & Layout.

The panel and CLI copy newly selected images to `CodexRingside/user-images` so the agent can use them even if the original moves. The panel may resize large images first. Converted images and wallpapers are cached in `CodexRingside/background`. Images and settings stay on your Mac. See [SECURITY.md](SECURITY.md).

## Development

```bash
git clone https://github.com/tccpc/codex-ringside.git
cd codex-ringside
npm ci --ignore-scripts
npm run verify
```

Development requires Node.js 22+ and Xcode Command Line Tools. Verification runs syntax checks, unit tests and tests the actual packed CLI and Swift source. `npm run build:standalone` builds a native release bundle; `npm run check:standalone` tests its real runtime, helper, installation and rollback with simulated services and unusable system development tools. There are no runtime npm dependencies. CI covers Node.js 22/24/26 and compiles on Apple Silicon and Intel macOS. Full host compatibility requires a real signed-in client.

For the browser-only fixture, run `python3 -m http.server 4173 --bind 127.0.0.1` from the checkout and open `http://127.0.0.1:4173/test/fixtures/card.html`. It uses simulated data and gradient images.

See [CONTRIBUTING.md](CONTRIBUTING.md), [release guide](docs/RELEASING.md) and [changelog](CHANGELOG.md). Distributed under [MIT](LICENSE), with upstream notices in [NOTICE](NOTICE).
