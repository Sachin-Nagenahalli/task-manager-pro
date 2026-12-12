# Task Manager Pro — Live Browser E2E Test Report

**Target Environment:**
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8080` (`GET /actuator/health`)
- Chrome Instance Provided: `Chrome 157.0.8103.79`, port `9222`, `ws://localhost:9222/devtools/browser/c610e739-4bb5-4bae-b2b7-61a28a776e37`
- Browser Automation Subagent: [Live Browser E2E Tester](conversation://77886123-eca6-4091-b1e9-381d48c6db6d)

---

## Overall Status: **BLOCKED**

Re-tested `mcp_chrome_devtools_list_pages` after Chrome remote debugging was started on port `9222`. The built-in `browser` subagent (`chrome_devtools` MCP) remained unable to attach to the running Chrome instance.

### Exact Limitation & Connection Error
```text
Encountered error in tool execution: Could not connect to Chrome. Check if Chrome is running and remote debugging is enabled by going to chrome://inspect/#remote-debugging.
Cause: Could not find DevToolsActivePort for chrome at /Users/a2251/Library/Application Support/Google/Chrome/DevToolsActivePort
Cause: ENOENT: no such file or directory, open '/Users/a2251/Library/Application Support/Google/Chrome/DevToolsActivePort'
```

**Root Cause & MCP Configuration Audit:**
- The `chrome_devtools` MCP server used by the `browser` subagent is a built-in Antigravity MCP server mounted directly into the `browser` subagent runtime using `--autoConnect`, which discovers Chrome exclusively via `/Users/a2251/Library/Application Support/Google/Chrome/DevToolsActivePort`.
- Inspection of Antigravity configuration files confirmed there is no user-editable `--autoConnect` setting to switch to `--browserUrl=http://127.0.0.1:9222`:
  - `/Users/a2251/.gemini/config/mcp_config.json` is empty (`0` bytes).
  - `/Users/a2251/.gemini/config/plugins/chrome-devtools-plugin/plugin.json` (`1.14.0`) contains metadata only (and no `mcp_config.json`).
  - `/Users/a2251/.gemini/antigravity/mcp/chrome_devtools/` contains tool JSON schemas only (`list_pages.json`, etc.).
  - `/Users/a2251/.gemini/config/config.json` is protected by the system permission boundary.
- There is also no agent tool to restart/reload Antigravity MCP servers mid-session.
- Although Chrome (`157.0.8103.79`) is listening on `ws://localhost:9222/devtools/browser/c610e739-4bb5-4bae-b2b7-61a28a776e37`, `/Users/a2251/Library/Application Support/Google/Chrome/DevToolsActivePort` does not exist (consistent with Chrome running under a separate `--user-data-dir` rather than the default Chrome profile with `chrome://inspect/#remote-debugging` enabled).

---

## Scenario Results

| # | Scenario | Result | Notes |
|---|---|---|---|
| 1 | Unauthorized API & route handling | **BLOCKED** | `chrome_devtools` MCP failed on `list_pages` (`DevToolsActivePort` `ENOENT`) |
| 2 | Login and logout (`demo@taskflow.app` / `Password1!`) | **BLOCKED** | No browser session established |
| 3 | Dashboard rendering and statistics | **BLOCKED** | No browser session established |
| 4 | Navigate through all sidebar pages | **BLOCKED** | No browser session established |
| 5 | Create, edit, complete, and delete tasks (+ refresh persistence) | **BLOCKED** | No browser session established |
| 6 | Create projects & assign tasks; create labels & apply/filter | **BLOCKED** | No browser session established |
| 7 | List, Calendar, and Kanban views + drag-and-drop persistence | **BLOCKED** | No browser session established |
| 8 | Create habits, record completion, view history | **BLOCKED** | No browser session established |
| 9 | Verify analytics charts (weekly & monthly) | **BLOCKED** | No browser session established |
| 10 | Notifications (view, filter, mark read) | **BLOCKED** | No browser session established |
| 11 | Settings and theme updates + reload persistence | **BLOCKED** | No browser session established |
| 12 | Responsive layout at desktop and mobile widths | **BLOCKED** | No browser session established |
| 13 | Browser console errors & failed network requests | **BLOCKED** | No browser session established |

---

## How to Unblock Live Browser Testing

1. **Option A (For `--autoConnect`):** In your **default** Google Chrome profile (without a separate `--user-data-dir`), open `chrome://inspect/#remote-debugging` and check **Enable remote debugging** so Chrome writes `/Users/a2251/Library/Application Support/Google/Chrome/DevToolsActivePort`.
2. **Option B (For custom `--user-data-dir` on port 9222):** Configure the `chrome-devtools` MCP server with `--browserUrl=http://127.0.0.1:9222` instead of `--autoConnect` so it connects directly to port `9222`.
