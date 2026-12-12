import { API } from "@/lib/api-catalog";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/** OpenAPI 3.1 for the public GET API, generated from the same catalog as llms.txt. */
export function GET() {
  const paths = Object.fromEntries(
    API.map((a) => [
      a.path,
      {
        get: {
          operationId: a.operationId,
          summary: a.summary,
          description: a.description,
          parameters: a.params.map((p) => ({
            name: p.name,
            in: "query",
            required: Boolean(p.required),
            description: p.description,
            schema: p.enum ? { type: "string", enum: p.enum } : { type: "string" },
            ...(p.example ? { example: p.example } : {}),
          })),
          responses: {
            "200": { description: "JSON result with receipts where applicable.", content: { "application/json": { schema: { type: "object" } } } },
            "4XX": { description: "Invalid request or not found.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
            "5XX": { description: "Upstream (CoinGecko) unavailable, rate limited or not on the plan.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          },
        },
      },
    ])
  );
  const doc = {
    openapi: "3.1.0",
    info: { title: `${SITE.product} API`, version: "2.0.0", description: SITE.description, license: { name: "MIT" } },
    servers: [{ url: SITE.url }],
    externalDocs: { url: `${SITE.url}/llms-full.txt` },
    paths,
    components: {
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: { type: "object", properties: { kind: { type: "string" }, title: { type: "string" }, detail: { type: "string" } }, required: ["kind"] },
          },
        },
      },
    },
  };
  return Response.json(doc, { headers: { "access-control-allow-origin": "*" } });
}
