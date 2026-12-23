# Product metrics

**North Star:** Monthly qualified workload reports created by teams with a stated production LLM workload. This reflects meaningful value and potential Meterline fit better than daily active users for a tool used periodically.

**Input metrics:**
1. Qualified landing-page visits from engineering audiences.
2. Workload completion rate: visitors who provide enough information to see a result.
3. Share/save intent rate: completed reports that are shared or submitted for email follow-up.

Instrument first-use source, provider/model selection, workload line count, form abandonment, calculation completion, savings bands, report share, lead consent, booked calls and eventual opportunity outcome. Do not log raw prompts, emails or company identifiers in analytics by default. Use aggregate events and a documented retention policy.

A useful first funnel is visit → completed report → share/save → qualified call → opportunity. Segment by estimated monthly spend and workload type, but do not treat estimated savings as a guaranteed customer benefit.

Change direction if fewer than 10% of qualified visitors complete a report after two iterations, or if interviews show that token counts are too difficult to estimate. In that case prioritize CSV usage import and better usage-data onboarding over adding more charts. These are initial decision thresholds and should be revised with observed sample sizes.
