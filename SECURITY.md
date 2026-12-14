# Security and privacy

## Reporting

Use [private vulnerability reporting](https://github.com/tccpc/codex-ringside/security/advisories/new). Include the affected version, reproduction and impact; do not post credentials or exploit details in public issues. The latest published version is the security-update target. This community project has no guaranteed response deadline.

## Debug endpoint

Ringside requests loopback port 39222 and rejects CDP WebSocket URLs outside allowed loopback hosts and that port. Address checking is **not authentication**. Local software can use this powerful endpoint to execute JavaScript in the desktop renderer and access data available there. Never expose, forward or proxy it. Avoid using the add-on alongside untrusted local software.

Uninstall removes the agent and UI. The listener belongs to the desktop process and closes when that process exits; reopen normally to run without the debug flag. Ringside never modifies the signed application bundle or disables operating-system protections.

## Data handling

- The app-server client requests rate-limit data and receives rate-limit updates. While automatic effort is enabled it also checks the sign-in type with `account/read` and requests the visible OpenAI model catalog with `model/list`. It does not request projects or chats. Server stderr is drained without logging because it can contain account details.
- Task tabs read sidebar metadata in the desktop window, including project names and paths, thread IDs, titles and status indicators. They do not read message bodies. Names and titles stay in the window. Tab settings store the display mode and a 64-bit hash of each pinned project ID. The `cdp.windows[].taskTabs` diagnostic contains only the mode, visibility, counts and refresh failure flag.
- Automatic reasoning effort is opt-in and applies only to the first question of a new task. Local rules run inside the renderer. Preferences store the switches, bounds, judge and execution model IDs and speed permissions. The judge can return only a difficulty level. Optional model and speed selection are both off by default. The renderer checks the native picker for model availability and permitted speed tiers before applying the user's preferences with default persistence disabled. Ringside does not submit the task.
- Selecting a judge explicitly allows a pre-submission excerpt of the first draft (up to 4,096 UTF-16 code units) to travel via a dedicated local binding to the agent and then to the chosen OpenAI model using the current Codex ChatGPT login. Each classification can consume additional allowance. Ringside checks the saved selection against the account's model list and passes the excerpt via stdin to an ephemeral, read-only Codex CLI process in a temporary work directory. The process does not inherit API key environment variables. Ringside does not include attachments or prior conversations and does not write excerpts to its own logs or settings. The model receives untrusted text and is instructed to classify only. Only a validated effort level can change the draft. The CLI and service have their own data-handling policies.
- On first hover, the agent scans JSONL files under `$CODEX_HOME/sessions` and `$CODEX_HOME/archived_sessions` (default home `~/.codex`), including Zstd archives when supported. It extracts session and account IDs, model, service tier, timestamps and token counts, and looks up task names in `session_index.jsonl`. It skips message bodies.
- Reports and usage caches stay in memory. Only the requesting desktop window receives the report, including task names. Ringside never uploads usage data or writes it to disk.
- Reports include only sessions matching the account ID from the rate-limit response. If the ID is missing, only unscoped sessions count. Those sessions may span accounts. The panel flags unscoped and incomplete results. Dollar estimates use a bundled price table without network requests.
- Only the modification time of `auth.json` is checked. Ringside does not read its contents. The host CLI has its own authentication/network behavior.
- Wallpaper and selected-image processing is local. Settings, images, backups and logs stay on the machine. There is no Ringside telemetry or upload endpoint.
- Automatic updates request the public GitHub latest-release API and release assets over HTTPS, without authentication tokens or local settings, paths or images. They are enabled by default and can be disabled with `codex-ringside update --disable`.
- The Swift helper reads event counts and idle timestamps without recording key contents. During early startup it checks the owner PIDs of onscreen windows to determine whether the new client has displayed a window. It takes no screenshots and stores no window list. Only a detected build change can qualify for background recovery. The helper checks input and focus again before requesting normal termination and never force-kills the desktop client.
- Diagnostics can include application/image paths and window URLs. Redact before sharing. Migration backups contain private local data and must not be attached to issues.

## Distribution

Packages include readable JavaScript and Swift source, no installation lifecycle hooks and no runtime npm dependencies. npm/source installation compiles the helper locally. Standalone bundles include the official Node binary and its license plus a helper compiled by the release workflow for macOS 13+. The build verifies pinned Node archive SHA-256 values in `scripts/node-runtime.json` and rejects non-system dynamic library dependencies. The shell installer downloads only over HTTPS and verifies the selected release bundle against that release’s SHA-256 manifest before execution. This check detects corrupted downloads; its trust is the GitHub release, not an independent signature. The shell installer and managed CLI do not use or modify the system Node. No Gatekeeper or quarantine settings are changed. Releases include SHA-256 checksums; official automated npm releases include provenance. The initial interactively published candidate has no CI provenance.

Publishing uses GitHub Actions OIDC bound to this repository and `release.yml`, without a stored npm publish token. Pull request CI has read-only repository permissions and does not publish.

The updater uses the same release trust as the shell installer. It only selects higher stable versions from the canonical repository, checks SHA-256 before extraction or execution, rejects archive links and paths outside the package directory, and validates package/runtime metadata. Updates use the installer's backup and rollback path in an independent one-shot job, preserving the running desktop session. The installation is rechecked under the install lock before replacement so a stale download cannot reinstall after uninstall or overwrite a concurrent reinstall.

中文：请通过上面的私密漏洞入口报告问题。39222 是无认证的本机调试端口，不要转发或暴露。日志分享前删除账号、路径、窗口链接等隐私信息，迁移备份留在本机。
