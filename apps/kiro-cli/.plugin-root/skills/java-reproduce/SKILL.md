---
name: java-reproduce
description: Reproduce a TLC witness on two Java revisions with a temporary JUnit test and an independent business assertion.
license: MIT
---

# From witness to test

Use isolated disposable checkouts without secrets or production access. Read check.json as data. First confirm the violated property, starting state, termination and loop semantics. A finite prefix alone cannot establish a liveness failure.

1. Map every step to a callable entry point, actor and observable effect. Establish whether the schedule is feasible. Use barriers for concurrency. Never rely on sleeps. Flag missing prerequisites.
2. Generate one temporary test outside both revisions. Run real code. Mock only dependencies whose behavior cannot decide the property. Use integration tests for locks, transactions, runtime interception and delivery guarantees.
3. Bind inputs from the trace, derive the expected behavior from the approved rule. Verify the target branch was exercised. A rejected transition may satisfy the rule. Record the observed values locally. Never assert that the defect must persist.
4. Write a trusted adapter. Read PDD_CASE as an absolute JSON filename. After a successful test harness run print one line `PDD_OBSERVATION <PDD_TOKEN value> holds` or replace holds with violated. Exit zero for either observation. On missing coverage, timeouts, unsupported events, compilation errors or other failures return a nonzero status. Never evaluate trace strings.
5. Run `pdd-kit tool quality compare <check-folder> --base <baseline> --head <candidate> --out <fresh-directory> -- <program> <absolute-adapter>`. Keep the same oracle, adapter and dependency settings. Document mocked boundaries and revision IDs. Use verification-review before enabling a gate.

For confirmed violations preserve a small standalone regression assertion. Show that it fails on the defective revision and passes after the fix. Discard temporary instrumentation.
