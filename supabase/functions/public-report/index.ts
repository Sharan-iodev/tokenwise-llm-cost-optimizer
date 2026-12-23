import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildCorsHeaders,
  isReportExpired,
  REPORT_ID_RE,
  safeBaseUrl,
} from "../_shared/catalogue.ts";

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req, "GET, OPTIONS", Deno.env.get("ALLOWED_ORIGIN") ?? "http://localhost:5173");
  const jsonHeaders = { ...cors, "X-Content-Type-Options": "nosniff" };

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405, headers: jsonHeaders });

  const id = new URL(req.url).searchParams.get("id");
  if (!id || !REPORT_ID_RE.test(id)) {
    return Response.json({ error: "Not found" }, { status: 404, headers: jsonHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return Response.json({ error: "Service unavailable" }, { status: 503, headers: jsonHeaders });
  }

  const db = createClient(safeBaseUrl(supabaseUrl), serviceKey);
  const { data, error } = await db
    .from("reports")
    .select("payload,monthly_savings,created_at,expires_at")
    .eq("public_id", id)
    .maybeSingle();

  if (error || !data || isReportExpired(data.expires_at)) {
    return Response.json({ error: "Not found" }, { status: 404, headers: jsonHeaders });
  }

  const payload = (data.payload ?? {}) as Record<string, unknown>;
  // Return an explicit allowlist of public fields so private data can never leak.
  return Response.json(
    {
      lines: Array.isArray(payload.lines) ? payload.lines : [],
      totalCurrent: Number(payload.totalCurrent) || 0,
      totalOptimized: Number(payload.totalOptimized) || 0,
      monthlySavings: Number(data.monthly_savings) || 0,
      catalogueVersion: typeof payload.catalogueVersion === "string" ? payload.catalogueVersion : null,
      deepSeekWindow:
        payload.deepSeekWindow === "off-peak" || payload.deepSeekWindow === "blended"
          ? payload.deepSeekWindow
          : "peak",
      createdAt: data.created_at,
    },
    { headers: { ...jsonHeaders, "Cache-Control": "public, max-age=60" } },
  );
});
