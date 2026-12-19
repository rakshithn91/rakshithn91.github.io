// Shared helpers for the live session pages.

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const $ = (sel, root = document) => root.querySelector(sel);

export const TYPE_LABEL = { quiz: "Quiz", feedback: "Anonymous feedback", poll: "Live poll" };
export const KIND_LABEL = { mcq: "Multiple choice", rating: "Rating (1–5)", text: "Open text", word: "Word cloud" };

// Which question kinds each session type allows.
export const KINDS_FOR = { quiz: ["mcq"], feedback: ["rating", "mcq", "text"], poll: ["mcq", "rating", "word", "text"] };

export function uid() {
  return Math.random().toString(36).slice(2, 9);
}

// Collect every answer for one question, across both response shapes:
// {answers: {qid: value}} for quiz/feedback, {qid, value} for polls.
export function answersFor(q, responses) {
  const out = [];
  for (const r of responses) {
    if (r.answers && r.answers[q.id] !== undefined && r.answers[q.id] !== "") out.push(r.answers[q.id]);
    else if (r.qid === q.id && r.value !== undefined && r.value !== "") out.push(r.value);
  }
  return out;
}

// HTML summary of one question's answers (bars, average, list or word cloud).
export function summaryHTML(q, responses, key) {
  const vals = answersFor(q, responses);
  const n = vals.length;
  const head = `<div class="res-meta">${n} ${n === 1 ? "answer" : "answers"}</div>`;
  if (q.kind === "mcq") {
    const counts = q.options.map((_, i) => vals.filter((v) => Number(v) === i).length);
    const max = Math.max(1, ...counts);
    return head + q.options.map((o, i) => {
      const pct = n ? Math.round((counts[i] / n) * 100) : 0;
      const ok = key && key[q.id] === i;
      return `<div class="bar-row${ok ? " correct" : ""}">
        <div class="bar-label">${ok ? "✓ " : ""}${esc(o)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${(counts[i] / max) * 100}%"></div></div>
        <div class="bar-num">${counts[i]} · ${pct}%</div></div>`;
    }).join("");
  }
  if (q.kind === "rating") {
    const nums = vals.map(Number).filter((v) => v >= 1 && v <= 5);
    const avg = nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1) : "–";
    const counts = [5, 4, 3, 2, 1].map((s) => nums.filter((v) => v === s).length);
    const max = Math.max(1, ...counts);
    return head + `<div class="avg"><span class="avg-num">${avg}</span><span class="avg-stars">${"★".repeat(Math.round(Number(avg) || 0))}${"☆".repeat(5 - Math.round(Number(avg) || 0))}</span> average out of 5</div>` +
      [5, 4, 3, 2, 1].map((s, i) => `<div class="bar-row"><div class="bar-label">${s} ★</div>
        <div class="bar-track"><div class="bar-fill" style="width:${(counts[i] / max) * 100}%"></div></div>
        <div class="bar-num">${counts[i]}</div></div>`).join("");
  }
  if (q.kind === "word") {
    const freq = {};
    for (const v of vals) {
      for (const w of String(v).toLowerCase().split(/[,\n]+/).map((s) => s.trim()).filter(Boolean)) freq[w] = (freq[w] || 0) + 1;
    }
    const words = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 60);
    if (!words.length) return head + `<p class="muted">Waiting for answers…</p>`;
    const top = words[0][1];
    return head + `<div class="cloud">${words.map(([w, c]) =>
      `<span style="font-size:${(1 + (c / top) * 2.2).toFixed(2)}em;opacity:${(0.55 + (c / top) * 0.45).toFixed(2)}" title="${c}">${esc(w)}</span>`).join(" ")}</div>`;
  }
  // text
  if (!n) return head + `<p class="muted">Waiting for answers…</p>`;
  return head + `<ul class="text-answers">${vals.slice().reverse().map((v) => `<li>${esc(v)}</li>`).join("")}</ul>`;
}

// Score one quiz response against the answer key.
export function score(session, response, key) {
  const qs = session.questions.filter((q) => q.kind === "mcq");
  let s = 0;
  for (const q of qs) if (response.answers && key && Number(response.answers[q.id]) === key[q.id]) s++;
  return { score: s, total: qs.length };
}

export function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadCSV(name, rows) {
  const csv = "\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function fmtTime(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
