---
name: verification-review
description: Review model evidence and implementation observations, separate pre-existing risks from new regressions, and promote confirmed tests.
license: MIT
---

# Review evidence

Read intent.md, decisions, check.json and comparison.json. Confirm the case hash, source revisions, effective configuration, bounds, unchanged oracle and coverage of the causal behavior. Check for stale models after changes to source, dependencies or runtime injection.

- A complete TLC pass applies to the configured model. Run fixed implementation tests too.
- A counterexample is a candidate. A failed launch, incomplete exploration or unknown observation needs investigation.
- A baseline that holds and a candidate that violates suggests a regression. Confirm the requirement and reachability. Only use --gate with a reviewed fixed case and its requirement ID in trusted CI.
- Two violations suggest an existing issue. Check whether severity or exposure increased. Two passes mean this witness was not reproduced. Investigate the model, schedule and test environment before dismissing it.
- A baseline violation followed by a candidate pass suggests a fix. Keep the regression test.
- Probes require a product decision. Preserve accepted risks within their recorded scope and reopen them on expiry or changed assumptions.

Return a concise record with the rule ID, evidence, classification, confidence limits and recommended action. Keep raw observations private. Promote reviewed scenarios and regression tests in a separate change. Do not silently alter policy, rewrite an oracle, accept risk or patch production code.
