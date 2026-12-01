# Arch Board AI Diagram Review Plan

**Goal** — Give learners actionable architecture feedback during Evaluate in both the standard editor and fullscreen.

## Product behavior

- Evaluate runs the existing topology checks immediately. An explicit **Review diagram with AI** action requests qualitative feedback on the current design. The Talk Track can be empty, and its grading is a separate action.
- The review returns up to three prioritized findings. Each explains the impact, identifies a component, directed connection, or missing path, and suggests a concrete next step. A completed review can return zero findings.
- Fullscreen uses the same checks, review action, result state, and canvas inspection as the standard editor. Evaluate and review keep the board fullscreen, and switching modes retains the result and any in-flight request.
- In fullscreen, Talk Track has expanded and minimized states. Replace its close control with Minimize. Keep an accessible Restore Talk Track control visible, preserve draft and grading state, and return focus to Restore on minimize. On restore, focus the panel heading or the previously focused field. Opening evaluation can minimize Talk Track when space is shared.
- Show a pending state and suppress duplicate submissions. On timeout, quota exhaustion, or provider failure, keep topology results available and show the applicable retry state. Mark feedback out of date when semantic graph inputs or the brief change. Moving nodes and changing zoom or presentation do not invalidate it.

## Approach

Evaluate is the first point where diagram feedback can help a learner revise their design. Grading-time review would make it easier to compare the diagram with the explanation, but feedback would arrive later. For this release, use an independent diagram review alongside topology checks and leave cross-checking the explanation as a follow-up.

## Delivery sequence

1. **Add a diagram review contract in `grip-ai-api`.** Accept a bounded snapshot containing the scenario brief, node IDs, types, labels and relevant properties, and directed edges with IDs, endpoints, mode and protocol. Use the existing authentication, provider and quota/error patterns. Treat board text as input data. Validate that finding targets exist in the submitted snapshot and that missing-path feedback can be shown without a canvas target. Cover invalid references, sparse diagrams, and provider failures with mocked tests.
2. **Wire the review into Evaluate in `grip-apps`.** Build the semantic snapshot from the current board and reuse the existing canvas inspection behavior for targeted findings. Track the submitted board and input signature so late responses from another board or an edited diagram cannot be displayed as current. Keep review state in the editor for v1. Cover repeated requests, board switches, layout-only edits, and brief or topology edits.
3. **Bring Evaluate and Talk Track into fullscreen.** In `ArchBoard.tsx`, replace the fullscreen exit path for Evaluate with in-editor results using the same view as standard mode. In `FullscreenBar.tsx` and the floating panel, add accessible minimize and restore controls for Talk Track without changing close behavior on other floating panels. Verify keyboard focus and that the controls remain reachable with results open.
4. **Verify the complete flow.** Exercise Evaluate → AI review → inspect finding → edit → review again in both modes. Switch modes during a request and minimize and restore a partially written Talk Track. Check provider failure, narrow layouts, and keyboard navigation. Run `pnpm run ci` in grip-apps and the AI API pytest, Ruff lint and Ruff format checks. Add the dated changelog entry when shipping the feature.

The initial UI scope is web. Review history, a numeric diagram grade, and screenshot ingestion are outside v1. The structured graph already contains the information needed for architecture feedback.
