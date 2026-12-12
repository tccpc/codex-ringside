# Changelog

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
