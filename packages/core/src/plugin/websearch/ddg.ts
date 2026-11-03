export * as WebSearchDdg from "./ddg.js"

import { define } from "@opencode/plugin/effect/plugin"
import { Duration, Effect, Scope } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { Parser } from "htmlparser2"

export const endpoint = "https://html.duckduckgo.com/html/"
const MAX_RESULTS = 10

// DuckDuckGo's HTML endpoint blocks non-browser clients, so we send a realistic
// browser identity. Tweak the User-Agent here if it starts getting blocked.
const headers: Record<string, string> = {
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Upgrade-Insecure-Requests": "1",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "same-origin",
  "Sec-Fetch-User": "?1",
  Referer: "https://html.duckduckgo.com/",
  Origin: "https://html.duckduckgo.com",
  Cookie: "kl=en-us",
}

interface Result {
  readonly title: string
  readonly url: string
  readonly content: string
}

export function parseResults(html: string): Result[] {
  const results: Result[] = []
  let resultDepth = 0
  let inTitle = false
  let inSnippet = false
  let title = ""
  let url = ""
  let snippet = ""

  const parser = new Parser({
    onopentag(name, attrs) {
      if (name === "div" && attrs.class && attrs.class.includes("result__body")) {
        resultDepth++
        title = ""
        url = ""
        snippet = ""
        return
      }
      if (name === "div" && resultDepth > 0) {
        resultDepth++
        return
      }
      if (resultDepth === 0) return
      if (name === "a" && attrs.class === "result__a") {
        inTitle = true
        url = attrs.href ?? ""
        return
      }
      if (name === "a" && attrs.class === "result__snippet") inSnippet = true
    },
    ontext(text) {
      if (resultDepth === 0) return
      if (inTitle) title += text
      else if (inSnippet) snippet += text
    },
    onclosetag(name) {
      if (name === "a" && inTitle) {
        inTitle = false
        return
      }
      if (name === "a" && inSnippet) {
        inSnippet = false
        return
      }
      if (name === "div" && resultDepth > 0) {
        resultDepth--
        if (resultDepth === 0 && title.trim() && url) {
          results.push({
            title: title.trim(),
            url,
            content: snippet.replace(/<[^>]*>/g, "").replace(/\t/g, " ").replace(/\s+/g, " ").trim(),
          })
        }
      }
    },
  })
  parser.write(html)
  parser.end()

  return results
}

export const Plugin = define<HttpClient.HttpClient | Scope.Scope>({
  id: "opencode.websearch.ddg",
  effect: Effect.fn("WebSearchDdg.Plugin")(function* (ctx) {
    const http = yield* HttpClient.HttpClient
    yield* ctx.websearch.transform((editor) => {
      editor.add({
        id: "ddg",
        name: "DuckDuckGo",
        execute: (input) =>
          Effect.gen(function* () {
            const request = HttpClientRequest.post(endpoint).pipe(
              HttpClientRequest.setHeaders(headers),
              HttpClientRequest.bodyUrlParams({ q: input.query }),
            )
            const html = yield* HttpClient.withScope(HttpClient.filterStatusOk(http))
              .execute(request)
              .pipe(
                Effect.flatMap((response) => response.text),
                Effect.scoped,
                Effect.timeoutOrElse({
                  duration: Duration.seconds(20),
                  orElse: () => Effect.succeed(""),
                }),
              )
            return parseResults(html)
              .slice(0, MAX_RESULTS)
              .map((result) => ({
                url: result.url,
                ...(result.title ? { title: result.title } : {}),
                ...(result.content ? { content: result.content } : {}),
                time: {},
              }))
          }),
      })
    })
  }),
})
