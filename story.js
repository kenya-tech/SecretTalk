import { db, auth } from "./firebase.js";
import { art, extraArt } from "./story-art.js";
import {
  collection, doc, getDoc, setDoc, addDoc, updateDoc, onSnapshot, query, orderBy,
  serverTimestamp, increment, writeBatch, limit
} from "https://www.gstatic.com/firebasejs/12.17.0/firebase-firestore.js";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.17.0/firebase-auth.js";

// No passwords live in this file. Firebase Authentication checks them.
const DOMAIN = "@readers.secrettalk.app";
const RESERVED = ["mauricio", "admin", "administrator", "author"];

const $ = (id) => document.getElementById(id);
const el = (tag, text = "", cls = "") => {
  const node = document.createElement(tag);
  node.textContent = text;           // textContent only: user text is never run as HTML
  if (cls) node.className = cls;
  return node;
};
const when = (t) => t?.toDate ? t.toDate().toLocaleString() : "just now";
const duration = (s) => s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;

let me = null;              // { uid, username, isAdmin }
let chapters = [], meta = {}, index = -1;
let unsubs = [];

const stopListening = () => { unsubs.forEach((u) => u()); unsubs = []; };
const listen = (ref, fn) => unsubs.push(onSnapshot(ref, fn, (e) => console.error(e)));

function show(id) {
  ["gate", "waiting", "book", "admin"].forEach((s) => $(s).hidden = s !== id);
}

/* ---------- count taps on The Story ---------- */
function recordTap() {
  try {
    if (sessionStorage.getItem("storyTap")) return;
    sessionStorage.setItem("storyTap", "1");
  } catch (e) { /* storage blocked: still count it */ }
  let who = "visitor";
  try { who = (localStorage.getItem("username") || "visitor").slice(0, 30); } catch (e) {}
  addDoc(collection(db, "taps"), { who, at: serverTimestamp() }).catch(console.error);
}
recordTap();

/* ---------- join and sign in ---------- */
let adminMode = false;
$("adminToggle").onclick = () => {
  adminMode = !adminMode;
  $("joinBtn").hidden = $("consentRow").hidden = adminMode;
  $("loginBtn").textContent = adminMode ? "Open administration" : "I have an account, sign me in";
  $("adminToggle").textContent = adminMode ? "← Back to readers" : "🔐 Administrator";
  $("gateStatus").textContent = "";
};

function credentials() {
  const username = $("user").value.trim().toLowerCase();
  const password = $("pass").value;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new Error("Username: 3-20 letters, numbers or _");
  if (password.length < 6) throw new Error("Password needs at least 6 characters");
  return { username, email: username + DOMAIN, password };
}

async function attempt(action) {
  const status = $("gateStatus");
  status.textContent = "Please wait…";
  try {
    await action(credentials());
    status.textContent = "";
    $("pass").value = "";
  } catch (e) {
    status.textContent =
      e.code === "auth/email-already-in-use" ? "That username is taken." :
      e.code === "auth/invalid-credential" ? "Wrong username or password." :
      e.code === "auth/operation-not-allowed" ? "Email/Password sign-in is not switched on in Firebase yet." :
      e.message;
  }
}

$("joinBtn").onclick = () => attempt(async ({ username, email, password }) => {
  if (RESERVED.includes(username)) throw new Error("That username is reserved.");
  await createUserWithEmailAndPassword(auth, email, password);
});
$("loginBtn").onclick = () => attempt(({ email, password }) => signInWithEmailAndPassword(auth, email, password));
$("signOutBtn").onclick = async () => { await flushReading(); await signOut(auth); location.reload(); };

onAuthStateChanged(auth, async (user) => {
  stopListening();
  me = null;
  $("signOutBtn").hidden = !user;
  $("whoami").textContent = "";
  if (!user) return show("gate");

  const username = user.email.split("@")[0];
  $("whoami").textContent = username;
  try {
    const isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
    me = { uid: user.uid, username, isAdmin };
    if (isAdmin) return openAdmin();

    if (RESERVED.includes(username)) {
      $("waitText").textContent =
        `Almost there. In Firestore, create a document in "admins" with this ID, then reload: ${user.uid}`;
      return show("waiting");
    }
    const ref = doc(db, "readers", user.uid);
    if (!(await getDoc(ref)).exists()) {
      // new accounts get access at once; the pending fallback covers old Firestore rules
      const join = (status) => setDoc(ref, { username, status, createdAt: serverTimestamp() });
      await join("approved").catch(() => join("pending"));
    }
    let opened = false;
    listen(ref, async (snap) => {
      const status = snap.data()?.status;
      // anyone who asked before access became automatic is let in now
      if (status === "pending") updateDoc(ref, { status: "approved" }).catch(() => {});
      if (status === "approved") {
        if (!opened) { opened = true; await openBook(); watchThread(); }
        return;
      }
      opened = false;
      chapters = [];
      $("page").textContent = "";
      $("waitText").textContent = status === "pending"
        ? "Your request has been sent. This page opens by itself when the author accepts you."
        : "The author has removed your access.";
      show("waiting");
    });
  } catch (e) {
    console.error(e);
    $("waitText").textContent = "Could not connect. Check that the new Firestore rules are published.";
    show("waiting");
  }
});

/* ---------- the book ---------- */
async function openBook() {
  show("book");
  $("chatBox").hidden = me.isAdmin;
  $("backAdmin").hidden = !me.isAdmin;
  $("watermark").textContent = (me.username + "   ").repeat(300);
  listen(query(collection(db, "chapters"), orderBy("order")), (snap) => {
    const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    meta = all.find((c) => c.id === "meta") || {};
    chapters = all.filter((c) => c.id !== "meta");
    buildContents();
    turnTo(Math.min(index, chapters.length - 1), false);
  });
}

function buildContents() {
  $("toc").textContent = "";
  chapters.forEach((c, i) => {
    const item = el("li", `${c.label}: ${c.title}`);
    item.onclick = () => { $("toc").hidden = true; turnTo(i); };
    $("toc").append(item);
  });
}

function turnTo(i, animate = true) {
  flushReading();
  index = Math.max(-1, i);
  const page = $("page");
  page.textContent = "";
  const c = chapters[index];
  if (!c) {
    page.insertAdjacentHTML("beforeend", art("hug"));
    const cover = el("div", "", "cover");
    cover.append(
      el("h2", meta.title || "The story is coming soon"),
      el("p", meta.note || "The author has not published it yet."));
    page.append(cover);
  } else {
    page.append(el("div", c.label, "label"), el("h2", c.title));
    page.insertAdjacentHTML("beforeend", art(c.art));
    c.blocks.forEach((b, n) => {
      page.append(el(b.t === "q" ? "blockquote" : "p", b.text));
      if (extraArt[c.id] && n === c.blocks.length - 4) page.insertAdjacentHTML("beforeend", art(extraArt[c.id]));
    });
  }
  $("prevBtn").disabled = index < 0;
  $("nextBtn").disabled = index >= chapters.length - 1;
  $("pageNo").textContent = index < 0 ? "Cover" : `${index + 1} of ${chapters.length}`;
  if (animate) {
    page.classList.remove("turn");
    void page.offsetWidth;
    page.classList.add("turn");
    page.scrollIntoView({ behavior: "smooth" });
  }
  markPosition();
}
$("prevBtn").onclick = () => turnTo(index - 1);
$("nextBtn").onclick = () => turnTo(index + 1);
$("tocBtn").onclick = () => $("toc").hidden = !$("toc").hidden;
$("backAdmin").onclick = () => show("admin");

/* ---------- reading time ---------- */
let pending = 0, lastActive = Date.now();
const reading = () => me && !me.isAdmin && !$("book").hidden;
["pointerdown", "keydown", "scroll", "touchstart"].forEach((ev) =>
  addEventListener(ev, () => lastActive = Date.now(), { passive: true }));

// count only while the page is on screen and the reader was active in the last 2 minutes
setInterval(() => {
  if (!reading() || document.hidden || Date.now() - lastActive > 120000 || !chapters[index]) return;
  pending += 1;
  if (pending >= 15) flushReading();
}, 1000);

async function flushReading() {
  const c = chapters[index];
  if (!me || me.isAdmin || !c || !pending) return;
  const seconds = pending;
  pending = 0;
  await setDoc(doc(db, "reading", `${me.uid}_${c.id}`), {
    uid: me.uid, username: me.username, chapterId: c.id,
    chapter: `${c.label}: ${c.title}`, seconds: increment(seconds), lastSeen: serverTimestamp()
  }, { merge: true }).catch(console.error);
  markPosition();
}

function markPosition() {
  const c = chapters[index];
  if (!me || me.isAdmin) return;
  updateDoc(doc(db, "readers", me.uid), {
    currentChapter: c ? `${c.label}: ${c.title}` : "Cover", lastSeen: serverTimestamp()
  }).catch(console.error);
}

/* ---------- copy, print and screenshot deterrents ---------- */
const lastAlert = {};
function alertAuthor(type) {
  if (!reading() || Date.now() - (lastAlert[type] || 0) < 5000) return;
  lastAlert[type] = Date.now();
  addDoc(collection(db, "events"), {
    uid: me.uid, username: me.username, type,
    chapter: chapters[index]?.title || "Cover", at: serverTimestamp()
  }).catch(console.error);
}

["copy", "cut"].forEach((ev) => document.addEventListener(ev, (e) => {
  if ($("book").hidden || e.target.tagName === "TEXTAREA") return;
  e.preventDefault();
  alertAuthor("copy attempt");
}));
["contextmenu", "dragstart", "selectstart"].forEach((ev) => $("book").addEventListener(ev, (e) => {
  if (e.target.tagName !== "TEXTAREA") e.preventDefault();
}));
addEventListener("keyup", (e) => { if (e.key === "PrintScreen") alertAuthor("screenshot key"); });
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (k === "p" || k === "s") && !$("book").hidden) {
    e.preventDefault();
    alertAuthor(k === "p" ? "print attempt" : "save attempt");
  }
  if (e.metaKey && e.shiftKey && ["3", "4", "5", "s"].includes(k)) alertAuthor("screenshot key");
});
addEventListener("beforeprint", () => alertAuthor("print attempt"));
addEventListener("blur", () => { if (!me?.isAdmin) document.body.classList.add("shield"); });
addEventListener("focus", () => document.body.classList.remove("shield"));
document.addEventListener("visibilitychange", () => { if (document.hidden) flushReading(); });

/* ---------- private chat ---------- */
const messagesOf = (uid) => collection(db, "threads", uid, "messages");

function renderThread(box, snap, mineIs) {
  box.textContent = "";
  snap.docs.forEach((d) => {
    const m = d.data();
    const bubble = el("div", m.text, "msg" + (m.from === mineIs ? " mine" : ""));
    bubble.append(el("small", `${m.from === "admin" ? "Author" : "Reader"} · ${m.chapter || ""} · ${when(m.at)}`));
    box.append(bubble);
  });
  box.scrollTop = box.scrollHeight;
}

function watchThread() {
  listen(query(messagesOf(me.uid), orderBy("at")), (snap) => renderThread($("chatLog"), snap, "reader"));
}

async function send(box, uid, from, chapter) {
  const text = box.value.trim();
  if (!text) return;
  box.value = "";
  try {
    await addDoc(messagesOf(uid), { text, from, chapter, at: serverTimestamp() });
    await updateDoc(doc(db, "readers", uid),
      from === "reader" ? { lastMessageAt: serverTimestamp() } : { adminSeenAt: serverTimestamp() });
  } catch (e) {
    console.error(e);
    box.value = text;
    alert("Message not sent. Please try again.");
  }
}
$("chatSend").onclick = () => send($("chatText"), me.uid, "reader", chapters[index]?.title || "Cover");

/* ---------- administration ---------- */
let openThread = null, threadUnsub = null;

document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () =>
  document.querySelectorAll(".tab").forEach((t) => t.hidden = t.id !== "tab-" + b.dataset.tab));

function row(text, ...buttons) {
  const r = el("div", "", "row");
  r.append(el("span", text), ...buttons);
  return r;
}
function button(label, action) {
  const b = el("button", label, "mini");
  b.onclick = () => action().catch((e) => alert(e.message));
  return b;
}
const fill = (box, nodes, empty) => { box.textContent = ""; box.append(...(nodes.length ? nodes : [el("p", empty)])); };
const setStatus = (uid, status) => updateDoc(doc(db, "readers", uid), { status });

function openAdmin() {
  show("admin");
  listen(collection(db, "readers"), (snap) => {
    const readers = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    readers.sort((a, b) => (a.status === "pending" ? -1 : 1) - (b.status === "pending" ? -1 : 1));
    $("sJoined").textContent = readers.filter((r) => r.status === "approved").length;
    $("sPending").textContent = readers.filter((r) => r.status === "pending").length;

    fill($("tab-readers"), readers.map((r) => {
      const actions = [];
      if (r.status !== "approved") actions.push(button(r.status === "pending" ? "Accept" : "Restore", () => setStatus(r.uid, "approved")));
      if (r.status !== "rejected") actions.push(button("Remove",
        () => setStatus(r.uid, "rejected")));
      return row(`${r.username} · ${r.status === "rejected" ? "removed" : r.status}` +
        (r.lastSeen ? ` · on ${r.currentChapter}, ${when(r.lastSeen)}` : ""), ...actions);
    }), "Nobody has joined yet.");

    fill($("threadList"), readers.filter((r) => r.status === "approved").map((r) => {
      const unread = r.lastMessageAt && (!r.adminSeenAt || r.lastMessageAt.seconds > r.adminSeenAt.seconds);
      const line = row(`${unread ? "🔴 " : ""}${r.username}`);
      line.classList.add("click");
      line.onclick = () => showThread(r);
      return line;
    }), "No approved readers yet.");
  });

  listen(collection(db, "reading"), (snap) => {
    const rows = snap.docs.map((d) => d.data())
      .sort((a, b) => (b.lastSeen?.seconds || 0) - (a.lastSeen?.seconds || 0))
      .map((r) => row(`${r.username} · ${r.chapter} · ${duration(r.seconds)} · last ${when(r.lastSeen)}`));
    fill($("tab-activity"), rows, "Nobody has read a chapter yet.");
  });

  listen(query(collection(db, "events"), orderBy("at", "desc"), limit(200)), (snap) => {
    $("sAlerts").textContent = snap.size;
    fill($("tab-alerts"), snap.docs.map((d) => d.data())
      .map((e) => row(`⚠️ ${e.username} · ${e.type} · ${e.chapter} · ${when(e.at)}`)), "No alerts.");
  });

  listen(query(collection(db, "taps"), orderBy("at", "desc"), limit(500)), (snap) => {
    $("sTaps").textContent = snap.size;
    fill($("tab-taps"), snap.docs.map((d) => d.data())
      .map((t) => row(`${t.who} · ${when(t.at)}`)), "No taps yet.");
  });
}

function showThread(reader) {
  openThread = reader;
  if (threadUnsub) threadUnsub();
  $("threadView").hidden = false;
  $("threadName").textContent = "Chat with " + reader.username;
  threadUnsub = onSnapshot(query(messagesOf(reader.uid), orderBy("at")),
    (snap) => renderThread($("adminLog"), snap, "admin"));
  unsubs.push(threadUnsub);
  updateDoc(doc(db, "readers", reader.uid), { adminSeenAt: serverTimestamp() }).catch(console.error);
}
$("adminSend").onclick = () => openThread && send($("adminText"), openThread.uid, "admin", "Reply");

let previewing = false;
$("previewBtn").onclick = () => {
  index = -1;
  if (previewing) { turnTo(-1); return show("book"); }
  previewing = true;
  openBook();
};

$("storyFile").onchange = async (e) => {
  const status = $("uploadStatus");
  try {
    const story = JSON.parse(await e.target.files[0].text());
    const batch = writeBatch(db);
    batch.set(doc(db, "chapters", "meta"), { order: -1, title: story.title, note: story.note });
    story.chapters.forEach(({ id, ...chapter }) => batch.set(doc(db, "chapters", id), chapter));
    await batch.commit();
    status.textContent = `Published ${story.chapters.length} chapters ✅`;
  } catch (err) {
    status.textContent = "Upload failed: " + err.message;
  }
};
