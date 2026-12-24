import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildCorsHeaders,
  buildIntakePrompt,
  estimateIntakeBudgetUsd,
  getClientIp,
  INTAKE_MAX_DESCRIPTION_CHARS,
  INTAKE_MAX_OUTPUT_TOKENS,
  isValidIntakeRow,
  MAX_WORKLOADS,
  resolveIntakeModel,
  safeBaseUrl,
  sha256Hex,
} from "../_shared/catalogue.ts";

// Official Gemini 3.5 Flash-Lite paid-tier rates live in _shared/catalogue.ts (INTAKE_MODEL_PRICING)
// so GEMINI_MODEL cannot be changed independently of its verified input/output pricing.
// Pre-call reservation is an application-level ESTIMATE using character/byte-based token counts
// on the full assembled prompt; it is approximate and CANNOT guarantee an absolute provider billing cap.
const MAX_BODY_BYTES = 8_000;

function validateIntake(value: unknown): value is { workloads: Array<Record<string, unknown>> } {
  if (!value || typeof value !== "object" || !Array.isArray((value as { workloads?: unknown }).workloads)) {
    return false;
  }
  const rows = (value as { workloads: unknown[] }).workloads;
  if (rows.length < 1 || rows.length > MAX_WORKLOADS) return false;
  return rows.every((row) => isValidIntakeRow(row));
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(
    req,
    "POST, OPTIONS",
    Deno.env.get("ALLOWED_ORIGIN") ?? "http://localhost:5173",
  );
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "X-Content-Type-Options": "nosniff",
      },
    });

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return json({ error: "Request is too large. Keep the description under 5,000 characters." }, 413);
  }

  let body: { description?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (!description || description.length > INTAKE_MAX_DESCRIPTION_CHARS) {
    return json({ error: "Description must contain between 1 and 5,000 characters." }, 400);
  }

  const supabaseUrlEnv = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  const modelConfig = resolveIntakeModel(Deno.env.get("GEMINI_MODEL"));

  if (!supabaseUrlEnv || !serviceKey || !geminiKey) {
    return json({ error: "AI workload intake is not configured on the server. Use the manual form instead." }, 503);
  }
  if (!modelConfig) {
    return json(
      { error: "Configured AI model is not in the verified server-side pricing allowlist. Use the manual form instead." },
      503,
    );
  }

  // Assemble the EXACT full prompt (instructions, rules, schema, allowlisted model IDs, and user
  // description) BEFORE estimating budget so template overhead is never underestimated.
  const prompt = buildIntakePrompt(description);
  // Character/byte-based token estimation is approximate and cannot guarantee an absolute provider
  // billing cap; keep the 768-token output allowance and 1.25x safety multiplier plus provider alerts.
  const { estimatedUsd } = estimateIntakeBudgetUsd(prompt, modelConfig);

  // Reserve per-IP (8 req/day) and global estimated ($4.50/day) budget BEFORE every Gemini API call.
  // Reservations are intentionally NOT refunded on provider failure, timeout, or invalid output.
  const ip = getClientIp(req);
  const salt = Deno.env.get("RATE_LIMIT_SALT") ?? serviceKey;
  const ipHash = await sha256Hex(`${salt}:${ip}`);

  const db = createClient(safeBaseUrl(supabaseUrlEnv), serviceKey);
  const { data: budget, error: budgetError } = await db.rpc("reserve_intake_budget", {
    p_ip_hash: ipHash,
    p_estimated_usd: estimatedUsd,
  });
  if (budgetError || !budget?.allowed) {
    return json(
      { error: "Daily AI intake limit reached (8 requests/IP or $4.50 estimated daily cap). Use the manual form and try again tomorrow." },
      429,
    );
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelConfig.modelId)}:generateContent`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
          maxOutputTokens: INTAKE_MAX_OUTPUT_TOKENS,
        },
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
      let errorCode: number | string | null = null;
      let errorStatus: string | null = null;
      let errorMessage: string | null = null;

      try {
        const errorText = await response.text();
        if (errorText) {
          const parsedError = JSON.parse(errorText) as {
            error?: { code?: unknown; status?: unknown; message?: unknown };
          };
          const errObj = parsedError?.error;
          if (typeof errObj?.code === "number" || typeof errObj?.code === "string") {
            errorCode = typeof errObj.code === "string" ? errObj.code.slice(0, 64) : errObj.code;
          }
          if (typeof errObj?.status === "string") {
            errorStatus = errObj.status.slice(0, 64);
          }
          if (typeof errObj?.message === "string") {
            errorMessage = errObj.message
              .replaceAll(geminiKey, "[REDACTED]")
              .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
              .slice(0, 300);
          }
        }
      } catch {
        // Ignore unparseable or unreadable error bodies; still log HTTP status below.
      }

      console.error("Gemini API error", {
        httpStatus: response.status,
        model: modelConfig.modelId,
        errorCode,
        errorStatus,
        errorMessage,
      });

      return json(
        { error: `AI provider returned an error (HTTP ${response.status}). Your manual form remains fully usable.` },
        502,
      );
    }

    const result = await response.json();
    const text =
      result?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text ?? "")
        .join("") ?? "";

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return json(
        { error: "AI returned malformed JSON that could not be parsed. Please use the manual form." },
        422,
      );
    }

    if (!validateIntake(parsed)) {
      return json(
        { error: "AI output failed schema validation (invalid model, enum, or bounds). Please use the manual form." },
        422,
      );
    }

    return json({ workloads: parsed.workloads, model: modelConfig.modelId });
  } catch {
    return json(
      { error: "AI intake timed out or failed to reach the provider. Your manual form remains fully usable." },
      502,
    );
  }
});
