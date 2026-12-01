// The one hint under the tools row: the most specific board state wins, null when there is nothing to say.
export function boardHint({ connecting, tool, groupSize, selected, empty, touch }) {
  if (connecting) return "board.stepConnectTarget";
  if (tool === "text") return touch ? "board.hint.textTouch" : "board.hint.text";
  if (tool) return "board.hint.draw";
  if (groupSize > 1) return "board.hint.group";
  if (selected) return "board.hint.selected";
  if (empty) return touch ? "board.hint.emptyTouch" : "board.hint.empty";
  return touch ? null : "board.hint.idle";
}
