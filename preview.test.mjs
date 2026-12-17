import test from "node:test";
import assert from "node:assert/strict";
import { preview } from "./preview.mjs";
import { fleet } from "./fixture.mjs";

test("every slider value ranks the real two-stage plans, including both transfer legs", () => {
  for (let d = 1; d <= 15; ++d) {
    const r = preview(d);
    assert.deepEqual(r.selected, d <= 3 ? ["a","b"] : ["a","c"]);
    assert.deepEqual(r.pairs.map(p => p.total), [6 + 2*d, 12, 26]);
    assert.deepEqual(r.pairs.map(p => p.transfer), [2*d, 2, 18]);
    assert.deepEqual(r.pairs.filter(p => p.chosen).map(p => p.total), [r.result.ms]);
    assert.deepEqual(r.events.map(e => e.ready), [false, false, true]);
  }
  assert.equal(fleet.linkMs.a.b, 12);
});

test("an out-of-memory retry rejects the first lease before admitting the new pair", () => {
  for (const d of [1,12]) {
    const { events } = preview(d, true);
    assert.deepEqual(events.map(e => e.event), ["reserved","first","oom","retry","late","first","both"]);
    assert.deepEqual(events.map(e => e.token), [1,1,1,2,2,2,2]);
    assert.equal(events[2].accepted, true);
    assert.equal(events[4].accepted, false);
    assert.ok(events.slice(0, -1).every(e => !e.ready));
    assert.ok(events.at(-1).ready);
  }
});
