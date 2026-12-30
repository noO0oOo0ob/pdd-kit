---
name: verification-explore
description: Extract implementation behavior independently, review assumptions and use TLC to find counterexamples to reviewed requirements or exploratory hypotheses.
license: MIT
---

# Model the implementation

Use the tla skill. Before reading the oracle or proposed fix, trace the actual entry points, storage operations, callbacks and runtime wiring. Map actions to source symbols. Identify synthesized environment behavior explicitly. Split at observable interference points. Preserve missing checks, retries, partial effects and aborts. Check whether runtime proxies actually apply.

Keep a small model beside its owner. Include actor and event identity in transitions when needed for replay. Test that representative actions and failure branches are reachable. Do not use the same expression for an update and its only correctness check.

# Join the model and intent

After freezing the implementation model, map the separate specification to it in an MC module. Review missing behaviors independently. Try one new dimension at a time, such as a delayed reply after a commit, an unexpected restart, or reordering. Start with small finite bounds. Record the actual constants, constraints, fairness and unmodeled effects.

- Run `pdd-kit tool quality check <module.tla> --config <file.cfg> --policy fixed --out <fresh-directory>` for each reviewed property. Keep one property per configuration.
- Put discovery configurations under probes/ and run explicitly with policy probe. Reuse accepted only with a reviewed --decision ID in scope. Never downgrade a failing fixed check.
- Record a budget with --timeout in milliseconds. Inspect check.json even on nonzero exit. A partial search, parser failure or missing witness cannot establish safety.
- Read the actual violation, including unexpected deadlocks. Preserve all states and any loop. Hand the case folder to the reproducer. Never substitute guessed steps.
- Where existing tests capture observations, use the tla skill's crosscheck workflow to validate that the model admits them. Report missing events and order uncertainty.
