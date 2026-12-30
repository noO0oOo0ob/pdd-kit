Status: draft

# `containedLauncher` Specification

[Module](__plan__.md) · [Research](../../../../research/packages/natives/contained/contained-launcher.md) · [Proof strategy](../../../../research/packages/natives/contained/contained-launcher.md#proof-strategy) · [Source](../../../../packages/natives/src/contained.rs)

Publish an executable POSIX launcher under a bound directory handle.

# Invariants

## 1. Publish an executable POSIX launcher

A private staging directory holds the new script until rename. The new executable has mode 0700.

Publish a launcher and check its contents and mode. Try a second write through a symlinked parent and verify that the first script is unchanged.
