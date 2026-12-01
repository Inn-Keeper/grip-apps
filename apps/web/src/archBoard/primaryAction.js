// Which main action the board offers: add a first component to an
// empty scored board, else follow the workflow step. A free board has no scored path.
export const primaryActionKind = ({ hasWeakest, explaining, empty = false, free = false, hasUndescribed = false }) =>
  empty && !free ? "add" : hasWeakest ? "answer" : explaining ? "explain" : hasUndescribed ? "describe" : "evaluate";
