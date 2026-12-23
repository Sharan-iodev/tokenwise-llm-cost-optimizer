import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  escapeHtml,
  isReportExpired,
  REPORT_ID_RE,
  safeBaseUrl,
} from "../_shared/catalogue.ts";

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const id = new URL(req.url).searchParams.get("id");
  if (!id || !REPORT_ID_RE.test(id)) return new Response("Not found", { status: 404 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return new Response("Service unavailable", { status: 503 });
  }

  const db = createClient(safeBaseUrl(supabaseUrl), serviceKey);
  const { data, error } = await db
    .from("reports")
    .select("monthly_savings,expires_at")
    .eq("public_id", id)
    .maybeSingle();

  if (error || !data || isReportExpired(data.expires_at)) {
    return new Response("Not found", { status: 404 });
  }

  const amount = escapeHtml(`$${Number(data.monthly_savings).toLocaleString("en-US", { maximumFractionDigits: 0 })}`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="g"><stop stop-color="#111827"/><stop offset="1" stop-color="#173b43"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/><text x="88" y="130" fill="#9fe8d1" font-family="Arial" font-size="30" font-weight="700">TOKENWISE · LLM COST INTELLIGENCE</text><text x="88" y="265" fill="#ffffff" font-family="Arial" font-size="58" font-weight="700">Potential monthly savings</text><text x="88" y="430" fill="#75e0bb" font-family="Arial" font-size="116" font-weight="700">${amount}</text><text x="88" y="535" fill="#cbd5e1" font-family="Arial" font-size="28">A transparent estimate · Verify before switching models</text></svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
