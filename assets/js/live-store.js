// Data layer for live sessions.
// Uses Firebase (Firestore + Google sign-in) when configured, otherwise a
// browser-only demo store with the same functions, so the pages can be tried
// without any setup.

const CFG = window.LIVE_CONFIG || { firebase: {} };
export const DEMO = !CFG.firebase || !CFG.firebase.apiKey;
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";

// Codes avoid look-alike characters (0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newCode() {
  let c = "";
  for (let i = 0; i < 6; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return c;
}
export function cleanCode(s) {
  return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

let impl = null;
export async function store() {
  if (!impl) impl = DEMO ? demoStore() : await firebaseStore();
  return impl;
}

// ---------------------------------------------------------------- Firebase
async function firebaseStore() {
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(FB + "firebase-app.js"),
    import(FB + "firebase-firestore.js"),
    import(FB + "firebase-auth.js"),
  ]);
  const app = initializeApp(CFG.firebase);
  const db = fs.getFirestore(app);
  const auth = au.getAuth(app);
  const sRef = (code) => fs.doc(db, "sessions", code);
  const kRef = (code) => fs.doc(db, "sessions", code, "private", "key");
  const rCol = (code) => fs.collection(db, "sessions", code, "responses");
  const toMs = (t) => (t && t.toMillis ? t.toMillis() : t || 0);
  const withId = (d) => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) });

  return {
    demo: false,
    onAuth: (cb) => au.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email, name: u.displayName } : null)),
    signIn: () => au.signInWithPopup(auth, new au.GoogleAuthProvider()),
    signOut: () => au.signOut(auth),

    async createSession(session, answerKey) {
      for (let tries = 0; tries < 5; tries++) {
        const code = newCode();
        const snap = await fs.getDoc(sRef(code));
        if (snap.exists()) continue;
        await fs.setDoc(sRef(code), { ...session, owner: auth.currentUser.uid, status: "open", currentQ: 0, revealed: null, createdAt: fs.serverTimestamp() });
        if (answerKey) await fs.setDoc(kRef(code), { key: answerKey });
        return code;
      }
      throw new Error("Could not create a unique code, please try again.");
    },
    async getSession(code) {
      const s = await fs.getDoc(sRef(code));
      return s.exists() ? withId(s) : null;
    },
    watchSession: (code, cb) => fs.onSnapshot(sRef(code), (s) => cb(s.exists() ? withId(s) : null)),
    updateSession: (code, data) => fs.updateDoc(sRef(code), data),
    async getKey(code) {
      const s = await fs.getDoc(kRef(code));
      return s.exists() ? s.data().key : null;
    },
    async listSessions() {
      const q = fs.query(fs.collection(db, "sessions"), fs.where("owner", "==", auth.currentUser.uid));
      const snap = await fs.getDocs(q);
      return snap.docs.map(withId).sort((a, b) => b.createdAt - a.createdAt);
    },
    async deleteSession(code) {
      const rs = await fs.getDocs(rCol(code));
      for (const d of rs.docs) await fs.deleteDoc(d.ref);
      await fs.deleteDoc(kRef(code)).catch(() => {});
      await fs.deleteDoc(sRef(code));
    },
    addResponse: (code, data) => fs.addDoc(rCol(code), { ...data, createdAt: fs.serverTimestamp() }),
    watchResponses: (code, cb) => fs.onSnapshot(rCol(code), (snap) => cb(snap.docs.map(withId))),
  };
}

// ---------------------------------------------------------------- Demo (this browser only)
function demoStore() {
  const K = "liveDemo:";
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(K + k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch {} fire(k); };
  const subs = {};
  const fire = (k) => (subs[k] || []).forEach((f) => f());
  const sub = (k, f) => { (subs[k] = subs[k] || []).push(f); f(); return () => (subs[k] = subs[k].filter((x) => x !== f)); };
  // keep other tabs of this browser in sync (host tab + student tab)
  addEventListener("storage", (e) => { if (e.key && e.key.startsWith(K)) fire(e.key.slice(K.length)); });
  const user = { uid: "demo", email: "demo@example.com", name: "Demo host" };

  return {
    demo: true,
    onAuth: (cb) => sub("auth", () => cb(read("auth", false) ? user : null)),
    signIn: async () => write("auth", true),
    signOut: async () => write("auth", false),

    async createSession(session, answerKey) {
      const all = read("sessions", {});
      let code = newCode();
      while (all[code]) code = newCode();
      all[code] = { ...session, id: code, owner: "demo", status: "open", currentQ: 0, revealed: null, createdAt: Date.now() };
      write("sessions", all);
      if (answerKey) write("key:" + code, answerKey);
      return code;
    },
    getSession: async (code) => read("sessions", {})[code] || null,
    watchSession: (code, cb) => sub("sessions", () => cb(read("sessions", {})[code] || null)),
    async updateSession(code, data) {
      const all = read("sessions", {});
      if (all[code]) { all[code] = { ...all[code], ...data }; write("sessions", all); }
    },
    getKey: async (code) => read("key:" + code, null),
    listSessions: async () => Object.values(read("sessions", {})).sort((a, b) => b.createdAt - a.createdAt),
    async deleteSession(code) {
      const all = read("sessions", {}); delete all[code]; write("sessions", all);
      write("resp:" + code, []);
    },
    async addResponse(code, data) {
      const s = read("sessions", {})[code];
      if (!s || s.status !== "open") throw new Error("This session is closed.");
      const list = read("resp:" + code, []);
      list.push({ id: String(Date.now()) + Math.random().toString(36).slice(2, 6), ...data, createdAt: Date.now() });
      write("resp:" + code, list);
    },
    watchResponses: (code, cb) => sub("resp:" + code, () => cb(read("resp:" + code, []))),
  };
}
