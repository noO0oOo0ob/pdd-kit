# Replacing text starts a new history

EDIT-1. Immediately after a replacement, redo must leave the displayed text unchanged.
The test observes the displayed text before and after redo. It never reads private history.

The editor starts empty with one undo slot. The model uses A and B as distinct edits,
a single user and atomic calls. The base clears pending redo when editing. The candidate
intentionally omits that reset. There is no persistence or concurrency in this example.

The fixed configuration covers the base. The nested configuration explores the candidate.
Run that configuration with fixed policy to enforce EDIT-1 after review. No accepted risks.
