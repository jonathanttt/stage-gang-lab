import { fleet } from "./fixture.mjs";
import { plan } from "./planner.mjs";
import { Gate } from "./gang.mjs";

const chosen = plan(fleet);
console.log("Chosen", chosen);
const gate = new Gate();
const first = gate.reserve(chosen, 0, 100);
gate.warmed(first, chosen.stages[0].id, 10);
console.log("Only one warmed", gate.canServe(first, 10));
console.log("Concurrent reservation", gate.reserve(chosen, 15, 100));
gate.abort(first); // second worker reports OOM
const retry = gate.reserve(chosen, 20, 100);
console.log("Late readiness accepted", gate.warmed(first, chosen.stages[1].id, 30));
for (const s of chosen.stages) gate.warmed(retry, s.id, 40);
console.log("All warmed", gate.canServe(retry, 40));
console.log("Expired", gate.canServe(retry, 120));
