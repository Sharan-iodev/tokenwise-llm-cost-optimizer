import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildCorsHeaders,
  calculatePortfolioServer,
  EMAIL_RE,
  escapeHtml,
  getClientIp,
  isValidWorkloadRow,
  MAX_WORKLOADS,
  safeBaseUrl,
  type ServerWorkload,
  sha256Hex,
  SPEND_BANDS,
} from "../_shared/catalogue.ts";

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req, "POST, OPTIONS", Deno.env.get("ALLOWED_ORIGIN") ?? "http://localhost:5173");
  const reply = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...cors, "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" },
    });

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 30_000) {
    return reply({ error: "Report payload too large." }, 413);
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Invalid JSON." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return reply({ error: "Enter a valid email address." }, 400);
  }

  const company = typeof body.company === "string" ? body.company.trim().slice(0, 120) || null : null;
  const role = typeof body.role === "string" ? body.role.trim().slice(0, 120) || null : null;
  const rawSpendBand = typeof body.spendBand === "string" ? body.spendBand.trim() : "";
  const spendBand = SPEND_BANDS.has(rawSpendBand) ? rawSpendBand : null;

  const payload = body.payload as Record<string, unknown> | undefined;
  const rawLines = Array.isArray(payload?.lines) ? payload.lines : [];
  if (!payload || rawLines.length < 1 || rawLines.length > MAX_WORKLOADS) {
    return reply({ error: "Include between 1 and 20 workloads." }, 400);
  }

  // Strictly validate every workload row and strip custom labels for public privacy.
  const safeLines: ServerWorkload[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const item = rawLines[i];
    if (!item || typeof item !== "object") {
      return reply({ error: "Invalid workload row." }, 400);
    }
    const candidate = {
      ...(item as Record<string, unknown>),
      label: `Workload ${i + 1}`,
    };
    if (!isValidWorkloadRow(candidate)) {
      return reply({ error: `Workload ${i + 1} has invalid model, task, quality, or numeric values.` }, 400);
    }
    safeLines.push({
      label: `Workload ${i + 1}`,
      modelId: String(candidate.modelId),
      requests: Number(candidate.requests),
      inputTokens: Number(candidate.inputTokens),
      outputTokens: Number(candidate.outputTokens),
      task: candidate.task as ServerWorkload["task"],
      quality: candidate.quality as ServerWorkload["quality"],
      repeatedPrefix: Number(candidate.repeatedPrefix),
      batchShare: Number(candidate.batchShare),
    });
  }

  // Recompute costs server-side so clients cannot forge savings figures.
  const rawWindow = payload.deepSeekWindow;
  const deepSeekWindow =
    rawWindow === "off-peak" || rawWindow === "blended" ? rawWindow : "peak";
  const computed = calculatePortfolioServer(safeLines, { deepSeekWindow });

  const supabaseUrlEnv = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const appUrlEnv = Deno.env.get("APP_URL");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrlEnv || !serviceKey || !appUrlEnv) {
    return reply({ error: "Report storage is not configured on the server." }, 503);
  }

  const supabaseUrl = safeBaseUrl(supabaseUrlEnv);
  const ip = getClientIp(req);
  const salt = Deno.env.get("RATE_LIMIT_SALT") ?? serviceKey;
  const ipHash = await sha256Hex(`${salt}:${ip}`);
  const db = createClient(supabaseUrl, serviceKey);

  const logDbError = (stage: string, err: { code?: unknown; message?: unknown; hint?: unknown; details?: unknown } | null) => {
    console.error("save-report error", {
      stage,
      code: typeof err?.code === "string" ? err.code : null,
      message: typeof err?.message === "string" ? err.message.slice(0, 300) : null,
      hint: typeof err?.hint === "string" ? err.hint.slice(0, 200) : null,
      details: typeof err?.details === "string" ? err.details.slice(0, 200) : null,
    });
  };

  try {
    // Per-IP daily report-save rate limit.
    const { data: limitResult, error: limitError } = await db.rpc("reserve_report_save", {
      p_ip_hash: ipHash,
      p_daily_limit: 15,
    });
    if (limitError) {
      logDbError("reserve_report_save", limitError);
      return reply({ error: "Could not verify save rate limit. Please try again." }, 500);
    }
    if (!limitResult?.allowed) {
      return reply({ error: "Daily report save limit reached. Please try again tomorrow." }, 429);
    }

    const payloadHash = await sha256Hex(JSON.stringify(safeLines));

    // Deduplicate repeated submissions for the same (email, workload set).
    const { data: existingLead, error: existingLeadError } = await db
      .from("leads")
      .select("id, report_id, submission_count, reports(public_id)")
      .eq("email", email)
      .eq("payload_hash", payloadHash)
      .maybeSingle();

    if (existingLeadError) {
      logDbError("lookup_existing_lead", existingLeadError);
    }

    let reportId: string;
    let publicId: string;
    let duplicate = false;

    const existingReportRel = existingLead?.reports as { public_id?: string } | { public_id?: string }[] | null | undefined;
    const existingPublicId = Array.isArray(existingReportRel)
      ? existingReportRel[0]?.public_id
      : existingReportRel?.public_id;

    if (existingLead?.report_id && existingPublicId) {
      duplicate = true;
      reportId = existingLead.report_id;
      publicId = existingPublicId;
      const { error: updateLeadError } = await db
        .from("leads")
        .update({
          company: company ?? undefined,
          role: role ?? undefined,
          spend_band: spendBand ?? undefined,
          updated_at: new Date().toISOString(),
          submission_count: Number(existingLead.submission_count ?? 1) + 1,
        })
        .eq("id", existingLead.id);
      if (updateLeadError) {
        logDbError("update_duplicate_lead", updateLeadError);
      }
    } else {
      const { data: report, error: reportError } = await db
        .from("reports")
        .insert({
          payload: {
            lines: safeLines,
            monthlySavings: computed.monthlySavings,
            totalCurrent: computed.totalCurrent,
            totalOptimized: computed.totalOptimized,
            catalogueVersion: computed.catalogueVersion,
            deepSeekWindow,
          },
          monthly_savings: computed.monthlySavings,
          payload_hash: payloadHash,
        })
        .select("id,public_id")
        .single();

      if (reportError || !report) {
        logDbError("insert_report", reportError);
        return reply({ error: "Could not save report. Please try again." }, 500);
      }
      reportId = report.id;
      publicId = report.public_id;

      const { error: leadError } = await db.from("leads").insert({
        report_id: reportId,
        email,
        company,
        role,
        spend_band: spendBand,
        payload_hash: payloadHash,
      });

      if (leadError) {
        logDbError("insert_lead", leadError);
        // Clean up orphan report so DB remains consistent.
        await db.from("reports").delete().eq("id", reportId);
        return reply({ error: "Could not store lead details. Please try again." }, 500);
      }
    }

    const shareUrl = `${supabaseUrl}/functions/v1/share?id=${encodeURIComponent(publicId)}`;

    // Email delivery is handled honestly: never pretend it succeeded if missing or failed.
    if (!resendKey) {
      return reply({
        shareUrl,
        publicId,
        duplicate,
        emailSent: false,
        emailError: "RESEND_API_KEY is not configured on the server.",
      });
    }

    try {
      const emailFrom = Deno.env.get("EMAIL_FROM") ?? "Tokenwise <onboarding@resend.dev>";
      const mail = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [email],
          subject: "Your Tokenwise LLM cost report",
          html: `<p>Your LLM cost report is ready.</p><p><strong>Estimated monthly savings: $${computed.monthlySavings.toFixed(2)}</strong> (from $${computed.totalCurrent.toFixed(2)} to $${computed.totalOptimized.toFixed(2)}/mo)</p><p><a href="${escapeHtml(shareUrl)}">Open your shareable report</a></p><p>Contact details and custom workload labels are kept private. Estimates are indicative — verify provider pricing and model quality before changing production traffic.</p>`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!mail.ok) {
        console.error("save-report email error", { httpStatus: mail.status });
        return reply({
          shareUrl,
          publicId,
          duplicate,
          emailSent: false,
          emailError: "Email provider rejected the delivery request.",
        });
      }
    } catch (mailErr) {
      console.error("save-report email exception", {
        name: mailErr instanceof Error ? mailErr.name : "UnknownError",
      });
      return reply({
        shareUrl,
        publicId,
        duplicate,
        emailSent: false,
        emailError: "Email provider timed out or was unreachable.",
      });
    }

    return reply({ shareUrl, publicId, duplicate, emailSent: true });
  } catch (err) {
    console.error("save-report error", {
      stage: "unhandled",
      name: err instanceof Error ? err.name : "UnknownError",
      message: err instanceof Error ? err.message.slice(0, 300) : null,
    });
    return reply({ error: "Could not save report. Please try again." }, 500);
  }
});
