import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { formatCurrency } from "@/utils/format";
import { Money } from "./Money";

describe("Money", () => {
  it("exposes the full formatted amount once to assistive tech", () => {
    const html = renderToStaticMarkup(<Money amount={1234.5} />);
    expect(html).toContain(
      `<span class="sr-only">${formatCurrency(1234.5)}</span>`,
    );
    expect(html).toContain('aria-hidden="true"');
  });

  it("splits the paise without changing the display string", () => {
    const html = renderToStaticMarkup(<Money amount={1234.5} />);
    expect(html).toContain("money-decimals");
    expect(html).toContain(".50");
    expect(html).toContain("₹1,234");
  });

  it("can keep the paise full-size in tight metrics", () => {
    const html = renderToStaticMarkup(
      <Money amount={1234.5} splitDecimals={false} />,
    );
    expect(html).not.toContain("money-decimals");
    expect(html).toContain("₹1,234.50");
  });
});
