# Go-to-market plan

**Target user:** Staff or senior software engineer at a seed-to-Series-B SaaS company that has shipped at least one LLM-powered feature and owns API spend, but does not have a dedicated inference-cost engineer.

**Trigger moment:** The engineering lead sees a monthly invoice jump, receives a budget warning, or is asked by finance to explain rising inference spend. They search for "reduce OpenAI API costs", "LLM cost calculator", or "cheaper alternative to GPT".

**Where they spend time:** Hacker News, r/LocalLLaMA, r/MachineLearning, r/LLMDevs, Latent Space newsletter/community, provider Discords, and engineering posts on X. Outreach must be useful and transparent, not spam.

**First 100 users in 30 days, no paid budget:** Publish a transparent launch post with a sample workload and reproducible math. Share in communities only where self-promotion is allowed and answer cost-optimization questions with useful analysis. Ask 15 engineering peers for usability feedback; post anonymized lessons only with permission. Write two practical tutorials: prompt caching break-even and batch-vs-online workload economics. Offer a lightweight report review to the first ten teams. Ask users to share a public, privacy-scrubbed result URL. Track visits, completed calculations, report shares and qualified high-savings leads.

**Meterline-only distribution channel:** A report CTA can offer a capacity-pricing consultation and route teams with large recurring workloads to Meterline's committed-use API capacity. This is distinct from a generic model comparison because the lead is already tied to a quantified workload.

**Week-one signals:** 100 qualified visits, 30 completed reports, 10 share actions, 5 permissioned feedback conversations, and 2 qualified capacity inquiries. Treat these as hypotheses, not guarantees. If visitors do not complete a report, simplify token estimation and improve the first-use experience.

## Execution sequence and learning loop

Week one should be treated as a narrow validation sprint. Day 1: publish the tool privately to five engineers and watch where they hesitate without coaching them. Day 2: fix the largest form-completion issue, usually token estimation or model selection. Day 3: publish the prompt-caching tutorial with a small reproducible calculator example. Day 4: share a sanitized sample report in one relevant developer community, following that community's self-promotion rules. Day 5: ask users whether the recommendations are actionable in their current stack, not merely interesting. Day 6–7: follow up only with people who explicitly asked for help and summarize the lessons publicly.

The initial audience should be narrow: teams already spending at least $1,000/month on model APIs, with an engineer who can change model routing and a founder or finance partner who feels the bill. Smaller teams can still use the calculator, but they are unlikely to need committed capacity immediately. The product should say when savings are immaterial rather than forcing every visitor into a sales funnel.

Measure the funnel by cohort and acquisition source. A completed report means the user supplied at least one workload line and reached the results section; a qualified lead means a person voluntarily provided a valid email and indicated a spend band consistent with Meterline's sales motion. Do not treat anonymous report views, copied links, or low-spend signups as qualified pipeline. If the first 100 visits produce fewer than 15 completed reports, interview visitors about the form before buying traffic or adding features.
