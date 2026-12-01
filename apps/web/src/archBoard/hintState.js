// The one hint under the tools row: the most specific board state wins, null when there is nothing to say.
// selected is the selected element's type; only components and shapes have connection rings.
export function boardHint({ connecting, tool, groupSize, selected, empty, touch }) {
  if (connecting) return "board.stepConnectTarget";
  if (tool === "text") return touch ? "board.hint.textTouch" : "board.hint.text";
  if (tool) return touch ? "board.hint.drawTouch" : "board.hint.draw";
  if (groupSize > 1) return "board.hint.group";
  // Touch has no Delete or Escape key, so its hints point at the trash button and the tool toggle.
  if (selected === "text") return touch ? "board.hint.selectedTextTouch" : "board.hint.selectedText";
  if (selected === "arrow") return touch ? "board.hint.selectedArrowTouch" : "board.hint.selectedArrow";
  if (selected) return touch ? "board.hint.selectedTouch" : "board.hint.selected";
  if (empty) return touch ? "board.hint.emptyTouch" : "board.hint.empty";
  return touch ? null : "board.hint.idle";
}
