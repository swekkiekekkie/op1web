import { useStore } from "../store/useStore";

/**
 * Hook to determine which panels should be visible based on current state.
 * This enforces valid state combinations and hides irrelevant UI elements.
 */
export function usePanelVisibility() {
  const patternSourceId = useStore((s) => s.pipeline.patternSourceId);
  const chordSourceId = useStore((s) => s.pipeline.chordSourceId);

  return {
    // PatternPanel: always present (it renders the editor for the selected pattern source).
    showPatternPanel: true,

    // PatternTimelinePanel: only show when patternTimeline is the active source
    showPatternTimelinePanel: patternSourceId === "patternTimeline",

    // Pattern library + editor panels: only show when patternTimeline is the active source
    showPatternLibraryPanel: patternSourceId === "patternTimeline",
    showPatternEditorPanel: patternSourceId === "patternTimeline",

    // ProgressionPanel: only show when progression is the chord source
    showProgressionPanel: chordSourceId === "progressionChord",
  };
}
