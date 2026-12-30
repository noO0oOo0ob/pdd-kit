---- MODULE Editor ----
CONSTANT ClearOnEdit
VARIABLES text, previous, pending, event
vars == <<text, previous, pending, event>>
Init == /\ text = "" /\ previous = "-" /\ pending = "-" /\ event = "init"
Edit(v) == /\ previous' = text /\ text' = v
           /\ pending' = IF ClearOnEdit THEN "-" ELSE pending
           /\ event' = v
Undo == /\ previous # "-"
        /\ pending' = text /\ text' = previous /\ previous' = "-"
        /\ event' = "undo"
Redo == /\ pending # "-"
        /\ previous' = text /\ text' = pending /\ pending' = "-"
        /\ event' = "redo"
Next == Edit("A") \/ Edit("B") \/ Undo \/ Redo
Spec == Init /\ [][Next]_vars
====
