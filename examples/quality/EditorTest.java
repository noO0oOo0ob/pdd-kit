import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class EditorTest {
    // This assertion comes from the editing rule, independently of the model's text.
    @Test public void editStartsNewHistory() {
        Editor editor = new Editor();
        boolean justEdited = false;
        boolean exercised = false;
        boolean violated = false;
        for (String op : System.getenv("EDIT_SEQUENCE").split(",")) {
            switch (op) {
                case "A": case "B":
                    editor.replace(op);
                    justEdited = true;
                    break;
                case "undo":
                    editor.undo();
                    justEdited = false;
                    break;
                case "redo":
                    String before = editor.text;
                    editor.redo();
                    if (justEdited) {
                        exercised = true;
                        violated |= !before.equals(editor.text);
                    }
                    justEdited = false;
                    break;
                default: throw new IllegalArgumentException("Unknown operation");
            }
        }
        if (!exercised) throw new IllegalStateException("Rule never exercised");
        if (System.getenv("PDD_TOKEN") == null) {
            assertEquals(false, violated);
        } else {
            System.out.println("\nPDD_OBSERVATION " + System.getenv("PDD_TOKEN")
                + (violated ? " violated" : " holds"));
        }
    }
}
