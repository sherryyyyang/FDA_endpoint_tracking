// @vitest-environment jsdom
// Renders every surface against a real DOM to catch any missing cross-module wiring
// (a missing import would compile fine but throw a ReferenceError here).
import { describe, it, expect, beforeAll } from "vitest";

beforeAll(() => {
  document.body.innerHTML =
    `<div class="nav-links" id="navlinks"></div><main id="app" class="wrap"></main>`;
});

describe("all four surfaces render without throwing", () => {
  it("atlas paints lanes", async () => {
    const { renderAtlas } = await import("../app/views/atlas");
    renderAtlas("oncology");
    const app = document.getElementById("app")!;
    expect(app.querySelectorAll(".lane").length).toBeGreaterThan(0);
  });

  it("whitespace paints only scored rows (~53, no blanks)", async () => {
    const { renderWhitespace } = await import("../app/views/whitespace");
    renderWhitespace();
    const rows = document.querySelectorAll("#wst tbody tr");
    expect(rows.length).toBeGreaterThan(40);
    expect(rows.length).toBeLessThan(60);
  });

  it("tracker paints signal cards", async () => {
    const { renderTracker } = await import("../app/views/tracker");
    renderTracker(undefined as any);
    expect(document.getElementById("app")!.innerHTML.length).toBeGreaterThan(200);
  });

  it("indication deep-dive renders the disease name", async () => {
    const { renderIndication } = await import("../app/views/indication");
    const { IND } = await import("../lib/data");
    renderIndication(IND[0].id);
    expect(document.getElementById("app")!.innerHTML).toContain(IND[0].name);
  });
});
