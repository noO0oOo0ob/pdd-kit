# `containedBundleLink`: evidence and limits

[Module](__research__.md) · [Plan](../../../../plans/packages/natives/contained/contained-bundle-link.md) · [Source](../../../../packages/natives/src/contained.rs)

## Evidence

An existing link with the requested target permits repeated installation. Removal checks the stored target before unlinking the entry. The parent handle prevents redirection through a different parent. The target check and unlink are separate operations. A concurrent writer with access to the parent can substitute another entry between them.

## Proof strategy

Attempt removal with a different target. The operation must fail and leave the original link intact.

The [quality tests](../../../../packages/core/test/quality.test.ts) exercise this boundary on POSIX. These checks provide examples without establishing a general proof.
