import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { Integration } from "@opencode/core/integration"
import { WebSearch } from "@opencode/core/websearch"
import { WebSearchDdg } from "@opencode/core/plugin/websearch/ddg"
import { host, integrationHost, webSearchHost } from "./host"
import { requests, resetWebSearchFixture, webSearchIntegrationTest } from "./websearch-fixture"

const ddgHtml = `<!DOCTYPE html>
<html>
  <body>
    <div class="results">
      <div class="result results_links results_links_deep web-result">
        <div class="links_main links_deep result__body">
          <h2 class="result__title">
            <a rel="nofollow" class="result__a" href="https://effect.website">Effect</a>
          </h2>
          <a class="result__snippet" href="https://effect.website">Effect documentation</a>
        </div>
      </div>
      <div class="result results_links results_links_deep web-result">
        <div class="links_main links_deep result__body">
          <h2 class="result__title">
            <a rel="nofollow" class="result__a" href="https://example.com/second">Second result</a>
          </h2>
          <a class="result__snippet" href="https://example.com/second">Second snippet</a>
        </div>
      </div>
    </div>
  </body>
</html>`

const it = webSearchIntegrationTest

describe("WebSearchDdg.parseResults", () => {
  test("parses titles, urls, and snippets from DDG HTML", () => {
    expect(WebSearchDdg.parseResults(ddgHtml)).toEqual([
      { title: "Effect", url: "https://effect.website", content: "Effect documentation" },
      { title: "Second result", url: "https://example.com/second", content: "Second snippet" },
    ])
  })

  test("drops results without a title or url", () => {
    expect(WebSearchDdg.parseResults('<div class="result__body"><a class="result__snippet">orphan</a></div>')).toEqual(
      [],
    )
  })

  test("returns an empty list when there are no results", () => {
    expect(WebSearchDdg.parseResults("<html><body><p>no results</p></body></html>")).toEqual([])
  })
})

describe("WebSearchDdg.Plugin", () => {
  it.effect("registers DuckDuckGo without an integration and parses its HTML", () =>
    Effect.gen(function* () {
      resetWebSearchFixture(ddgHtml)
      const integrations = yield* Integration.Service
      const websearch = yield* WebSearch.Service
      yield* WebSearchDdg.Plugin.effect(
        host({ integration: integrationHost(integrations), websearch: webSearchHost(websearch) }),
      )

      expect(yield* integrations.get(Integration.ID.make("ddg"))).toBeUndefined()
      expect(yield* websearch.providers()).toContainEqual({
        id: WebSearch.ID.make("ddg"),
        name: "DuckDuckGo",
      })

      const output = yield* websearch.query({ query: "effect typescript", providerID: WebSearch.ID.make("ddg") })
      expect(output).toEqual(
        new WebSearch.Response({
          providerID: WebSearch.ID.make("ddg"),
          results: [
            { url: "https://effect.website", title: "Effect", content: "Effect documentation", time: {} },
            { url: "https://example.com/second", title: "Second result", content: "Second snippet", time: {} },
          ],
        }),
      )
      expect(requests[0]).toMatchObject({ url: WebSearchDdg.endpoint, body: "q=effect+typescript" })
      expect(requests[0]?.headers["user-agent"]).toMatch(/Mozilla\/5\.0/)
    }),
  )
})
