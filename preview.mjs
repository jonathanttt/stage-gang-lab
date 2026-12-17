import { fleet } from "./fixture.mjs";
import { plan } from "./planner.mjs";
import { Gate } from "./gang.mjs";

// This preview has its own gate so scrubbing cannot mutate the manual event log.
export function preview(delay, injectOOM = false) {
  const input = structuredClone(fleet);
  input.linkMs.a.b = input.linkMs.b.a = delay;
  const result = plan(input);
  const selected = result.stages.map(s => s.id);
  const pairs = ["ab", "ac", "bc"].map(ids => {
    const gpus = input.gpus.filter(g => ids.includes(g.id));
    const pair = plan({ ...input, gpus });
    const compute = pair.stages.reduce((sum, s) =>
      sum + (s.end - s.start) * gpus.find(g => g.id === s.id).msPerLayer, 0);
    const key = pair.stages.map(s => s.id).join("");
    return { key, compute, transfer: pair.ms - compute, total: pair.ms, chosen: key === selected.join("") };
  });
  const gate = new Gate();
  const events = [];
  let time = 0, token = gate.reserve(result, time, 100);
  function capture(event, accepted) {
    events.push({ event, token, accepted, ready: gate.canServe(token, time) });
  }
  capture("reserved");
  capture("first", gate.warmed(token, selected[0], ++time));
  if (injectOOM) {
    time++;
    capture("oom", gate.abort(token));
    const old = token;
    token = gate.reserve(result, ++time, 100);
    capture("retry");
    capture("late", gate.warmed(old, selected[1], ++time));
    capture("first", gate.warmed(token, selected[0], ++time));
  }
  capture("both", gate.warmed(token, selected[1], ++time));
  return {input, result, selected, pairs, events};
}
