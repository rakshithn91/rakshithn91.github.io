import { store, DEMO, cleanCode } from "./live-store.js";
import { esc, $, TYPE_LABEL, score } from "./live-ui.js";

const views = ["join", "answer", "msg"];
const show = (v) => views.forEach((x) => ($("#v-" + x).hidden = x !== v));

const ls = {
  get: (k) => { try { return JSON.parse(localStorage.getItem("live:" + k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem("live:" + k, JSON.stringify(v)); } catch {} },
};
// Random id per device, used only to count poll participants (not linked to a person).
let pid = ls.get("pid");
if (!pid) { pid = Math.random().toString(36).slice(2, 12); ls.set("pid", pid); }

let S = null, unsub = null, session = null;

(async function init() {
  if (DEMO) $("#demo-banner").hidden = false;
  S = await store();
  const code = cleanCode(new URLSearchParams(location.search).get("code"));
  if (code.length === 6) join(code); else show("join");
})();

$("#join-form").onsubmit = (e) => {
  e.preventDefault();
  const code = cleanCode($("#join-code").value);
  if (code.length !== 6) { $("#join-msg").textContent = "The code has 6 letters/numbers."; return; }
  join(code);
};

function message(icon, title, text, extra = "") {
  $("#m-icon").textContent = icon; $("#m-title").textContent = title; $("#m-text").textContent = text;
  $("#m-extra").innerHTML = extra; show("msg");
}

async function join(code) {
  $("#join-msg").textContent = "";
  let s;
  try { s = await S.getSession(code); } catch (e) { $("#join-msg").textContent = "Could not connect. Check your internet and try again."; show("join"); return; }
  if (!s) { $("#join-msg").textContent = "No session found with that code. Check it and try again."; show("join"); return; }
  history.replaceState(null, "", location.pathname + "?code=" + code);
  if (unsub) unsub();
  unsub = S.watchSession(code, (sess) => { session = sess; route(); });
}

// Decide what to show whenever the session changes (opened, closed, next poll question, answers revealed).
function route() {
  const s = session;
  if (!s) return message("!", "Session ended", "This session is no longer available.");
  const done = ls.get("done:" + s.id);

  if (s.type === "poll") {
    if (s.status !== "open") return message("✓", "Poll closed", "Thanks for taking part!");
    const i = Math.min(s.currentQ || 0, s.questions.length - 1);
    const q = s.questions[i];
    if (ls.get("poll:" + s.id + ":" + q.id)) return message("✓", "Answer sent", "Wait for the next question on the screen.");
    if (!$("#v-answer").hidden && $("#a-form").dataset.qid === q.id) return; // same question still on screen
    return renderForm(s, [q], `Question ${i + 1} of ${s.questions.length}`);
  }

  if (done) {
    if (s.type === "quiz") return quizDone(s, done);
    return message("✓", "Thank you!", "Your anonymous feedback has been recorded.");
  }
  if (s.status !== "open") return message("🔒", "Session closed", "This session is not accepting responses.");
  if (!$("#v-answer").hidden && $("#a-form").dataset.sid === s.id) return; // don't wipe answers mid-way
  renderForm(s, s.questions, "");
}

function quizDone(s, answers) {
  if (s.revealed) {
    const sc = score(s, { answers }, s.revealed);
    const review = s.questions.map((q, i) => {
      const mine = answers[q.id], right = s.revealed[q.id];
      const ok = Number(mine) === right;
      return `<li class="${ok ? "ok" : "no"}"><strong>Q${i + 1}. ${esc(q.text)}</strong><br>
        ${ok ? "✓" : "✗"} Your answer: ${esc(q.options[mine] ?? "–")}${ok ? "" : `<br>Correct: ${esc(q.options[right])}`}</li>`;
    }).join("");
    return message("🏁", `You scored ${sc.score} / ${sc.total}`, "Here's how you did:", `<ol class="review">${review}</ol>`);
  }
  message("✓", "Submitted!", "Your score will appear here when your teacher reveals the answers. Keep this page open.");
}

function renderForm(s, qs, sub) {
  const isPoll = s.type === "poll";
  $("#a-type").textContent = TYPE_LABEL[s.type] + (sub ? " · " + sub : "");
  $("#a-title").textContent = s.title;
  const f = $("#a-form");
  f.dataset.sid = s.id;
  f.dataset.qid = isPoll ? qs[0].id : "";
  f.innerHTML = qs.map((q, n) => `
    <fieldset class="q-card">
      <legend>${isPoll ? "" : `<span class="q-num">${n + 1}.</span> `}${esc(q.text)}</legend>
      ${q.kind === "mcq" ? q.options.map((o, j) => `
        <label class="choice"><input type="radio" name="${q.id}" value="${j}"><span>${esc(o)}</span></label>`).join("") : ""}
      ${q.kind === "rating" ? `<div class="stars">${[1, 2, 3, 4, 5].map((v) => `
        <label><input type="radio" name="${q.id}" value="${v}"><span title="${v}">★</span></label>`).join("")}</div>
        <div class="star-hint"><span>Poor</span><span>Excellent</span></div>` : ""}
      ${q.kind === "text" ? `<textarea name="${q.id}" maxlength="500" rows="3" placeholder="Type your answer"></textarea>` : ""}
      ${q.kind === "word" ? `<input type="text" name="${q.id}" maxlength="60" placeholder="One or two words">` : ""}
    </fieldset>`).join("") +
    `<p class="err" id="a-msg"></p><button class="btn primary big" type="submit">${isPoll ? "Send" : "Submit"}</button>`;
  show("answer");
}

// Stars: highlight up to the chosen one.
$("#a-form").addEventListener("change", (e) => {
  const box = e.target.closest(".stars"); if (!box) return;
  const v = Number(e.target.value);
  box.querySelectorAll("label").forEach((l, i) => l.classList.toggle("on", i < v));
});

$("#a-form").onsubmit = async (e) => {
  e.preventDefault();
  const s = session; if (!s) return;
  const f = e.target, msg = $("#a-msg"), btn = f.querySelector("button[type=submit]");
  const data = new FormData(f);
  const isPoll = s.type === "poll";
  const qs = isPoll ? [s.questions[Math.min(s.currentQ || 0, s.questions.length - 1)]] : s.questions;
  const answers = {};
  for (const q of qs) {
    let v = data.get(q.id);
    if (v === null || String(v).trim() === "") continue;
    v = q.kind === "mcq" || q.kind === "rating" ? Number(v) : String(v).trim().slice(0, 500);
    answers[q.id] = v;
  }
  if (s.type === "quiz" && Object.keys(answers).length < qs.length) { msg.textContent = "Please answer every question."; return; }
  if (!Object.keys(answers).length) { msg.textContent = "Please answer before sending."; return; }
  btn.disabled = true; msg.textContent = "Sending…";
  try {
    if (isPoll) {
      const q = qs[0];
      await S.addResponse(s.id, { qid: q.id, value: answers[q.id], pid });
      ls.set("poll:" + s.id + ":" + q.id, true);
    } else {
      await S.addResponse(s.id, { answers });
      ls.set("done:" + s.id, answers);
    }
    route();
  } catch (err) {
    msg.textContent = /closed|permission/i.test(err.message) ? "This session has been closed." : "Could not send. Check your internet and try again.";
    btn.disabled = false;
  }
};
