export function activeBoardSession(getStorage, userId) {
  const key = `grip.activeBoard.${userId}`;
  function read(suffix = "") {
    try {
      return getStorage().getItem(key + suffix);
    } catch {
      return null;
    }
  }
  function readJson(suffix) {
    try {
      return JSON.parse(read(suffix));
    } catch {
      return null;
    }
  }
  function write(suffix, value) {
    try {
      if (value) getStorage().setItem(key + suffix, value);
      else getStorage().removeItem(key + suffix);
    } catch {
      // Server autosave still works when browser storage is unavailable or full.
    }
  }
  return {
    draft: () => readJson(".draft"),
    saveDraft: (draft) => write(".draft", draft ? JSON.stringify(draft) : null),
    feedback: (id) => readJson(".feedback." + id),
    updateFeedback(id, patch) {
      const suffix = ".feedback." + id;
      write(suffix, JSON.stringify({ ...readJson(suffix), ...patch }));
    },
    read,
    remember: (id) => write("", id),
  };
}
