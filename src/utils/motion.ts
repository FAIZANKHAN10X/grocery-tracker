/**
 * Pure geometry for motion that must not measure the DOM.
 *
 * The segmented control positions its thumb with percentages so a selection
 * can retarget from the current transform without reading layout. Keeping the
 * maths here makes the clamp behaviour testable without a browser.
 */

export interface SegmentThumbFrame {
  /** False when there is nothing to select (no options). */
  visible: boolean;
  width: string;
  transform: string;
}

export function segmentThumbFrame(
  index: number,
  count: number,
): SegmentThumbFrame {
  if (!Number.isFinite(count) || count <= 0) {
    return { visible: false, width: "0%", transform: "translateX(0%)" };
  }

  const safeCount = Math.max(1, Math.round(count));
  const safeIndex = Number.isFinite(index)
    ? Math.min(Math.max(Math.round(index), 0), safeCount - 1)
    : 0;

  return {
    visible: true,
    width: `calc(100% / ${safeCount})`,
    transform: `translateX(${safeIndex * 100}%)`,
  };
}
