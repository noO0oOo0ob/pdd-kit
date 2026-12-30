Status: draft

# `containedNewFolder` Specification

[Module](__plan__.md) · [Research](../../../../research/packages/natives/contained/contained-new-folder.md) · [Proof strategy](../../../../research/packages/natives/contained/contained-new-folder.md#proof-strategy) · [Source](../../../../packages/natives/src/contained.rs)

Reserve a new scenario or evidence directory under a bound directory handle.

# Invariants

## 1. Reserve a new scenario or evidence directory

The parent must exist. Creation fails if any entry already has the requested name.

Create the same folder twice. Require the second operation to fail and preserve the first folder.
