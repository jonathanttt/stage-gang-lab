import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "./planner.mjs";
import { Gate } from "./gang.mjs";
import { fleet } from "./fixture.mjs";
const p = plan(fleet);
test("choose a slower GPU over an expensive link, including the return leg", () => {
  assert.equal(p.ms, 12);
  assert.deepEqual(
    p.stages.map((s) => [s.id, s.start, s.end, s.mib]),
    [
      ["a", 0, 2, 6000],
      ["c", 2, 4, 6000],
    ],
  );
  assert.equal(plan({ ...fleet, linkMs: { a: { c: 1 } } }), null);
});
test("single fit, opt-out, and memory constraints", () => {
  const f = structuredClone(fleet);
  assert.equal(plan({ ...f, maxStages: 1 }), null);
  f.gpus[1].free = 14000;
  assert.equal(plan(f).ms, 4);
  f.gpus[1].allowed = false;
  assert.equal(plan(f).ms, 12);
  f.gpus[2].free--;
  assert.equal(plan(f), null);
});
test("reject double-counted devices", () => {
  assert.throws(() => plan({ ...fleet, gpus: [fleet.gpus[0], fleet.gpus[0]] }));
});
test("a failed reservation holds no earlier devices", () => {
  const gate = new Gate();
  const single = (id) => ({ stages: [{ id }] });
  gate.reserve(single("c"), 0, 50);
  assert.equal(gate.reserve(p, 1, 50), null);
  assert.ok(gate.reserve(single("a"), 2, 50));
});
test("warm-up failure, stale acknowledgements and late rollback", () => {
  const gate = new Gate();
  const first = gate.reserve(p, 0, 50);
  gate.warmed(first, "a", 1);
  gate.warmed(first, "a", 1);
  assert.equal(gate.canServe(first, 2), false);
  assert.equal(gate.abort(first), true);
  const retry = gate.reserve(p, 3, 50);
  assert.equal(gate.abort(first), false);
  assert.equal(gate.warmed(first, "c", 4), false);
  assert.equal(gate.warmed(retry, "x", 4), false);
  gate.warmed(retry, "a", 5);
  gate.warmed(retry, "c", 6);
  assert.equal(gate.canServe(retry, 6), true);
  assert.equal(gate.canServe(retry, 53), false);
  assert.ok(gate.reserve(p, 53, 50));
  assert.throws(() => gate.tick(52));
});
