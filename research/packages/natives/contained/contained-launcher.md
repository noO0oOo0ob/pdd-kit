# `containedLauncher`: evidence and limits

[Module](__research__.md) · [Plan](../../../../plans/packages/natives/contained/contained-launcher.md) · [Source](../../../../packages/natives/src/contained.rs)

## Evidence

A private staging directory holds the new script until rename. The new executable has mode 0700. Publication covers one file. The launcher and the skill guide are updated separately.

## Proof strategy

Publish a launcher and check its contents and mode. Try a second write through a symlinked parent and verify that the first script is unchanged.

The [quality tests](../../../../packages/core/test/quality.test.ts) exercise this boundary on POSIX. These checks provide examples without establishing a general proof.
