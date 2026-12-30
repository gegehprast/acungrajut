import path from "node:path"
import { createRoute } from "@bunkit/server"
import { z } from "zod"
import { redis } from "@/core/redis"
import { server } from "@/core/server"
import { pingDatabase } from "@/db/client"
import { UPLOADS_DIR } from "@/services/media.service"
import { buildRobots, buildSitemap, renderShell } from "@/services/seo.service"

createRoute("GET", "/api/health")
  .openapi({
    operationId: "healthCheck",
    summary: "OK when the database and Redis are reachable",
    tags: ["System"],
  })
  .response(z.object({ status: z.literal("ok") }))
  .handler(async ({ res }) => {
    await Promise.all([pingDatabase(), redis.ping()])
    return res.ok({ status: "ok" })
  })

createRoute("GET", "/api/openapi.json")
  .openapi({ operationId: "getOpenApiSpec", tags: ["System"] })
  .handler(async ({ res }) => {
    const spec = await server.http.getOpenApiSpec()
    if (spec.isErr()) throw spec.error
    return res.ok(spec.value)
  })

/** In production nginx serves these files directly from the shared volume */
createRoute("GET", "/uploads/:path*")
  .excludeFromDocs()
  .handler(({ params, res }) => {
    const file = path.join(UPLOADS_DIR, params.path)
    if (!file.startsWith(UPLOADS_DIR + path.sep)) {
      return res.notFound("Berkas tidak ditemukan")
    }
    return res
      .header("Cache-Control", "public, max-age=31536000, immutable")
      .file(file)
  })

createRoute("GET", "/sitemap.xml")
  .excludeFromDocs()
  .handler(async () => {
    return new Response(await buildSitemap(), {
      headers: { "Content-Type": "application/xml" },
    })
  })

createRoute("GET", "/robots.txt")
  .excludeFromDocs()
  .handler(({ res }) => res.text(buildRobots()))

/** index.html with the page's own title and preview, see seo.service.ts */
createRoute("GET", "/shell")
  .excludeFromDocs()
  .handler(({ res }) => renderShellResponse("", res))
createRoute("GET", "/shell/:path*")
  .excludeFromDocs()
  .handler(({ params, res }) => renderShellResponse(params.path, res))

async function renderShellResponse(
  pathname: string,
  res: { html(content: string, status?: number): Response },
): Promise<Response> {
  const { html, status } = await renderShell(pathname)
  return res.html(html, status)
}
