import { plan } from "./planner.mjs";
import { fleet } from "./fixture.mjs";
import { Gate } from "./gang.mjs";
import { splitLesson } from "./walk.mjs";

const lab = document.querySelector("#lab");
const $ = id => lab.querySelector("#" + id);
lab.innerHTML = `
  <style>
    #lab .sg-grid {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    #lab .sg-gpu {padding:14px 10px;border:1px solid var(--line);border-radius:8px;background:var(--soft)}
    #lab .sg-gpu.active {border-color:#25745f;background:#132e2b}
    #lab .sg-gpu b {display:block;font-size:1.05rem}
    #lab .sg-gpu small {display:block;margin-top:6px}
    #lab .sg-strip {display:flex;gap:4px;margin:12px 0}
    #lab .sg-strip i {height:7px;flex:1;border-radius:4px;background:var(--line)}
    #lab .active i {background:var(--green)}
    #lab .sg-bar {height:9px;border-radius:6px;overflow:hidden;display:flex;background:var(--soft);margin-top:5px}
    #lab .sg-bar span {background:var(--blue)}
    #lab .sg-bar span + span {background:var(--orange)}
    #lab .sg-route {font-size:.9rem;font-variant-numeric:tabular-nums}
    #lab .sg-route strong {color:var(--green)}
    #lab #sg-delay {width:100%;accent-color:var(--accent)}
    #lab .sg-alt {background:var(--soft);color:var(--ink);border:1px solid var(--line)}
    #lab .sg-actions {display:flex;flex-wrap:wrap;gap:8px}
    #lab #sg-events {padding-left:1.4rem;margin:0;font-size:.9rem;line-height:1.8}
    @media(max-width:450px){#lab .sg-gpu{padding:10px 5px;font-size:.83rem} #lab .sg-gpu b{font-size:.92rem}}
  </style>
  <div class="workspace">
    <div class="stack">
      <section class="panel stack">
        <div class="row"><div><div class="eyebrow">01 / PLACEMENT</div><h2 id="sg-route"></h2></div>
          <div><div class="metric" id="sg-ms"></div><small class="muted">預估單次循環</small></div></div>
        <div id="sg-gpus" class="sg-grid"></div>
        <div class="muted">每台可用 8,000 MiB，保留 2,000 MiB。每層需要 3,000 MiB，四層至少要分給兩台。</div>
        <div class="row"><h3>兩台 GPU 的成本比較</h3><small><b style="color:var(--blue)">■ 運算</b>　<b style="color:var(--orange)">■ 來回傳輸</b></small></div>
        <div class="stack" id="sg-bars"></div>
        <div id="sg-why" class="tip"></div>
      </section>
      <section class="panel stack">
        <div class="row"><div class="eyebrow">02 / GANG READINESS</div><strong id="sg-status" aria-live="polite"></strong></div>
        <h2>整組暖機後才接單</h2>
        <ol id="sg-events"></ol>
        <div class="sg-actions" id="sg-actions"></div>
        <div class="row">
          <button id="sg-download" type="button">下載部署紀錄 JSON</button>
          <a href="https://jonathanttt.github.io/compute-lab-integration/">八項實驗整合版 ↗</a>
        </div>
        <small>紀錄只涵蓋本次模擬的放置、預留與暖機事件。重設或調整延遲會開始新一輪。</small>
      </section>
    </div>
    <aside><section class="panel stack">
      <div class="eyebrow">SIMULATION</div>
      <label for="sg-delay">A ↔ B 單向延遲</label>
      <output class="metric" for="sg-delay" id="sg-value"></output>
      <input type="range" id="sg-delay" min="1" max="15" step="1" value="12">
      <div class="row muted"><small>1 ms</small><small>15 ms</small></div>
      <div class="muted">往返兩個方向同步調整。A ↔ C 固定 1 ms，B ↔ C 固定 9 ms。調整後重置暖機實驗。</div>
      <button id="sg-toggle"></button>
      <small class="muted">純模擬，時間由操作推進。沒有實際配置 GPU 或載入模型。</small>
    </section></aside>
  </div>`;

const name = id => id.toUpperCase();
const pair = result => result.stages.map(stage => name(stage.id)).join(" → ");
const delay = $("sg-delay");
const tutorial = splitLesson((ms, fail) => {
  if (Number(delay.value) === ms) tutorial(ms, fail);
  else {
    delay.value = ms;
    draw(fail);
  }
});
function draw(fail = false) {
  const ms = Number(delay.value);
  const input = structuredClone(fleet);
  input.linkMs.a.b = input.linkMs.b.a = ms;
  const selected = plan(input);
  $("sg-value").textContent = ms + " ms";
  $("sg-toggle").textContent = ms > 3 ? "試試 1 ms 快速連線" : "切回 12 ms";
  $("sg-route").textContent = pair(selected);
  $("sg-ms").textContent = selected.ms + " ms";
  $("sg-gpus").innerHTML = input.gpus.map(gpu => {
    const stage = selected.stages.find(s => s.id === gpu.id);
    return `<div class="sg-gpu ${stage ? "active" : ""}"><b>GPU ${name(gpu.id)}</b>
      <small>${gpu.msPerLayer} ms / 層</small><div class="sg-strip"><i></i><i></i></div>
      <small>${stage ? "第 " + (stage.start + 1) + "–" + stage.end + " 層" : "待命"}</small></div>`;
  }).join("");
  const pairs = ["ab", "ac", "bc"].map(ids => {
    const gpus = input.gpus.filter(gpu => ids.includes(gpu.id));
    const result = plan({ ...input, gpus });
    const compute = gpus.reduce((sum, g) => sum + 2 * g.msPerLayer, 0);
    return { result, compute, transfer: result.ms - compute };
  });
  $("sg-bars").innerHTML = pairs.map(({ result, compute, transfer }) => {
    const route = pair(result);
    const current = route === pair(selected);
    return `<div class="sg-route"><div class="row">
      ${current ? "<strong>" + route + " · 入選</strong>" : route}
      <span>${compute} + ${transfer} = <b>${result.ms} ms</b></span></div>
      <div class="sg-bar"><span style="width:${compute / 36 * 100}%"></span><span style="width:${transfer / 36 * 100}%"></span></div></div>`;
  }).join("");
  const diff = pairs[0].result.ms - pairs[1].result.ms;
  $("sg-why").textContent = diff === 0
    ? "兩組同為 12 ms，規劃器保留先找到的組合。"
    : diff > 0 ? `B 的運算比 C 快 4 ms，但多花 ${2 * (ms - 1)} ms 傳輸。選 A → C 省 ${diff} ms。`
      : `A → B 的傳輸成本降到 ${2 * ms} ms，整體比 A → C 快 ${-diff} ms。`;
  start(selected, input);
  tutorial(ms, fail);
}

function start(selected, input) {
  const gate = new Gate();
  const [first, second] = selected.stages.map(s => s.id);
  let time = 0;
  let token = gate.reserve(selected, time, 100);
  const log = $("sg-events");
  const events = [];
  function record(event, fields = {}) {
    events.push({ timeMs: time, lease: token, event, ...fields, canServe: gate.canServe(token, time) });
  }
  record("reserved");
  $("sg-download").onclick = () => {
    const report = { version: 1, mode: "simulation", input, plan: selected,
      layerRanges: "zero-based half-open", leaseDurationMs: 100, events };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2) + "\n"],
      {type:"application/json"}));
    link.download = "stage-gang-report.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  log.replaceChildren();
  function update(message, actions) {
    const entry = document.createElement("li");
    entry.textContent = message;
    log.append(entry);
    const ready = gate.canServe(token, time);
    $("sg-status").textContent = ready ? "可接單" : "暫停接單";
    $("sg-status").style.color = ready ? "var(--green)" : "var(--orange)";
    $("sg-actions").replaceChildren(...actions.map(([label, onClick], i) => {
      const button = document.createElement("button");
      button.textContent = label;
      button.className = i ? "sg-alt" : "";
      button.onclick = onClick;
      return button;
    }));
  }
  const reset = ["重新模擬", () => start(selected, input)];
  function warmFirst() {
    const accepted = gate.warmed(token, first, ++time);
    record("warm_ack", { gpu: first, accepted });
    update(`GPU ${name(first)} 暖機完成，等待 GPU ${name(second)}。`, [
      ["完成第二台暖機", () => {
        const accepted = gate.warmed(token, second, ++time);
        record("warm_ack", { gpu: second, accepted });
        update("兩台都回報就緒，整組開始服務。", [reset]);
      }],
      ["模擬第二台 OOM", () => {
        time++;
        const released = gate.abort(token);
        record("oom_abort", { gpu: second, released });
        update("第二台顯存不足，取消整組預留。", [["重新預留並測試舊回報", retry], reset]);
      }],
    ]);
  }
  function retry() {
    const old = token;
    token = gate.reserve(selected, ++time, 100);
    record("retry_reserved", { previousLease: old });
    const accepted = gate.warmed(old, second, ++time);
    record("late_ack", { gpu: second, reportedLease: old, accepted });
    update(`新租約 #${token} 已建立。舊租約 #${old} 的遲到回報${accepted ? "被接受" : "遭拒絕"}。`,
      [["重新暖機第一台", warmFirst], reset]);
  }
  update(`租約 #${token} 已同時預留 ${pair(selected)}。`, [["暖機第一台", warmFirst]]);
}

delay.oninput = () => draw();
$("sg-toggle").onclick = () => {
  delay.value = Number(delay.value) > 3 ? "1" : "12";
  draw();
};
draw();
