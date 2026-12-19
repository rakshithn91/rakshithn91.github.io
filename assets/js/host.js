import { store, DEMO } from "./live-store.js";
import { esc, $, TYPE_LABEL, KIND_LABEL, KINDS_FOR, uid, summaryHTML, score, downloadCSV, fmtTime, answersFor } from "./live-ui.js";

const CFG = window.LIVE_CONFIG || {};
const views = ["signin", "home", "editor", "run"];
const show = (v) => views.forEach((x) => ($("#v-" + x).hidden = x !== v));

let S = null;           // store
let draft = null;       // session being edited
let unsub = [];         // live listeners of the running session

const TEMPLATES = {
  course: { type: "feedback", title: "Course feedback", questions: [
    { kind: "rating", text: "Overall, how would you rate this course?" },
    { kind: "rating", text: "How clearly were concepts explained?" },
    { kind: "rating", text: "How useful were the slides and materials?" },
    { kind: "mcq", text: "The pace of the course was…", options: ["Too slow", "Just right", "Too fast"] },
    { kind: "text", text: "What did you like most?" },
    { kind: "text", text: "What should be improved?" },
  ]},
  session: { type: "feedback", title: "Workshop feedback", questions: [
    { kind: "rating", text: "How would you rate this session overall?" },
    { kind: "rating", text: "How relevant was the content to you?" },
    { kind: "mcq", text: "Would you attend a follow-up session?", options: ["Yes", "Maybe", "No"] },
    { kind: "text", text: "One thing you learned today" },
    { kind: "text", text: "Any suggestions?" },
  ]},
  icebreaker: { type: "poll", title: "Class warm-up", questions: [
    { kind: "word", text: "In one or two words: what comes to mind when you hear 'computer networks'?" },
    { kind: "mcq", text: "How confident are you with today's topic?", options: ["Very confident", "Somewhat", "Not yet"] },
    { kind: "rating", text: "How was today's class?" },
  ]},
};

// ------------------------------------------------------------ start
(async function init() {
  if (DEMO) $("#demo-banner").hidden = false;
  try { S = await store(); } catch (e) {
    show("signin"); $("#signin-msg").textContent = "Could not connect to Firebase: " + e.message; return;
  }
  S.onAuth(async (user) => {
    if (!user) { stopLive(); show("signin"); return; }
    if (!S.demo && CFG.ownerEmail && user.email.toLowerCase() !== CFG.ownerEmail.toLowerCase()) {
      $("#signin-msg").textContent = `${user.email} is not the site owner's account. Please sign in with ${CFG.ownerEmail}.`;
      await S.signOut(); return;
    }
    const code = new URLSearchParams(location.search).get("session");
    if (code) openRun(code); else loadHome();
  });
})();

$("#btn-signin").onclick = () => S.signIn().catch((e) => ($("#signin-msg").textContent = e.message));
$("#btn-signout").onclick = () => S.signOut();

// ------------------------------------------------------------ home
async function loadHome() {
  stopLive();
  history.replaceState(null, "", location.pathname);
  show("home");
  const box = $("#past-list");
  try {
    const list = await S.listSessions();
    if (!list.length) { box.innerHTML = `<p class="muted">No sessions yet. Start one above.</p>`; return; }
    box.innerHTML = `<ul class="past">${list.map((s) => `
      <li>
        <div><strong>${esc(s.title || "Untitled")}</strong>
          <div class="meta">${esc(TYPE_LABEL[s.type] || s.type)} · code ${esc(s.id)} · ${esc(fmtTime(s.createdAt))}
          · <span class="pill ${s.status === "open" ? "open" : ""}">${s.status === "open" ? "Open" : "Closed"}</span></div></div>
        <div class="past-actions">
          <button class="btn" data-open="${esc(s.id)}">Open</button>
          <button class="btn" data-dup="${esc(s.id)}">Reuse</button>
          <button class="btn danger" data-del="${esc(s.id)}">Delete</button>
        </div>
      </li>`).join("")}</ul>`;
  } catch (e) { box.innerHTML = `<p class="muted">Could not load sessions: ${esc(e.message)}</p>`; }
}

$("#v-home").addEventListener("click", async (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.new) startDraft({ type: t.dataset.new, title: "", questions: [] });
  if (t.dataset.template) startDraft(structuredClone(TEMPLATES[t.dataset.template]));
  if (t.dataset.open) openRun(t.dataset.open);
  if (t.dataset.dup) {
    const s = await S.getSession(t.dataset.dup);
    const key = s.type === "quiz" ? await S.getKey(s.id) : null;
    startDraft({ type: s.type, title: s.title + " (copy)", questions: s.questions.map((q) => ({ ...q, correct: key ? key[q.id] : undefined })) });
  }
  if (t.dataset.del) {
    if (!confirmBox(t, "Delete this session and all its responses? This can't be undone.")) return;
    await S.deleteSession(t.dataset.del); loadHome();
  }
});

// Two-click confirm (alert/confirm dialogs are not always available).
function confirmBox(btn, msg) {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = "1"; const old = btn.textContent; btn.textContent = "Click again to confirm"; btn.title = msg;
  setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 4000);
  return false;
}

// ------------------------------------------------------------ editor
function startDraft(d) {
  draft = { ...d, questions: (d.questions || []).map((q) => ({ id: uid(), options: [], ...q })) };
  if (!draft.questions.length) draft.questions.push(blankQ(KINDS_FOR[draft.type][0]));
  $("#ed-heading").textContent = "New " + TYPE_LABEL[draft.type].toLowerCase();
  $("#ed-title").value = draft.title || "";
  $("#ed-add").innerHTML = "Add question: " + KINDS_FOR[draft.type].map((k) => `<button class="btn" data-add="${k}">+ ${KIND_LABEL[k]}</button>`).join(" ");
  $("#ed-msg").textContent = "";
  renderQuestions();
  show("editor");
}

function blankQ(kind) {
  return { id: uid(), kind, text: "", options: kind === "mcq" ? ["", "", "", ""] : [], correct: kind === "mcq" && draft.type === "quiz" ? 0 : undefined };
}

function renderQuestions() {
  const quiz = draft.type === "quiz";
  $("#ed-questions").innerHTML = draft.questions.map((q, i) => `
    <div class="q-edit" data-i="${i}">
      <div class="q-top"><span class="q-num">Q${i + 1} · ${KIND_LABEL[q.kind]}</span>
        <span><button class="icon-btn" data-up="${i}" title="Move up">↑</button><button class="icon-btn" data-down="${i}" title="Move down">↓</button><button class="icon-btn" data-rm="${i}" title="Remove">✕</button></span></div>
      <input class="q-text" data-i="${i}" type="text" maxlength="300" placeholder="Question" value="${esc(q.text)}">
      ${q.kind === "mcq" ? `<div class="opts">${q.options.map((o, j) => `
        <div class="opt">
          ${quiz ? `<input type="radio" name="c${q.id}" data-correct="${i}:${j}" ${q.correct === j ? "checked" : ""} title="Correct answer">` : `<span class="dot">○</span>`}
          <input class="q-opt" data-o="${i}:${j}" type="text" maxlength="150" placeholder="Option ${j + 1}" value="${esc(o)}">
          ${q.options.length > 2 ? `<button class="icon-btn" data-rmopt="${i}:${j}" title="Remove option">✕</button>` : ""}
        </div>`).join("")}
        ${q.options.length < 6 ? `<button class="link-btn" data-addopt="${i}">+ Add option</button>` : ""}
        ${quiz ? `<p class="hint">Select the circle next to the correct answer.</p>` : ""}</div>` : ""}
      ${q.kind === "rating" ? `<p class="hint">Students choose 1 to 5 stars.</p>` : ""}
      ${q.kind === "word" ? `<p class="hint">Students type one or more short words; they appear as a word cloud.</p>` : ""}
      ${q.kind === "text" ? `<p class="hint">Students type a short answer.</p>` : ""}
    </div>`).join("");
}

$("#v-editor").addEventListener("input", (e) => {
  const t = e.target;
  if (t.classList.contains("q-text")) draft.questions[t.dataset.i].text = t.value;
  if (t.classList.contains("q-opt")) { const [i, j] = t.dataset.o.split(":").map(Number); draft.questions[i].options[j] = t.value; }
});
$("#v-editor").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.correct) { const [i, j] = t.dataset.correct.split(":").map(Number); draft.questions[i].correct = j; }
});
$("#v-editor").addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  const qs = draft.questions;
  if (t.dataset.add) qs.push(blankQ(t.dataset.add));
  else if (t.dataset.rm !== undefined) { if (qs.length > 1) qs.splice(+t.dataset.rm, 1); }
  else if (t.dataset.up !== undefined) { const i = +t.dataset.up; if (i > 0) [qs[i - 1], qs[i]] = [qs[i], qs[i - 1]]; }
  else if (t.dataset.down !== undefined) { const i = +t.dataset.down; if (i < qs.length - 1) [qs[i + 1], qs[i]] = [qs[i], qs[i + 1]]; }
  else if (t.dataset.addopt !== undefined) qs[+t.dataset.addopt].options.push("");
  else if (t.dataset.rmopt) {
    const [i, j] = t.dataset.rmopt.split(":").map(Number); const q = qs[i];
    q.options.splice(j, 1); if (q.correct === j) q.correct = 0; else if (q.correct > j) q.correct--;
  } else return;
  renderQuestions();
});
$("#ed-cancel").onclick = loadHome;

$("#ed-start").onclick = async () => {
  const msg = $("#ed-msg");
  draft.title = $("#ed-title").value.trim();
  if (!draft.title) { msg.textContent = "Please give the session a title."; return; }
  for (const [i, q] of draft.questions.entries()) {
    q.text = q.text.trim();
    if (!q.text) { msg.textContent = `Question ${i + 1} is empty.`; return; }
    if (q.kind === "mcq") {
      q.options = q.options.map((o) => o.trim());
      if (q.options.filter(Boolean).length < 2 || q.options.some((o) => !o)) { msg.textContent = `Question ${i + 1}: fill in every option (at least 2), or remove the empty ones.`; return; }
    }
  }
  const key = draft.type === "quiz" ? Object.fromEntries(draft.questions.map((q) => [q.id, q.correct ?? 0])) : null;
  const session = {
    type: draft.type, title: draft.title,
    questions: draft.questions.map(({ id, kind, text, options }) => ({ id, kind, text, options: kind === "mcq" ? options : [] })),
  };
  $("#ed-start").disabled = true; msg.textContent = "Creating session…";
  try { const code = await S.createSession(session, key); openRun(code); }
  catch (e) { msg.textContent = "Could not create the session: " + e.message; }
  finally { $("#ed-start").disabled = false; }
};

// ------------------------------------------------------------ running session
let cur = { session: null, responses: [], key: null };

function joinURL(code) {
  return new URL("../live/index.html?code=" + code, location.href).href;
}

async function openRun(code) {
  stopLive();
  history.replaceState(null, "", location.pathname + "?session=" + code);
  show("run");
  cur = { session: null, responses: [], key: null };
  const s = await S.getSession(code);
  if (!s) { $("#run-results").innerHTML = `<p class="muted">Session ${esc(code)} not found.</p>`; return; }
  if (s.type === "quiz") cur.key = await S.getKey(code);
  $("#run-code").textContent = code.slice(0, 3) + " " + code.slice(3);
  const url = joinURL(code);
  $("#run-url").textContent = new URL("../live/", location.href).host + new URL("../live/", location.href).pathname;
  const qr = $("#run-qr"); qr.innerHTML = "";
  if (window.QRCode) new QRCode(qr, { text: url, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M });
  else qr.innerHTML = `<p class="muted">QR unavailable</p>`;
  unsub.push(S.watchSession(code, (sess) => { if (!sess) return loadHome(); cur.session = sess; renderRun(); }));
  unsub.push(S.watchResponses(code, (rs) => { cur.responses = rs; renderRun(); }));
}

function stopLive() { unsub.forEach((f) => f && f()); unsub = []; }

function renderRun() {
  const s = cur.session; if (!s) return;
  const open = s.status === "open";
  $("#run-type").textContent = TYPE_LABEL[s.type];
  $("#run-title").textContent = s.title;
  $("#run-status").textContent = open ? "Open: students can join" : "Closed";
  $("#run-status").className = "pill " + (open ? "open" : "");
  $("#run-toggle").textContent = open ? "Close session" : "Reopen session";
  const people = s.type === "poll" ? new Set(cur.responses.map((r) => r.pid).filter(Boolean)).size : cur.responses.length;
  $("#run-count").textContent = `${people} ${s.type === "poll" ? (people === 1 ? "participant" : "participants") : (people === 1 ? "response" : "responses")}`;
  $("#run-reveal").hidden = s.type !== "quiz";
  $("#run-reveal").textContent = s.revealed ? "Answers revealed ✓" : "Reveal answers to students";
  $("#run-reveal").disabled = !!s.revealed;

  const box = $("#run-results");
  if (s.type === "poll") {
    $("#run-pollnav").hidden = false;
    const i = Math.min(s.currentQ || 0, s.questions.length - 1);
    $("#poll-pos").textContent = `Question ${i + 1} of ${s.questions.length}`;
    $("#poll-prev").disabled = i === 0;
    $("#poll-next").disabled = i >= s.questions.length - 1;
    const q = s.questions[i];
    box.innerHTML = `<div class="res-card present"><h2>${esc(q.text)}</h2>${summaryHTML(q, cur.responses)}</div>`;
    return;
  }
  $("#run-pollnav").hidden = true;
  let top = "";
  if (s.type === "quiz" && cur.key && cur.responses.length) {
    const scores = cur.responses.map((r) => score(s, r, cur.key));
    const total = scores[0].total;
    const avg = scores.reduce((a, b) => a + b.score, 0) / scores.length;
    const dist = Array.from({ length: total + 1 }, (_, k) => scores.filter((x) => x.score === k).length);
    const max = Math.max(1, ...dist);
    top = `<div class="res-card"><h2>Class score</h2>
      <div class="avg"><span class="avg-num">${avg.toFixed(1)}</span> average out of ${total} (${Math.round((avg / total) * 100)}%)</div>
      ${dist.map((c, k) => `<div class="bar-row"><div class="bar-label">${k}/${total}</div><div class="bar-track"><div class="bar-fill" style="width:${(c / max) * 100}%"></div></div><div class="bar-num">${c}</div></div>`).reverse().join("")}
    </div>`;
  }
  box.innerHTML = top + s.questions.map((q, i) => `<div class="res-card"><h3>Q${i + 1}. ${esc(q.text)}</h3>${summaryHTML(q, cur.responses, cur.key)}</div>`).join("");
}

$("#run-back").onclick = loadHome;
$("#run-toggle").onclick = () => {
  const s = cur.session; if (!s) return;
  S.updateSession(s.id, { status: s.status === "open" ? "closed" : "open" });
};
$("#run-reveal").onclick = () => {
  const s = cur.session; if (!s || !cur.key) return;
  S.updateSession(s.id, { revealed: cur.key });
};
$("#poll-prev").onclick = () => { const s = cur.session; S.updateSession(s.id, { currentQ: Math.max(0, (s.currentQ || 0) - 1) }); };
$("#poll-next").onclick = () => { const s = cur.session; S.updateSession(s.id, { currentQ: Math.min(s.questions.length - 1, (s.currentQ || 0) + 1) }); };
$("#run-full").onclick = () => {
  const el = $("#v-run");
  if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.().catch(() => {});
};

$("#run-csv").onclick = () => {
  const s = cur.session; if (!s) return;
  const rs = cur.responses.slice().sort((a, b) => a.createdAt - b.createdAt);
  const fmt = (q, v) => (q.kind === "mcq" ? q.options[Number(v)] ?? "" : v ?? "");
  let rows;
  if (s.type === "poll") {
    rows = [["Question no.", "Question", "Answer", "Time"]];
    s.questions.forEach((q, i) => rs.filter((r) => r.qid === q.id).forEach((r) => rows.push([i + 1, q.text, fmt(q, r.value), fmtTime(r.createdAt)])));
  } else {
    const head = ["Response no.", "Time", ...s.questions.map((q, i) => `Q${i + 1}. ${q.text}`)];
    if (s.type === "quiz") head.push(...s.questions.map((q, i) => `Q${i + 1} correct?`), "Score", "Out of");
    rows = [head];
    rs.forEach((r, n) => {
      const row = [n + 1, fmtTime(r.createdAt), ...s.questions.map((q) => fmt(q, r.answers?.[q.id]))];
      if (s.type === "quiz") {
        row.push(...s.questions.map((q) => (cur.key ? (Number(r.answers?.[q.id]) === cur.key[q.id] ? "Yes" : "No") : "")));
        const sc = score(s, r, cur.key); row.push(sc.score, sc.total);
      }
      rows.push(row);
    });
    // summary block
    rows.push([], ["Summary"]);
    s.questions.forEach((q, i) => {
      const vals = answersFor(q, rs);
      if (q.kind === "rating") {
        const nums = vals.map(Number).filter(Boolean);
        rows.push([`Q${i + 1}`, q.text, "Average rating", nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : ""]);
      } else if (q.kind === "mcq") {
        q.options.forEach((o, j) => rows.push([`Q${i + 1}`, q.text, o, vals.filter((v) => Number(v) === j).length]));
      }
    });
  }
  const safe = s.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "session";
  downloadCSV(`${safe}_${s.id}.csv`, rows);
};
