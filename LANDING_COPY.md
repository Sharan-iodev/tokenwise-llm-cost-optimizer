# Landing copy

## Hero
**Headline:** Stop overpaying for every AI request.
**Subheadline:** Map your LLM workload, compare defensible alternatives, and estimate savings across model choice, caching, batch and routing.
**Primary CTA:** Calculate my LLM spend

## Social proof
**Mocked concept — not real customer evidence:** "Designed for engineering teams that want transparent inference-cost decisions." Replace with verified testimonials only after permission.

## FAQ
### Is my data stored?
Draft workload inputs stay in your browser (`localStorage`) until you choose to save a report. When saved, workload inputs and computed savings are stored in Supabase Postgres to power your shareable link; email, company, role, and custom workload labels are kept private and are never returned by public report endpoints.

### How accurate is this?
The estimate depends on your token counts, exact model pricing, provider features and assumptions. Validate with provider invoices and representative evaluations before changing production routing.

### Does the tool send my prompts to an AI?
Only if you use the optional **Describe your workload in plain English** box, which sends that text to a server-side Gemini model (`gemini-3.5-flash-lite`) solely to draft structured workload rows for your review. Manual entry and all cost math, recommendations, and comparisons run deterministically in TypeScript with zero LLM calls.

### Can I use multiple providers?
Yes. The model catalogue is designed to include OpenAI, Anthropic, Google, Mistral, DeepSeek and hosted open-weight options. Verify the current catalogue before use.

### Do I need an account?
No account is needed to use the calculator, save a report, or open a public share link. Transactional email delivery is not yet enabled (coming soon), so share the generated link directly after saving.
