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

  const supabaseUrlEnv = Deno.env.get("SUPABASE_URL");
  const appUrlEnv = Deno.env.get("APP_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrlEnv || !appUrlEnv || !serviceKey) {
    return new Response("Service unavailable", { status: 503 });
  }

  const supabaseUrl = safeBaseUrl(supabaseUrlEnv);
  const appUrl = safeBaseUrl(appUrlEnv);
  if (!/^https?:\/\//i.test(appUrl) || !/^https?:\/\//i.test(supabaseUrl)) {
    return new Response("Invalid server URL configuration", { status: 500 });
  }

  const db = createClient(supabaseUrl, serviceKey);
  const { data, error } = await db
    .from("reports")
    .select("monthly_savings,expires_at")
    .eq("public_id", id)
    .maybeSingle();

  if (error || !data || isReportExpired(data.expires_at)) {
    return new Response("Not found", { status: 404 });
  }

  const amount = escapeHtml(`$${Number(data.monthly_savings).toLocaleString("en-US", { maximumFractionDigits: 0 })}`);
  const canonical = escapeHtml(`${supabaseUrl}/functions/v1/share?id=${encodeURIComponent(id)}`);
  const image = escapeHtml(`${supabaseUrl}/functions/v1/og-image?id=${encodeURIComponent(id)}`);
  const destination = escapeHtml(`${appUrl}/?report=${encodeURIComponent(id)}`);

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tokenwise report · ${amount}/mo potential savings</title><meta name="description" content="A shareable LLM workload cost estimate. Models, volumes and savings only; contact details are private."><link rel="canonical" href="${canonical}"><meta property="og:type" content="website"><meta property="og:title" content="Tokenwise · ${amount}/mo potential savings"><meta property="og:description" content="See the workload mix and estimated savings. Personal contact details are not public."><meta property="og:url" content="${canonical}"><meta property="og:image" content="${image}"><meta property="og:image:type" content="image/svg+xml"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Tokenwise · ${amount}/mo potential savings"><meta name="twitter:description" content="A transparent LLM cost estimate."><meta name="twitter:image" content="${image}"><meta http-equiv="refresh" content="1;url=${destination}"></head><body><p>Opening your <a href="${destination}">public Tokenwise report</a>…</p></body></html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
});
