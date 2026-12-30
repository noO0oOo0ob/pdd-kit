final class Editor {
    String text = "";
    private String previous;
    private String pending;

    void replace(String next) {
        previous = text;
        text = next;
        pending = null;
    }

    void undo() {
        if (previous != null) {
            pending = text;
            text = previous;
            previous = null;
        }
    }

    void redo() {
        if (pending != null) {
            previous = text;
            text = pending;
            pending = null;
        }
    }
}
