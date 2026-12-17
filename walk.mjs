import { teach } from "./teach.mjs";
import { preview } from "./preview.mjs";

const css = `
.sgw {display:grid;gap:12px;color:#ecfcff;font-size:14px;font-variant-numeric:tabular-nums}
.sgw .sgw-line{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px}
.sgw .sgw-hint{font-size:13px;color:#bcd8de}
.sgw .sgw-hosts{display:grid;gap:7px;grid-template-columns:repeat(3,minmax(0,1fr))}
.sgw .sgw-host{background:#ffffff0b;border:1px solid #52707b;border-radius:10px;text-align:center;padding:10px 2px}
.sgw .sgw-host strong{display:block;font-size:16px}
.sgw .sgw-layer{display:inline-grid;width:21%;max-width:58px;height:32px;margin:5px 1.5%;place-items:center;border-radius:6px;font-weight:700}
.sgw .sgw-layer[data-half="0"]{color:#123c36;background:#64efc3}
.sgw .sgw-layer[data-half="1"]{color:#163468;background:#a7caff}
.sgw .sgw-host .sgw-layer{width:38%;margin-inline:3%}
.sgw .sgw-empty{background:#ffffff12;color:#a4c1cd}
.sgw .sgw-center{text-align:center}
.sgw .sgw-track{height:12px;display:flex;background:#ffffff14;overflow:hidden;border-radius:6px;margin-top:5px}
.sgw .sgw-net{background:#ffb46f}
.sgw .sgw-cpu{background:#6be6c6}
.sgw .sgw-yes{color:#75f4cc}
.sgw .sgw-no{color:#ffbb84}
.sgw .sgw-host[data-state=warm]{background:#6be6c61a;border-color:#6be6c6}
.sgw .sgw-host[data-state=fail]{border-color:#ffbb84;color:#ffbb84}
.sgw .sgw-lease{padding:9px;border:1px solid #ffffff30;border-radius:9px;text-align:center}
.sgw .sgw-path{display:grid;grid-template-columns:auto minmax(30px,1fr) auto;align-items:center;gap:12px}
.sgw .sgw-wire{height:3px;background:#89aeb5;position:relative;margin-block:22px}
.sgw .sgw-wire i{position:absolute;top:50%;transform:translate(-50%,-50%);width:13px;height:13px;box-shadow:0 0 0 5px #77f0d327;border-radius:50%;background:#6be6c6;border:2px solid white}
@media(max-width:500px){.sgw .sgw-hint{font-size:12px}.sgw{font-size:13px}}
`;

const cap = id => id.toUpperCase();
const route = p => cap(p.key[0]) + " → " + cap(p.key[1]);
const wrap = html => '<div class="sgw">' + html + '</div>';
const layer = n => `<span class="sgw-layer" data-half="${Math.floor(n/2)}">${n + 1}</span>`;
const hosts = (r, status) => `<div class="sgw-hosts">${r.input.gpus.map(g => {
  const stage = r.result.stages.find(s => s.id === g.id);
  return `<div class="sgw-host" data-gpu="${g.id}">
    <strong>GPU ${cap(g.id)}</strong>
    ${stage ? Array.from({length:stage.end-stage.start},(_,i)=>layer(stage.start+i)).join("") :
      '<span class="sgw-layer sgw-empty">–</span><span class="sgw-layer sgw-empty">–</span>'}
    <div class="sgw-hint">${status ? "待命" : g.msPerLayer + " ms / 層"}</div>
  </div>`;
}).join("")}</div>`;

function placement(r) {
  const g = r.input.gpus[0];
  const byHost = g.free - g.reserve;
  const need = r.input.layers[0];
  return {
    title:"一台放不下",
    text:`每張卡可借 ${byHost.toLocaleString("en-US")} MiB，每層要 ${need.toLocaleString("en-US")} MiB。一台最多放兩層，四層得分給兩台，按順序接力。`,
    html:wrap(`<div class="sgw-line"><b>模型共 ${r.input.layers.length} 層</b><span class="sgw-hint">數字代表層序</span></div>
      <div class="sgw-center">${r.input.layers.map((_,i)=>layer(i)).join("")}</div>${hosts(r,false)}`),
    duration:3200,
    tick(root,p) {
      const targets = root.querySelectorAll(".sgw-host [data-half]");
      const layers = root.querySelectorAll(".sgw-center .sgw-layer");
      targets.forEach((box,i) => {
        const t = Math.min(1,Math.max(0,(p-0.14-i*0.13)*4));
        box.style.opacity = t;
        box.style.transform = "translateY(" + ((1-t)*-24) + "px)";
        layers[Number(box.textContent)-1].style.opacity = 1 - 0.65*t;
      });
    }
  };
}

function race(r) {
  const [ab, ac] = r.pairs;
  const delta = ab.total - ac.total;
  const max = Math.max(...r.pairs.map(row => row.total));
  return {
    title:"算力加上傳輸",
    text:delta === 0 ? "A、B 算得快，A、C 傳得快。兩組加總都是 12 ms，這裡保留先找到的 A、B。" :
      delta > 0 ? `B 算兩層比 C 快 4 ms，但 A、B 來回傳輸多花 ${ab.transfer-ac.transfer} ms。改搭 C，整輪省 ${delta} ms。` :
        `A、B 來回只花 ${ab.transfer} ms，配上最快的 B，整輪比 A、C 省 ${-delta} ms。`,
    html:wrap(`<div class="sgw-line"><span class="sgw-yes">■ 運算</span><span class="sgw-no">■ 來回傳輸</span></div>`+
      r.pairs.map(q=>`<div class="sgw-row"><div class="sgw-line"><b>${route(q)}</b>
        <span>${q.compute} + ${q.transfer} = ${q.total} ms</span></div>
        <div class="sgw-track"><i class="sgw-cpu"></i><i class="sgw-net"></i></div></div>`).join("")),
    duration:3500,
    tick(root,p) {
      const t = max * Math.min(1,p / 0.8);
      root.querySelectorAll(".sgw-row").forEach((row,i)=>{
        const q = r.pairs[i];
        row.querySelector(".sgw-cpu").style.width = (100 * Math.min(q.compute,t) / max) + "%";
        row.querySelector(".sgw-net").style.width = (100 * Math.min(q.transfer,Math.max(0,t-q.compute)) / max) + "%";
        const b = row.querySelector("b");
        if (q.chosen && p >= 0.8) {
          b.className = "sgw-yes";
          b.textContent = route(q) + " ✓";
        }
      });
    }
  };
}

function readiness(r,retry) {
  const first = cap(r.selected[0]), second = cap(r.selected[1]);
  const failure = r.events.find(e=>e.event === "oom");
  const late = r.events.find(e=>e.event === "late");
  const events = retry ? r.events.slice(3) : r.events.slice(0,3);
  const messages = {
    reserved: "同時預留兩張卡",
    first: first + " 已就緒，還要等 " + second,
    oom: failure?.accepted ? "顯存不足，兩張卡都釋放" : "無法釋放",
    retry: "兩張卡重新預留",
    late: late?.accepted ? "接受舊回報" : "舊的回報已拒絕",
    both: "兩張卡都就緒"
  };
  return {
    title:retry ? "拒絕舊回報" : failure ? "第二台失敗" : "等兩台準備好",
    text:retry ? "再試一次，這次的預留編號變成 #2。上一次的訊息就算現在才到，也不能當成這次準備好了。" :
      failure ? `${first} 就緒了，${second} 卻在暖機時用光顯存。缺了後兩層就不能接單，所以兩張卡都要釋放。` :
      `${first} 先把前兩層載入。還要等 ${second} 的後兩層也準備好，才可以讓請求進來。`,
    html:wrap(`<div class="sgw-line"><b class="sgw-token"></b><strong class="sgw-open"></strong></div>
      ${hosts(r,true)}<div class="sgw-lease"></div>`),
    duration:retry ? 4200 : 3400,
    tick(root,p) {
      const idx = Math.min(events.length - 1, Math.floor(p*events.length));
      const e = events[idx];
      const aborted = e.event === "oom";
      const live = root.querySelector(".sgw-open");
      root.querySelector(".sgw-token").textContent = "預留 #" + e.token;
      live.textContent = e.ready ? "可以接單" : "暫停接單";
      live.className = "sgw-open " + (e.ready ? "sgw-yes" : "sgw-no");
      root.querySelector(".sgw-lease").textContent = messages[e.event];
      r.selected.forEach((id,i) => {
        const card = root.querySelector('[data-gpu="'+id+'"]');
        const warm = e.ready || (i===0 && e.event==="first");
        card.dataset.state = warm ? "warm" : aborted ? "fail" : "waiting";
        card.querySelector(".sgw-hint").textContent = warm ? "已就緒" : aborted ? "已釋放" : "暖機中";
        card.querySelectorAll(".sgw-layer").forEach(b=>b.style.opacity = aborted ? 0.15 : warm ? 1 : 0.45);
      });
    }
  };
}

function finish(r) {
  const [left,right] = r.result.stages;
  const start = r.input.gpus.find(g=>g.id===left.id).msPerLayer * (left.end-left.start);
  const send = r.input.linkMs[left.id][right.id];
  const back = r.input.linkMs[right.id][left.id];
  const duration = r.result.ms;
  const [a,b] = r.selected.map(cap);
  return {
    title:"接力跑一輪",
    text:(r.events.length > 3 ? "第二次預留成功，兩台重新暖機後可接單。" : "兩台都準備好了。") +
      `${a} 算第 1、2 層，${b} 算第 3、4 層，最後回傳給 ${a}。一輪預估 ${duration} ms，不含預留和暖機。`,
    html:wrap(`<div class="sgw-line"><b class="sgw-yes">${a} → ${b}　${duration} ms</b><span>單次循環預演</span></div>
      <div class="sgw-path">
        <div class="sgw-center">GPU ${a}<br>第 1–2 層</div>
        <div class="sgw-wire"><i></i></div>
        <div class="sgw-center">GPU ${b}<br>第 3–4 層</div>
      </div>
      <div class="sgw-lease"></div>
      <div class="sgw-hint">下方可手動測試暖機。預演不會寫入手動紀錄。</div>`),
    duration:3800,
    tick(root,p) {
      const t = Math.min(1,p / 0.9) * duration;
      const arrived = start + send;
      const last = duration - back;
      const pos = t < start ? 0 : t < arrived ? (t-start)/send : t < last ? 1 : (duration-t)/back;
      const action = t < start ? a+" 運算中" : t < arrived ? "傳給 "+b :
        t < last ? b+" 運算中" : t < duration ? "傳回 "+a : "一輪完成";
      root.querySelector(".sgw-wire i").style.left = pos * 100 + "%";
      root.querySelector(".sgw-lease").textContent = t.toFixed(1) + " ms　" + action;
    }
  };
}

export function splitLesson(apply) {
  const player = teach({title:"四層模型塞不進一張卡，找哪兩張接力？", css});
  const cases = [
    ["slow","A、B 連線慢",12,false],
    ["fast","A、B 連線快",1,false],
    ["tie","兩組同分",3,false],
    ["oom","顯存不足再試",12,true],
  ];
  return (delay, fail) => {
    const r = preview(delay,fail);
    const active = cases.find(([, ,ms,oom])=>ms===delay && oom===fail)?.[0] ?? "";
    const intro = fail ? "讓第二台在載入模型時顯存不足。看看第一台會不會繼續占著資源，以及舊回報能否混進下一輪。" :
      `B 算一層只要 1 ms，三張卡裡最快。但 A 傳給 B 要 ${delay} ms，傳給 C 只要 1 ms。選搭檔時，別忘了回程也要花時間。`;
    player.show({
      cases:cases.map(([id,label,ms,oom])=>({id,label,select:()=>apply(ms,oom)})),active,intro,
      steps:[placement(r), race(r), readiness(r,false), ...(fail ? [readiness(r,true)] : []), finish(r)]
    });
  };
}
