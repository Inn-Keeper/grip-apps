// Matches the review API's character limit. Existing scenarios may have longer briefs.
export const DIAGRAM_REVIEW_BRIEF_LIMIT = 2000;

export function reviewBriefTooLong(brief) {
  return Array.from(brief).length > DIAGRAM_REVIEW_BRIEF_LIMIT;
}

export function diagramSnapshot(brief, nodes, edges) {
  const components = nodes.map(({ id, type, label, partitionKey, replicas }) => ({
    id,
    type,
    label,
    partition_key: partitionKey,
    replicas,
  }));
  const ids = new Set(components.map(({ id }) => id));
  const connections = edges
    .filter(({ from, to }) => ids.has(from) && ids.has(to))
    .map(({ id, from, to, mode, protocol }) => ({ id, from, to, mode, protocol }));
  return {
    brief,
    nodes: components.sort((a, b) => a.id.localeCompare(b.id)),
    edges: connections.sort((a, b) => a.id.localeCompare(b.id)),
  };
}

export function reviewMatches(submission, current) {
  return submission.document === current.document && submission.signature === current.signature;
}
