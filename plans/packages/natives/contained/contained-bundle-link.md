Status: draft

# `containedBundleLink` Specification

[Module](__plan__.md) · [Research](../../../../research/packages/natives/contained/contained-bundle-link.md) · [Proof strategy](../../../../research/packages/natives/contained/contained-bundle-link.md#proof-strategy) · [Source](../../../../packages/natives/src/contained.rs)

Manage a POSIX link to a specific skill bundle under a bound directory handle.

# Invariants

## 1. Manage a POSIX link to a specific skill bundle

An existing link with the requested target permits repeated installation. Removal checks the stored target before unlinking the entry.

Attempt removal with a different target. The operation must fail and leave the original link intact.
