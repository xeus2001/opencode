# Branch: dev_websearch

Replaced the Exa/Parallel MCP-based web search with a direct DuckDuckGo HTML scraper and shared browser headers.

## Web Search: Exa/Parallel -> DuckDuckGo

- Added `packages/core/src/tool/ddg-search.ts` — scrapes `html.duckduckgo.com/html/` with `htmlparser2`, parses results + `vqd` pagination token, supports offset-based continuation.
- Simplified `websearch.ts` in both `packages/core` and `packages/opencode` to delegate to `DDGSearch`. Removed provider selection (exa/parallel), `livecrawl`, `type`, `contextMaxCharacters` params. Added `continueToken` for pagination.
- Deleted `packages/opencode/src/tool/mcp-websearch.ts` (Exa/Parallel MCP client).
- Removed `RuntimeFlags` exa/parallel flags and related tests.
- Updated TUI tool-display label to "DuckDuckGo Search".

## Shared Browser Headers

- Added `browser-headers.json` + `browser-headers.ts` in `packages/core/src/tool/` — centralized browser identity (Firefox UA, sec-fetch headers). Editable via the JSON file.
- `webfetch.ts` now uses `browserHeaders` instead of a hardcoded Chrome User-Agent.

## Misc

- Database filename hardcoded to `opencode-websearch.db` (removed channel-based naming logic).
- Updated `README.md` and tests to match the new search implementation.
