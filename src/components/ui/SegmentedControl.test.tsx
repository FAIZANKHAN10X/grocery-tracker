import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SegmentedControl } from "./SegmentedControl";

const OPTIONS = [
  { value: "all", label: "All" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;

describe("SegmentedControl", () => {
  const html = renderToStaticMarkup(
    <SegmentedControl
      ariaLabel="Date range"
      options={OPTIONS}
      value="week"
      onChange={() => {}}
    />,
  );

  it("exposes radiogroup semantics with the selected option checked", () => {
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Date range"');
    expect(html.match(/role="radio"/g)).toHaveLength(OPTIONS.length);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
  });

  it("uses a roving tab stop: only the selected radio is tabbable", () => {
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html.match(/tabindex="-1"/g)).toHaveLength(OPTIONS.length - 1);
  });

  it("meets the 44px touch target height", () => {
    expect(html).toContain("min-h-11");
  });

  it("positions the selection thumb from the selected index", () => {
    expect(html).toContain("segmented-thumb");
    expect(html).toContain("translateX(100%)");
    expect(html).toContain("calc(100% / 3)");
    expect(html).toContain('aria-hidden="true"');
  });
});
