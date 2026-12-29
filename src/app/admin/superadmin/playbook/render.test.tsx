import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { ANGLES, BUY_STEPS, COPY_RULES, EFFECTS, FEARS, FORMATS, HOOKS, TECHNIQUES, TESTS } from "@/lib/playbook/content";
import { randomCombo } from "@/lib/playbook/combo";
import type { PlaybookData } from "@/lib/playbook/types";
import AnglesView from "./AnglesView";
import AziView from "./AziView";
import ListView from "./ListView";
import { FormatsView, HooksView, PsychologyView, TestsView } from "./ReferenceViews";

const data: PlaybookData = {
  angles: ANGLES, formats: FORMATS, hooks: HOOKS, fears: FEARS, techniques: TECHNIQUES, steps: BUY_STEPS, effects: EFFECTS, tests: TESTS, copyRules: COPY_RULES,
  favorites: ["V01"], done: ["V02"],
  combos: [{ id: "c1", angle_code: "V10", format_code: "F07", hook_code: "H05", level: 2, note: "joi", done: false }],
};
const noop = () => {};

describe("playbook views render", () => {
  it("renders every view with the library content", () => {
    const combo = randomCombo(ANGLES);
    expect(renderToString(<AziView data={data} combo={combo} onReroll={noop} onNew={noop} onSave={noop} onGo={noop} onView={noop} />)).toContain("Ce reclamă faci");
    const angles = renderToString(<AnglesView data={data} favs={new Set(["V01"])} done={new Set(["V02"])} openCode="V10" onOpen={noop} onToggle={noop} onUse={noop} onGo={noop} />);
    expect(angles).toContain("Oglinda");
    expect(angles).toContain("Model general");
    expect(renderToString(<FormatsView data={data} favs={new Set()} onToggle={noop} onUse={noop} />)).toContain("Poza urâtă");
    expect(renderToString(<HooksView data={data} favs={new Set()} onToggle={noop} onUse={noop} />)).toContain("Confesiunea");
    expect(renderToString(<PsychologyView data={data} />)).toContain("Cele 6 frici");
    expect(renderToString(<TestsView data={data} />)).toContain("Reguli de copy");
    expect(renderToString(<ListView data={data} onNote={noop} onDone={noop} onRemove={noop} onCopy={noop} />)).toContain("joi");
  });
});
