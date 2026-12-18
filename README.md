# Stage Gang Lab

**Compute Lab 03 / 09** · [Open demo](https://jonathanttt.github.io/stage-gang-lab/) · [All labs](https://github.com/jonathanttt/compute-lab-integration#lab-directory) · [← 02 Desktop lending](https://github.com/jonathanttt/desktop-lending-guard) · [04 NIC selection →](https://github.com/jonathanttt/multi-nic-path-selector)

Can every stage reserve its GPU before work starts?

### Guided replay

Watch the three candidate GPU pairs split the same layers, then follow reservation, warmup and release. The out-of-memory example uses a separate gate and cannot alter the manual event log below.

Choose a scenario above the animation. Pause, jump to a numbered step, or replay the sequence. Detailed controls remain below. With reduced motion enabled, the lesson opens on its result and plays only on request.

[Open the combined Compute Lab](https://jonathanttt.github.io/compute-lab-integration/)

In the browser, warm the first GPU, inject an out-of-memory failure on the second, retry and warm both. Download **部署紀錄 JSON** to inspect the input, half-open layer ranges and event sequence. A stale `late_ack` should have `accepted: false`. Only a full set of fresh acknowledgements opens the gate. The report contains simulated times and lease identifiers for this replay. Changing the delay or restarting clears the log.

**[Open the interactive demo ↗](https://jonathanttt.github.io/stage-gang-lab/)** · Runs locally in your browser using the same model as the CLI. No setup required.

A four-layer synthetic model needs two GPUs. Which pair should run it, and when can the first request enter? Run with Node.js 22 and no dependencies.

```sh
node demo.mjs
node --test
```

## Planning

Each of three GPUs can lend 6000 MiB after headroom. Each layer costs 3000 MiB including the assumed KV allowance. The cost is serial compute plus one directed transfer per boundary and one return to the first GPU. The example uses the same link table for both payload types. Edit `fixture.mjs` to change capacity, consent, compute cost, and directed link costs.

| Pair | Compute | Transfers including return | Total estimate |
|---|---:|---:|---:|
| A + B | 6 ms | 24 ms | 30 ms |
| B + C | 8 ms | 18 ms | 26 ms |
| A + C | 10 ms | 2 ms | 12 ms |

The fastest GPU sits out. Change both A–B link costs to 1 ms and rerun the demo to reverse the choice. The planner enumerates contiguous half-open layer ranges with up to three distinct devices. Unknown links are ineligible. Ties follow traversal order. Exhaustive search fits tiny fixtures only. These numbers are inputs to a serial model, not measurements or end-to-end percentiles.

## Admission

The single-process gate reserves all device IDs together. A token identifies one attempt. The caller reports a warm-up acknowledgement from every stage before serving. On OOM or host loss, call `abort(token)`. Retry with a fresh token. Late acknowledgements and stale aborts cannot unlock the retry. The fixed lease expires on the next check, even for a ready group.

Run the demo to see a partial warm-up, concurrent reservation rejection, simulated failure, retry and expiry. The gate trusts input plans. No distributed lock, durable epoch, physical GPU isolation, background expiry, worker kill or checkpointing is implemented. Production workers would have to validate tokens on every operation and confirm that earlier allocations were released.

## Prior work

[Dora's ready barrier](https://github.com/dora-rs/dora/blob/22a076fd25791e1d225a980a8f7cefab1c818451/binaries/daemon/src/pending.rs#L25-L49) synchronizes subscriptions. Model warm-up is a separate application condition. Compare [Ray placement groups](https://docs.ray.io/en/latest/ray-core/scheduling/placement-group.html), [Kubernetes Reserve and Unreserve](https://kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/#reserve), and [Helix](https://arxiv.org/abs/2406.01566) for larger scheduling problems. This lab is independent of those codebases.
