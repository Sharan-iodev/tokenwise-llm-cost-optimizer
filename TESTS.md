# Automated tests

Run `npm test` (Vitest). The suite contains **38 tests** across two files.

## `src/engine.test.ts` — cost engine & catalogue governance (21 tests)
1. Calculates token cost per million tokens.
2. Returns a cheaper production recommendation within the selected quality ceiling.
3. Never produces negative costs.
4. Zero-volume workload costs zero and `savingsPercent` is zero (not `NaN`).
5. Empty portfolio returns zeros cleanly and records `catalogueVersion`.
6. Higher volume scales linearly.
7. Does not double-count levers: optimized equals sequential remainder.
8. Portfolio totals equal line sums and include annual savings & percentage.
9. Retains cheaper eligible current model when quality ceiling is higher.
10. Disables Tier 3 routing when quality is `"frontier"`.
11. Clamps negative, `NaN`, and extremely large inputs safely.
12. Rejects unknown model IDs.
13. Never recommends deprecated, restricted, preview, or legacy models.
14. Never stacks Groq batch savings and prompt-cache savings.
15. Credits `$0` for unconfirmed Mistral batch and cache modifiers.
16. Enforces cache minimum token threshold (`4096` on Gemini).
17. Models cache-write fees separately and never assumes caching is automatically profitable.
18. Applies scheduled price changes by effective date (`gemini-3.8-flash` on `2027-01-01`, `gemini-4-carbon` on `2027-01-12`).
19. Handles DeepSeek Peak (default), Off-peak, and Blended windows transparently.
20. Preserves legacy historical model IDs read-only without silent remapping.
21. Keeps frontend and backend catalogues, legacy archive, and engine math in exact sync.

## `src/validation.test.ts` — manual & LLM intake validation, sanitization & budget safety (17 tests)
22. Accepts a valid production workload schema.
23. Rejects invalid task types.
24. Rejects out-of-range cache percentages.
25. Rejects unknown, deprecated, restricted, preview, and legacy model IDs in new-workload validation.
26. Accepts valid structured LLM response with `inferredFields` and strips draft-only metadata upon acceptance.
27. Rejects empty, malformed, or `>20`-row LLM responses.
28. Rejects LLM output with disallowed models, invalid enums, or out-of-bounds numbers.
29. Rejects oversized or invalid `inferredFields` arrays.
30. Matches server-side `isValidIntakeRow` validation rules.
31. Clamps numeric inputs to safe bounds.
32. Preserves legacy saved report model IDs without silent remapping.
33. Clamps corrupted numeric and enum fields safely.
34. Returns `null` when no valid workload rows remain.
35. Estimates intake input tokens from the actual fully assembled prompt string (including instructions, schema, allowlisted model IDs, and description).
36. Computes conservative pre-call budget reservation for maximum-length `5,000`-char input (`768` output allowance, `1.25×` multiplier, strictly above unmultiplied and old hardcoded `950`-char estimates).
37. Uses UTF-8 byte length conservatively when multi-byte characters exceed UTF-16 code units.
38. Pairs permitted intake models (`gemini-3.5-flash-lite`) with verified pricing and rejects unlisted `GEMINI_MODEL` overrides (including prototype keys).

## Manual checks still required after deployment
- Reload the page and verify local workload state persists in `localStorage`.
- Confirm Supabase `save-report`, `public-report`, `share`, and `og-image` endpoints work end-to-end.
- Confirm Resend email delivery (and honest fallback when `RESEND_API_KEY` is omitted).
- Confirm per-IP report-save limit (`reserve_report_save`, 15 saves/day) blocks abuse cleanly.
- Verify public report privacy (no email, company, role, or custom workload labels exposed).
