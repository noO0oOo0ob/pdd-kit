# `containedNewFolder`: evidence and limits

[Module](__research__.md) · [Plan](../../../../plans/packages/natives/contained/contained-new-folder.md) · [Source](../../../../packages/natives/src/contained.rs)

## Evidence

The parent must exist. Creation fails if any entry already has the requested name. Unix requests mode 0700. Windows uses exclusive directory creation and inherits access controls from its parent.

## Proof strategy

Create the same folder twice. Require the second operation to fail and preserve the first folder.

The [quality tests](../../../../packages/core/test/quality.test.ts) exercise this boundary on POSIX. These checks provide examples without establishing a general proof.
