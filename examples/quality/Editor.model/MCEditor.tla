---- MODULE MCEditor ----
EXTENDS Editor
Intent == INSTANCE EditorSpec WITH value <- text, operation <- event
Safe == Intent!NoStaleRedo
====
