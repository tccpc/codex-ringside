<div align="center">

# Codex Ringside

**One-click model, effort & speed controls · Live tok/s meter · Local token usage · Reset radar · Auto-selection · Task tabs · Custom backgrounds for Codex on macOS**

**English** · [简体中文](README.zh-CN.md)

<p>
  <a href="https://github.com/tccpc/codex-ringside/releases/latest"><img src="https://img.shields.io/github/v/release/tccpc/codex-ringside?style=flat-square&color=087c60&label=Release" alt="Latest Release"></a>
  <img src="https://img.shields.io/badge/macOS-13%2B%20(Apple%20Silicon%20%26%20Intel)-1f2328?style=flat-square&logo=apple&logoColor=white" alt="macOS 13+">
  <img src="https://img.shields.io/badge/Install-Zero%20Dependencies-2563eb?style=flat-square" alt="Zero Dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-657380?style=flat-square" alt="MIT License"></a>
</p>

Also use Antigravity on macOS? [Antigravity Ringside](https://github.com/tccpc/antigravity-ringside) adds quota rings, live token speed and project tabs. [Download the latest release](https://github.com/tccpc/antigravity-ringside/releases/latest).

<p>
  <a href="#install-in-30-seconds">⚡ Install</a> ·
  <a href="#features-and-live-demos">✨ Features & Demos</a> ·
  <a href="#updates-migration-and-maintenance">🔄 Updates & Ops</a> ·
  <a href="#security-and-privacy">🔒 Security & Privacy</a> ·
  <a href="#development-and-contributing">🛠 Contributing</a>
</p>

<p><sub>Unofficial community add-on. Not affiliated with or endorsed by OpenAI. Leaves the signed app bundle untouched and uninstalls cleanly.<br>Parts are adapted from <a href="https://github.com/Lorie7813/codex-usage-card">Codex Usage Card</a>; see <a href="NOTICE">NOTICE</a>.</sub></p>

<br>

<img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/background-settings.png" width="880" alt="Codex Ringside overview: sidebar allowance rings, background settings panel and custom desktop styling">

</div>

---

## Why Codex Ringside?

Power users of the Codex desktop app on macOS often run into the same friction points: **too many clicks to switch models or effort**, **no live output speed**, **unclear per-task token usage**, **forgetting to dial down effort for small edits**, and **juggling tasks across projects**.

Codex Ringside solves them all in one lightweight add-on:

| Highlight | What you get |
| --- | --- |
| ⚡ **Zero-dependency install** | One command installs a **private Node runtime and precompiled native helper**—no Node, npm, Homebrew, Xcode tools, or `sudo` needed |
| 🎯 **Faster composer workflow** | Switch models, reasoning effort, Fast / Ultra Fast, and project tasks in a single click without digging through nested menus |
| 📊 **Transparent quota & speed** | Segmented sidebar rings, per-task & per-model token breakdowns with API USD estimates, plus live `tok/s` and TTFT telemetry |
| 🧠 **Smarter quota spending** | Optional first-draft auto-selection matches difficulty to effort, model, and speed; the global reset radar helps time heavy runs |
| 🛡 **Non-invasive & private** | **Never modifies `app.asar` or app signatures**; usage stays in memory, local rules keep drafts inside the window, zero telemetry |

> [!TIP]
> **Requirements**: macOS 13+ (Apple Silicon or Intel) and a signed-in compatible desktop client. Developed and verified on `/Applications/ChatGPT.app` (`26.1027.30824`); other host versions rely on compatible internal interfaces. CLI and panel labels currently use Chinese.

---

## Install in 30 seconds

### Option 1: One-command install (recommended)

Paste this command into Terminal (available starting with release `0.2.0`):

```bash
curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash
```

The installer detects your native architecture (including Apple Silicon terminals running under Rosetta), downloads the release bundle over HTTPS, verifies its SHA-256 checksum, and installs under your user account. **It does not touch your system Node, Homebrew, or shell config, and leaves open desktop sessions running.**

If the sidebar rings do not appear right away, save your work, quit the desktop app with `⌘Q`, and reopen its original icon.

<details>
<summary><b>More install options (observe mode, custom host path, inspect script, pin version)</b></summary>

- **Observe mode** (disables automatic startup relaunch handoff):
  ```bash
  curl -fsSL https://github.com/tccpc/codex-ringside/releases/latest/download/install.sh | /bin/bash -s -- --observe
  ```
- **Custom host path** (export before running the installer):
  ```bash
  export CODEX_RINGSIDE_APP="/Applications/ChatGPT.app"
  ```
- **Inspect first or pin a version**: download `install.sh` from [Releases](https://github.com/tccpc/codex-ringside/releases), review it, then run `/bin/bash install.sh` or pass `--version 0.8.1`.
- **Day-to-day commands** (no npm required):
  ```bash
  "$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
  "$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
  ```

</details>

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

<details>
<summary><b>Option 3: Developer npm / source install & file locations</b></summary>

For developers who already have **Node.js 22+ and Xcode Command Line Tools**:

```bash
npx codex-ringside@latest install
```

This compiles the Swift helper locally with no install lifecycle hooks (downloading alone never starts the agent). If `npx` crashes with a missing Homebrew library, use Option 1. npm users can run `npx codex-ringside@latest <command>` for status, backgrounds, and uninstall.

| Location | Contents |
| --- | --- |
| `~/Library/Application Support/CodexRingside` | Program, private Node & license (one-command install), helper, settings and state |
| `~/Library/LaunchAgents/com.codexringside.agent.plist` | Background LaunchAgent |
| `~/Library/Logs/CodexRingside` | Agent and auto-update logs |
| `~/Library/Application Support/CodexRingside Backups` | Local installation and migration backups |

Host resolution order: `CODEX_RINGSIDE_APP` → legacy `CODEX_PLUS_APP` → saved path → `/Applications/ChatGPT.app`.

</details>

---

## Features and live demos

Every demo below is rendered directly from the **real injected UI source** using simulated data (note: UI labels in the app are currently in Chinese).

### 1. One-click model, reasoning effort and speed selection

**Stop clicking through nested menus.** Models, all six reasoning effort levels, and speed tiers live right in the composer toolbar. Manual picks apply only to the current draft or thread without altering your global defaults.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/quick-picker-demo.gif" width="840" alt="One-click effort switching, Fast/Ultra Fast lightning toggles and 2D model-effort matrix (sample data)">
  <br><sub>Demo: switch effort → toggle Fast / Ultra Fast → open the 2D grid to change both model and effort in one click (sample data)</sub>
</p>

- **Direct one-click controls**: Click another model to keep your effort, or click an effort level to keep your model. The native trigger condenses to `…` by default and still opens the original Codex menu.
- **2D model × effort grid**: Hover over a model name or click the active model (or focus and press `Enter`, move with arrows, confirm with `Enter`, dismiss with `Esc`) to preview and switch both settings in one click. Unavailable pairs show a dash; any required Ultra confirmation stays with Codex.
- **Lightning speed toggles**: One bolt selects **Fast**, two select **Ultra Fast**; click the active icon again to return to Standard. If the current model lacks a tier, hover over the dimmed bolt to click a named cross-model option at the bottom of the menu (acceleration may use more quota; **Ultra Fast speed and Ultra reasoning effort are independent**).
- **Pin favorite models**: Under **外观与布局 → 模型与强度快捷栏**, pin **左侧常显模型** (left) and/or **右侧常显模型** (right) across restarts. Both default to **自动** (Automatic): switching between two shortcuts keeps them in place, and empty slots favor the models you pick most often in the current window (counts clear on close). Switching to a third model displays it alongside pins when space permits.
- **Smooth motion & compact reflow**: Automatic updates slide highlights smoothly while manual clicks and sending apply immediately (animations respect Reduce Motion). Narrow windows progressively collapse controls so native buttons always fit.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/quick-picker.png" width="840" alt="Effort-first, scale, minimal and model-first shortcut bar layouts (sample data)">
  <br><sub>Four built-in layouts selectable under 外观与布局 → 模型与强度快捷栏 (changes apply immediately and persist)</sub>
</p>

| Layout | Controls |
| --- | --- |
| **强度优先 (default)** | Effort on the left, speed in the middle, models on the right; unsupported levels dim |
| **刻度** | Hover to preview, click or drag to a stop; press `Esc` or release outside to cancel |
| **极简** | Shows only the active effort and model; hover or click to reveal options |
| **模型优先** | Original order: model, effort, then speed |

Both toggles default to on: turn off **精简原生模型按钮** to restore the full native button while keeping shortcuts, or turn off **模型与强度快捷栏** to use only native controls (re-enabling restores your previous compact preference).

---

### 2. Live output speed & first-token latency (TTFT)

**Know how fast a turn is actually streaming.** Enable **显示生成速率** under **外观与布局 → 模型与强度快捷栏** to place a live `tok/s` chip next to the shortcuts. Hover or focus it to inspect **eight metrics**.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/throughput-demo.gif" width="820" alt="Live tok/s meter chip and 8-metric speed details popover (sample data)">
  <br><sub>Demo: live streaming speed and ≈ TTFT estimate updating into exact post-turn timing across all 8 fields (sample data)</sub>
</p>

- **8 independent metrics**: Compares **recent speed** (last 10 seconds of active generation), **current/last turn speed**, and **historical average** (up to 10 recent batches for the same model and tier), alongside **output tokens**, **TTFT**, **generation time (est.)**, **tool wait time**, and **total duration**.
- **Live latency feedback**: Uses `≈` for estimated time to first assistant message start during a turn (or labels it as first reply latency if reasoning started first). Official TTFT replaces the temporary estimate when available and is the only value used in speed math.
- **The fixed-width rate label** is off by default. When enabled, it shows `— tok/s` on drafts or when no samples match. As the window narrows, the bar tightens spacing, then hides model icons. It hides the label only if the shortcuts still need more room.

<details>
<summary><b>Expand for throughput methodology and account boundaries</b></summary>

- Output counts arrive in batches and subtract reported tool waits and known TTFT. Per-turn usage records take priority; older logs match snapshots within the same turn and provider (incomplete logs yield approximate counts). Values are local estimates, not server-side timings.
- A tool call or completed usage batch before any reply defers TTFT until turn completion; missing official TTFT displays `—`.
- Only samples from the same thread, provider, model, and speed tier are combined—no cross-thread reference values are used. Consecutive requests retain valid recent speed while resetting turn details immediately; starting a turn after more than 10 minutes of inactivity clears prior samples.
- Account changes clear the window. Restarting or updating the agent preserves the boundary when the account and sign-in file match; a missing or invalid checkpoint may delay old-thread measurements until the next request.

</details>

---

### 3. Sidebar allowance rings & local token usage

**See your remaining quota and local token spend without leaving Codex.** Ringside replaces the native sidebar usage icon with allowance rings. Hover to preview usage. A left or right click pins the same panel. Click the rings again, click outside the panel, or press `Esc` to close it.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/local-usage-demo.gif" width="492" alt="Hover allowance rings for local usage across Today, Last 7 days, Daily drill-down and Models (sample data)">
  <br><sub>Demo: hover dual rings → switch to Last 7 days → open Daily and drill into a peak day → view Models (sample data)</sub>
</p>

- **Glanceable allowance rings**: Renders one segmented ring per valid server window (e.g., 5-hour / weekly), shifting from teal-green to amber (≤50%) and red-orange (<10%). Hover details show your plan, reset times, reset cards, and credit balances (rounded whole credits, explicit `0` or unlimited label; credit-only accounts omit percentage rings). Stale data (>150s), disconnects, and account switches clear old values immediately.
- **Multi-view local analytics**: Switch between **今日** (today), **近 7 天** (last 7 local calendar days), and active allowance windows. Inspect by **任务** (tasks), **模型** (models), or **每日** (days), click any date to drill in, and search lists of more than 8 tasks by title or short ID.
- **Trends & efficiency bars**: Mini charts plot token and cost trends while bars show **cache-hit share of input** and **reasoning share of output**. Counts format with 万 / 亿 and show exact values on hover.
- **Panel controls** at the bottom open **自动选择** (automatic selection), **外观与布局** (appearance and layout), or **用量菜单** (the native menu, including Manage usage). Use the back button on either settings page to return to usage. Older clients without a compatible native button show a standalone ring and omit **用量菜单**. Uninstalling restores the native icon.
- **With the rings focused**, press `Tab` to enter the panel. Press `Enter` or `Space` to pin it. Press `↓` to focus **用量菜单** when available, then `Enter` to open it.

<details>
<summary><b>Expand for local aggregation & API USD estimate rules (with static reference)</b></summary>

- **Aggregation**: Total tokens = input (including cache hits) + output (including reasoning). Continued task logs merge automatically; duplicate archives count once (retaining recorded speed when available), and subagents sharing a session ID roll up into the parent task.
- **Cost estimates**: Uses bundled [OpenAI API text rates](https://developers.openai.com/api/docs/pricing.md) matching each request's model and recorded speed tier. **Fast** (formerly Priority) and **Ultrafast** are priced separately; missing speeds use Standard rates. Speed premiums never alter token counts. Cache writes assume 30-minute retention; tool fees are excluded. Missing rates show `—`; an asterisk (`*`) flags subtotals excluding unpriced tokens.
- Covers records **on this Mac only** and may differ from account-wide usage or actual billing. See [Security and privacy](#security-and-privacy) for account matching rules.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/local-usage.png" width="380" alt="Local usage panel static reference (sample data)">
</p>

</details>

---

### 4. Global reset forecast radar

**Running low on quota—wait for a global reset or burn through it?** Enabled by default, the reset radar anonymously fetches public forecasts and announcements and displays them in the usage panel.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/reset-radar-demo.gif" width="492" alt="Pulsing sidebar badge and localized Chinese Reset Radar tab (sample data)">
  <br><sub>Demo: pulsing badge on low quota → compact summary strip → click into the localized Reset Radar tab (sample data)</sub>
</p>

- **The quota view** includes a compact summary strip. Click it or the **重置雷达** tab for **24h / 6h** probabilities and intervals, scheduled reset countdowns, localized Chinese status summaries, time-since-last-reset vs. recent median pace bars, 24h model skill score, and safe source links.
- **Categorized announcements**: Recent resets display Simplified Chinese translations tagged as **常规重置** (regular) or **重置卡** (banked reset card), with original English text on hover.
- **Visual-only corner badges**: A pulsing corner dot highlights **scheduled resets**, **watch/hint boosts**, **high probability** (default 40%), or **recently landed resets**, paired with quota-aware tips. Opening the radar settles the dot to static. **No toasts or system notifications.**
- **Configurable**: Toggle off or adjust the high-probability threshold (`20%`–`80%`) under **外观与布局 → 全站重置预测提醒**.
- **Anonymous read-only feeds**: Queries [Codex Forecast](https://codex.lunarwerx.com/) (`/api/v1/forecast`, `/stats`) and [Codex Resets](https://codex-resets.com/zh-CN) (`/api/v1/status`, `/api/v1/resets`, `/zh-CN.md`) at most once every 5 minutes without sending account, prompt, or local data.

---

### 5. Automatic effort, model and speed for new tasks

**Don't waste Astra Ultra on a typo fix—or manually bump effort for a refactor.** Hover over the sidebar rings, then choose **自动选择** at the bottom of the panel to let Ringside evaluate the **first draft of a new task** automatically.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/auto-effort-demo.gif" width="840" alt="Automatic effort, model and speed gliding smoothly across draft complexity, while manual overrides stick (sample data)">
  <br><sub>Demo: typo fix → bug debug → parallel redesign glides automatically; clicking Extra High manually locks it through further edits (sample data)</sub>
</p>

- **First draft only; manual always wins**: Typing or pasting selects a level immediately via local rules. Picking a level manually locks the rest of that draft, follow-ups are untouched, and global defaults never change.
- **Six-level bounds**: Drag either handle or click a stop on the **Light → Ultra** scale (initially **Light to Extra High**). Set equal bounds to lock an effort, or add a standalone line like `Reasoning effort: High` (still constrained by bounds, model support, and Codex confirmations).
- **Independent model & speed switches**: **跨模型自动选择** (model) and **自动选择速度** (speed) default to off and follow intrinsic task difficulty—raising the effort floor to High still treats a typo fix as Simple. Optional **最低模型 / 最高模型** bounds preview the effective mapping live.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/auto-effort-settings.png" width="440" alt="Automatic selection full settings panel with six-level scale, judge model, execution bounds and speed permissions (sample data)">
  <br><sub>Full 自动选择 panel (off by default, persists across restarts)</sub>
</p>

| Difficulty | Suggested model | Auto speed preference (opt-in per tier) | Example drafts (local rules) |
| --- | --- | --- | --- |
| **Simple (Light)** | GPT-6 Luna | Standard | `Fix a typo in the README`, `hi`, `1+1` |
| **Routine (Medium)** | GPT-6.2 Sol | Fast → Standard | `Add a button to the home page` |
| **Complex (High)** | GPT-6.3 Astra | Ultra Fast → Fast → Standard | `Debug a login crash` |
| **Extra High** | GPT-6.3 Astra | Ultra Fast → Fast → Standard | `Refactor the entire project`, `Redesign the UI across the entire app. Keep the interactions unchanged.` |
| **Max** | GPT-6.3 Astra | Ultra Fast → Fast → Standard | `Formally verify a single distributed protocol for all possible interleavings` |
| **Ultra** | GPT-6.3 Astra | Ultra Fast → Fast → Standard | `Redesign the UI and interactions across the entire app`, `Run independent tasks in parallel…` |

<details>
<summary><b>Expand for local rules vs. judge model, privacy notice & model ordering</b></summary>

- **Local rules (default)**: Instant, zero extra quota, and keeps draft text **inside the renderer**. Greetings (`hi`) and simple math (`1+1`) classify locally as Simple and re-evaluate if you type a real task afterward.
- **Classifier model (optional)**: Try GPT-6 Luna first or switch to GPT-6.2 Sol. **Note: choosing a classifier model sends up to 4,096 characters of the first draft (both ends for long drafts) through the bundled Codex CLI for an ephemeral read-only check before submission, and consumes additional allowance.** No files, history, or project contents are attached, and drafts are not logged. Reviews trigger after ~0.5s of idle focus (throttled to every ~4s during continuous edits). Sending early, timeouts, explicit effort lines, equal bounds, or clear local Ultra selections skip remote review.
- **Model bounds**: Families sort as `Luna → Terra → Sol → Astra` (older versions first). With bounds set, Ringside picks the nearest eligible model inside the interval supporting an allowed effort, or leaves the native selection untouched.
- **Speed tiers**: Separately allow Fast and Ultra Fast (both [consume extra usage](https://learn.chatgpt.com/docs/agent-configuration/speed)); with neither checked, only Standard is used. Unknown or organization-managed speed eligibility leaves native settings alone.
- Inspired by [OpenAI reasoning guidance](https://developers.openai.com/api/docs/guides/reasoning#reasoning-effort) and the [Codex models guide](https://developers.openai.com/codex/models/). Estimates can be wrong.

</details>

---

### 6. Bottom project task tabs

**Switch between active tasks across projects without scrolling the sidebar.** Tasks group cleanly along the bottom edge with live status indicators.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/task-tabs-demo.gif" width="840" alt="Bottom project task tabs showing running/review/attention icons, right-click pinning and task switching (sample data)">
  <br><sub>Demo: right-click a project to pin it on the left → click the green check task to switch and clear unread state (sample data)</sub>
</p>

- **Three clear states**: **Blue spinner** = running, **green check** = unread/ready for review, **amber icon** = awaiting approval or input. Tasks listed only in collapsed Recents also update accurately when finished (keeping the running indicator if completion cannot be confirmed).
- **Project jump & independent pinning**: Click a project name to start a new chat while scrolling and briefly highlighting it in the sidebar. Right-click (or focus and press `Shift+F10`) to choose **固定到底栏** (pin, even for empty projects) into an independent left scroll rail separate from Codex's native Pin. Pinning from the sidebar also works directly.
- Under **外观与布局 → 底部任务栏** or via the gear button on the right, choose **仅有任务时** (default, hides empty projects), **项目常显** (show all projects), or **关闭标签栏** (hide bar). Pinning from the sidebar while off re-enables **仅有任务时**.
- **Scope**: Shows only local tasks currently loaded in the Codex sidebar (including rows kept inside collapsed projects).

---

### 7. Custom backgrounds, desktop wallpaper & native glass

**Personalize your workspace right out of the box.** Fresh installs automatically apply the bundled wallpaper preset (cover, 134% zoom, top-left alignment, zero transparency/blur). Upgrades, reinstalls, and migrations preserve your existing images and preferences.

<p align="center">
  <img src="https://raw.githubusercontent.com/tccpc/codex-ringside/main/docs/images/background-demo.gif" width="800" alt="Switching between bundled image, transparency/blur, desktop wallpaper, glass fallback and light theme (sample data)">
  <br><sub>Demo: bundled wallpaper → adjust transparency & blur → desktop wallpaper → glass blur fallback → switch to light mode (sample data)</sub>
</p>

| Source | Behavior |
| --- | --- |
| `default` | Original Codex appearance |
| `image` | Custom image with cover/contain/stretch/center/tile, drag positioning, scroll zoom, crop, and brightness/contrast/saturation controls |
| `wallpaper` | macOS desktop wallpaper aligned to your window position on screen |
| `glass` | Host system glass, automatically falling back to blurred wallpaper when unfocused, opaque, or oversized |

- **Theme** follows the system, light, or dark setting in Codex. Changes sync both ways.
- To **edit an image**, hover over the sidebar rings, choose **外观与布局**, and click the background preview. You can replace, crop, reposition, or adjust the image. Press `Esc` to leave crop mode and again to return to the overview. Applied adjustments are kept.
- **Browser & webview surface shields**: Embedded browser sidebars, main panes, and webviews keep their native opaque surfaces while tracking resizes and corner radii. Terminals, code blocks, canvases, and embeds are left untouched.
- **Local image copies**: Selecting an image via panel or CLI copies it into `CodexRingside/user-images`, so moving or deleting the original never breaks your background.

<details>
<summary><b>Expand for background CLI commands, wallpaper sites & limitations</b></summary>

#### CLI controls (apply within 5 seconds)

```bash
# Set an image with transparency and blur
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background image ~/Pictures/photo.jpg --transparency 50 --blur 8

# Keep current source; adjust layout, zoom, position or crop (left,top,width,height %; --crop none clears)
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --layout contain --zoom 120 --y 20
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background --crop 10,0,80,60

# Turn custom background off
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" background default
```

Run `background` with no arguments to print saved settings, `--help` for flags, or `--version` for the version.

#### Recommended wallpaper sites

| Site | Highlights |
| --- | --- |
| [Wallhaven](https://wallhaven.cc/) | Large collection with keyword, resolution, and aspect-ratio filters |
| [WallpaperHub](https://www.wallpaperhub.app/) | Windows, Surface, and Fluent Design wallpapers across screen sizes |
| [Peapix](https://peapix.com/) | Bing daily wallpapers and Windows Spotlight photography |
| [Unsplash](https://unsplash.com/wallpapers) | HD nature, travel, and architecture photography |
| [Pexels](https://www.pexels.com/search/desktop%20wallpaper/) | Desktop, 4K, and dark wallpaper collections |

#### Limitations

- Because Ringside does not alter the host window properties, clear see-through transparency to other windows is unavailable. Native glass engages only when focused, not opaque, and smaller than 3840×2160 physical pixels; otherwise Ringside falls back to blurred wallpaper.
- Dynamic/aerial wallpapers may expose a static fallback image via macOS—use `image` when an exact match matters. Space switches can take up to 60s to refresh wallpaper, and alignment may briefly trail window drags.
- Host updates can change internal DOM, rate-limit reading, or theme integration; disable the background or uninstall if anything misbehaves.

</details>

---

## Updates, migration and maintenance

### Automatic updates (enabled by default)

About one minute after launch, the agent checks the latest stable GitHub Release and repeats every **6 hours**. Newer bundles matching your architecture are downloaded, SHA-256 verified, and installed with their private Node by an independent updater job that **restarts only the Ringside agent, keeping your Codex session open**. Drafts, prereleases, and downgrades are skipped; failures retry after one hour and unready watchers automatically roll back.

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update           # Update now
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --check   # Check only
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --disable # Disable auto-update
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" update --enable  # Enable auto-update
```

Logs live at `~/Library/Logs/CodexRingside/update.log` and `update.err.log`. Version-pinned installs still follow future stable releases unless you run `update --disable`.

### Status & troubleshooting

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" status
```

| Field | What to look for |
| --- | --- |
| `agent: "running"` | Background agent is active |
| `cdp.windows[].card.placed` | Sidebar ring placed (`replacesNative: true` confirms in-place replacement) |
| `cdp.windows[].background.applied` | Background active (`nativeGlass: false` means host glass is currently paused) |
| `cdp.windows[].taskTabs` | Mode, visibility, group/task counts, and last refresh status |
| `update` | Installed/latest versions, preference, check times (Unix ms), and last error |
| `startup.event` / `startup.reason` | Why a handoff waited or skipped (`ageMs`, `inputIdleMs`, `desktopUpdate`, `shown`) |

> Redact private paths and window URLs before sharing `status` output. If rings are missing, check the signed-in host path, port `39222`, and `~/Library/Logs/CodexRingside`.

### Uninstall

```bash
"$HOME/Library/Application Support/CodexRingside/bin/codex-ringside" uninstall
```

Removes current/legacy agents and the update job, moves the private Node runtime, program, settings, and logs to the Trash, and removes injected UI. Backups are kept and the desktop app bundle is unchanged. Port `39222` closes once that desktop process exits.

<details>
<summary><b>Expand for Codex Plus migration, architecture & startup safeguards</b></summary>

#### Migration from Codex Plus & backups

- Existing Ringside settings take precedence; first migration preserves old Codex Plus settings/images, retires `com.codexplus.agent`, and writes backups + `receipt.json` under `CodexRingside Backups/install-*`. A lock serializes install, update, and uninstall. Uninstall preserves backups (remove manually once satisfied; keep them local).
- Reinstalling preserves observe mode. To re-enable startup handoff, stop the agent, set `allowClientRestart: true` in `settings.json`, then reinstall.
- npm/source users can run `npx codex-ringside@latest update` to transition the managed copy to the standalone bundle without modifying their checkout.

#### How it works

- **Allowance data**: Runs the host's bundled `codex app-server` and queries `account/rateLimits/read` over stdio every 60 seconds while connected.
- **UI injection**: Connects via loopback Chrome DevTools Protocol (`127.0.0.1:39222`) without touching the integrity-protected `app.asar`.
- **Startup handoff**: Uses only normal system `terminate()` (aborting on refusal or 10s timeout) to reopen a fresh ordinary launch once with the debug flag.

#### Startup safeguards

- **Renderer/page reloads**: While the debug port remains open, context resets schedule an immediate rescan alongside the 5-second periodic scan.
- **Ordinary launches**: Only a sole new instance discovered within 8 seconds qualifies (pre-existing sessions are never touched). It must be fully launched, in the foreground, idle since launch, with no debug port, free port `39222`, and >120s since the previous attempt.
- **Desktop update & soft-restart recovery**: Matches replacement processes within 3 minutes for build changes (or 60s for same-build debug relaunches, including brief overlaps). Background-only replacements may reopen silently after 3s without stealing focus; foreground handoffs still wait for 1s of inactivity. One update recovery may cross the 120s cooldown (10s minimum gap). The native helper polls process changes once per second and retries transient startup races for up to 30 seconds.

</details>

---

## Security and privacy

- **Unauthenticated local debug port**: `127.0.0.1:39222` binds only to loopback, but any local process can execute JavaScript in the Codex renderer through it. **Never expose, forward, or proxy port 39222.** Use Ringside only where you trust other local software.
- **Zero telemetry, minimal local access**: Task tabs read sidebar metadata inside the renderer and store only the display mode and hashed project IDs. Ringside does not open project files or the conversation database, and checks only `auth.json`'s modification time to detect account switches.
- When the usage panel first opens, Ringside reads **local usage metadata** from JSONL files under `sessions/` and `archived_sessions/` in `CODEX_HOME` (default `~/.codex`, including `.jsonl.zst` when supported) plus titles from `session_index.jsonl`. Message bodies are skipped, results remain in memory only, and data is never uploaded or written to disk. Matching scopes strictly to the server account ID when provided (flagging unscoped data otherwise).
- **Auto-effort boundary**: Local rules keep drafts in the window. Choosing a classifier model sends up to 4,096 characters of the first draft (both ends for long drafts) via the bundled Codex CLI for an ephemeral read-only call (using extra allowance), without files, history, or local logging.
- **Public feeds & updates**: The reset radar anonymously polls [Codex Forecast](https://codex.lunarwerx.com/) and [Codex Resets](https://codex-resets.com/zh-CN) at most every 5 minutes; auto-updates query the public GitHub Release API (`update --disable` turns it off). Neither sends account tokens, local settings, paths, or images.
- **Local media**: Selected images and cached wallpapers stay locally in `CodexRingside/user-images` and `CodexRingside/background`.

See [SECURITY.md](SECURITY.md) for full details and private vulnerability reporting.

---

## Development and contributing

Development requires **Node.js 22+** and **Xcode Command Line Tools** (not needed for one-command end users). There are zero runtime npm dependencies.

```bash
git clone https://github.com/tccpc/codex-ringside.git
cd codex-ringside
npm ci --ignore-scripts
npm run verify
```

- `npm run verify`: Runs syntax checks, unit tests, and packs/compiles the CLI and Swift helper.
- `npm run build:standalone`: Builds a standalone release bundle for the current architecture.
- `npm run check:standalone`: Verifies real bundled Node, helper, install, reinstall, and rollback with system dev tools disabled.
- **Browser fixture**: Run `python3 -m http.server 4173 --bind 127.0.0.1` and open `http://127.0.0.1:4173/test/fixtures/card.html` (uses simulated data and gradients).

Issues and pull requests are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md), [docs/RELEASING.md](docs/RELEASING.md), [CHANGELOG.md](CHANGELOG.md), [LICENSE](LICENSE), and [NOTICE](NOTICE).
