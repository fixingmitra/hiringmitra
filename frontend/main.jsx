import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Guide } from "./guides";
import { api, Context, B, Policy, Notice } from "./shared";
import { Directory, Card, Hero } from "./directory";
import { Login, Editor } from "./forms";
import { Admin, Bulk, Live, Account } from "./workspaces";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import { Header, Footer, About, Contact } from "./site";
function App() {
  const [data, D] = useState(null),
    [page, setPage] = useState("Discover"),
    [error, E] = useState(""),
    [busy, L] = useState(false),
    [version, V] = useState(0),
    [toast, T] = useState(""),
    [dialog, M] = useState(null),
    [selected, X] = useState([]),
    [filters, setFilters] = useState({});
  const timer = useRef(),
    modal = useRef();
  const me = data?.me,
    recruiter = me?.role === "recruiter" && me.p && !me.suspended;
  function notify(text) {
    T(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(""), 5500);
  }
  function go(next) {
    M(null);
    setPage(next);
    if (next === "Shortlist" || page === "Shortlist") setFilters({});
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function run(task, msg) {
    L(true);
    try {
      await task();
      if (msg) notify(msg);
    } catch (e) {
      notify(e.message);
    } finally {
      L(false);
    }
  }
  async function refresh(resume = false) {
    const d = await api("/me");
    D(d);
    V((n) => n + 1);
    if (resume && d.me) {
      const u = d.me;
      if (!u.p && u.role !== "admin" && !u.suspended) return go("Edit");
      go(u.role === "admin" ? "Admin" : "Account");
      const intent = sessionStorage.intent;
      sessionStorage.removeItem("intent");
      if (intent && u.role === "recruiter" && !u.suspended)
        await perform(...JSON.parse(intent));
    }
  }
  useEffect(() => {
    refresh(!!sessionStorage.intent).catch((e) => E(e.message));
  }, []);
  useEffect(() => {
    if (dialog) modal.current?.showModal();
    else modal.current?.close();
  }, [dialog]);
  const mutate = (path, body, method) =>
    run(async () => {
      await api(path, body, method);
      await refresh();
      M(null);
    }, "Updated");
  async function perform(action, id) {
    if (action === "save") {
      await api("/save/" + id, {});
      await refresh();
      notify("Shortlist updated");
    } else if (action === "resume") {
      const ticket = await api("/resume/" + id, {});
      await api(ticket.path);
      notify("Download started");
    } else {
      const result = await api(
        action === "unlock" ? "/live/" + id + "/unlock" : "/contact/" + id,
        {},
      );
      M({ phone: result.phone });
      await refresh();
    }
  }
  function act(action, id) {
    if (!me || !me.p) {
      sessionStorage.intent = JSON.stringify([action, id]);
      go(me ? "Edit" : "Login");
      return;
    }
    run(() => perform(action, id));
  }
  function select(ids) {
    const updated = ids.every((v) => selected.includes(v))
      ? selected.filter((v) => !ids.includes(v))
      : [...new Set([...selected, ...ids])];
    if (updated.length > data.limit)
      return notify("Select up to " + data.limit + " résumés");
    X(updated);
  }
  const open = (id) =>
    run(async () => M({ profile: await api("/candidates/" + id) }));
  const report = (subject) => M({ subject });
  const logout = () =>
    run(async () => {
      if (
        data.needsPassword &&
        !me.suspended &&
        !confirm(
          "You have no password yet. Sign out anyway? Choose Cancel to set one in Account.",
        )
      ) {
        go("Account");
        return;
      }
      await api("/auth/logout", {});
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("intent");
      location.replace("/");
    });

  return (
    <Context.Provider
      value={{
        me,
        data,
        go,
        refresh,
        run,
        mutate,
        act,
        notify,
        open,
        report,
        select,
        selected,
        recruiter,
        version,
        filters,
        setFilters,
      }}
    >
      <Header page={page} logout={logout} />
      <main className="wrap" aria-busy={busy}>
        {page === "About Us" ? (
          <About />
        ) : page === "Contact Us" ? (
          <Contact />
        ) : page === "Privacy & terms" ? (
          <section className="panel narrow stack">
            <Policy />
          </section>
        ) : !data ? (
          <>
            <Hero />
            <Notice error={error} />
          </>
        ) : page === "Login" ? (
          <Login />
        ) : page === "Edit" ? (
          <Editor />
        ) : page === "Start" ? (
          <Editor live />
        ) : page === "Account" ? (
          <Account />
        ) : page === "Admin" ? (
          <Admin />
        ) : page === "Live Hiring" ? (
          <Live />
        ) : page === "Bulk résumés" ? (
          <Bulk />
        ) : page === "How it works" ? (
          <Guide />
        ) : (
          <Directory key={page} saved={page === "Shortlist"} />
        )}
      </main>
      <Footer />
      <dialog
        ref={modal}
        onCancel={() => M(null)}
        onClick={(e) => {
          if (e.target === modal.current) M(null);
        }}
      >
        <div className="stack">
          <button className="closeDialog" onClick={() => M(null)}>
            Close ×
          </button>
          {dialog?.profile && <Card p={dialog.profile} detail />}
          {dialog?.phone && (
            <>
              <h2>Contact directly</h2>
              <a className="btn" href={"tel:" + dialog.phone}>
                {dialog.phone}
              </a>
              <p>For relevant recruitment calls only.</p>
            </>
          )}
          {dialog?.subject && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.target);
                mutate("/reports", {
                  subject: dialog.subject,
                  reason: f.get("reason"),
                  block: f.has("block"),
                });
              }}
            >
              <h2>Request review</h2>
              <label className="field">
                What happened?
                <textarea required minLength={3} name="reason" />
              </label>
              {dialog.subject !== me?._id && (
                <label>
                  <input type="checkbox" name="block" /> Block this account
                </label>
              )}
              <B type="submit">Send to moderation</B>
            </form>
          )}
          {toast && <p role="status">{toast}</p>}
          {busy && <progress />}
        </div>
      </dialog>
      {busy && (
        <div className="loading" role="status">
          Working…
        </div>
      )}
      {toast && !dialog && (
        <div className="message" role="status">
          {toast}
        </div>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
