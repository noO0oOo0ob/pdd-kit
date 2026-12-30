---- MODULE EditorSpec ----
VARIABLES value, operation
PreserveEdit == (operation \in {"A", "B"} /\ operation' = "redo") => value' = value
NoStaleRedo == [][PreserveEdit]_<<value, operation>>
====
