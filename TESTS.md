# Automated tests

Run `npm test` (Vitest). The suite contains **29 tests** across two files.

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

## `src/validation.test.ts` — manual workload validation & sanitization (8 tests)
22. Accepts a valid production workload schema.
23. Rejects invalid task types.
24. Rejects out-of-range cache percentages.
25. Rejects unknown, deprecated, restricted, preview, and legacy model IDs in new-workload validation.
26. Clamps numeric inputs to safe bounds.
27. Preserves legacy saved report model IDs without silent remapping.
28. Clamps corrupted numeric and enum fields safely.
29. Returns `null` when no valid workload rows remain.

## Manual checks still required after deployment
- Reload the page and verify local workload state persists in `localStorage`.
- Confirm Supabase `save-report`, `public-report`, `share`, and `og-image` endpoints work end-to-end.
- Confirm Resend email delivery (and honest fallback when `RESEND_API_KEY` is omitted).
- Confirm per-IP report-save limit (`reserve_report_save`, 15 saves/day) blocks abuse cleanly.
- Verify public report privacy (no email, company, role, or custom workload labels exposed).
