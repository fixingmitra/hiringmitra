import React, { useState } from "react";
import {
  B,
  Field,
  Notice,
  useData,
  useApp,
  api,
  save,
  when,
  money,
} from "./shared";
import { Card } from "./directory";
export function Account() {
  const { me: u, data, go, run, refresh, report, act, open, mutate } = useApp(),
    p = u.p;
  const [preview, set] = useState(false);
  const available =
    p?.visible && Date.now() - Date.parse(u.confirmed) < 604800000;
  return (
    <div className="stack">
      <div className="panel stack">
        <div className="eyebrow">
          {u.role} · {u.email}
        </div>
        <h2>{p ? "Hi, " + p.name : "Your workspace"}</h2>
        {(u.hidden || u.suspended) && (
          <p>Account restricted. Submit an appeal below.</p>
        )}
        {!u.suspended && u.role !== "admin" && (
          <div className="row">
            <B onClick={() => go("Edit")}>
              {p ? "Edit profile" : "Finish profile"}
            </B>
            {p && (
              <B kind="secondary" onClick={() => go("Live Hiring")}>
                Live Hiring
              </B>
            )}
          </div>
        )}
        {p && u.role === "seeker" && !u.suspended && (
          <>
            <div className="row">
              <span className={"status " + (available ? "" : "off")}>
                {available
                  ? "Available until " +
                    when(Date.parse(u.confirmed) + 604800000)
                  : "Paused"}
              </span>
              <B onClick={() => mutate("/confirm", { visible: !available })}>
                {available ? "Pause" : "Confirm for 7 days"}
              </B>
              {available && (
                <B
                  kind="secondary"
                  onClick={() => mutate("/confirm", { visible: true })}
                >
                  Confirm for 7 days
                </B>
              )}
              <B kind="secondary" onClick={() => set(!preview)}>
                Toggle public preview
              </B>
            </div>
            {preview && (
              <Card
                preview
                detail
                p={{
                  ...p,
                  confirmed: u.confirmed,
                  resume: p.share && u.resume,
                  id: u._id,
                  video: p.intro && u.video && available && !u.hidden,
                }}
              />
            )}
            <h3>Sharing preferences</h3>
            {Object.entries({
              contact: "Phone for recruiters",
              share: "Résumé for recruiters and approved ZIPs",
              intro: "Public video",
            }).map(([k, v]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={p[k]}
                  onChange={() => mutate("/me", { ...p, [k]: !p[k] }, "PUT")}
                />{" "}
                {v}
              </label>
            ))}
            {["resume", "video"].map((k) => (
              <div className="row" key={k}>
                <label className="field grow">
                  {k === "resume"
                    ? "Résumé · PDF, DOC, DOCX or TXT up to 10 MB"
                    : "Video · 20–30 seconds, MP4 or WebM up to 30 MB"}{" "}
                  {u[k] ? "· Uploaded" : ""}
                  <input
                    type="file"
                    accept={
                      k === "resume" ? ".pdf,.doc,.docx,.txt" : ".mp4,.webm"
                    }
                    onChange={(e) => {
                      if (!e.target.files.length) return;
                      const f = new FormData();
                      f.append("file", e.target.files[0]);
                      mutate("/media/" + k, f, "PUT");
                      e.target.value = "";
                    }}
                  />
                </label>
                {u[k] && (
                  <B
                    kind="secondary"
                    onClick={() => run(() => api("/media/" + k))}
                  >
                    Download mine
                  </B>
                )}
                {u[k] && (
                  <B
                    kind="secondary"
                    onClick={() => mutate("/media/" + k, undefined, "DELETE")}
                  >
                    Remove
                  </B>
                )}
              </div>
            ))}
          </>
        )}
      </div>
      <section className="panel stack">
        <h3>Recent activity</h3>
        <div className="row">
          {data.stats.map((m) => (
            <span className="tag" key={m._id}>
              {
                {
                  contact: "Recruiters who unlocked your number",
                  view: "Profile views",
                  download: "Individual downloads",
                  unlock: "Live contact unlocks",
                }[m._id]
              }{" "}
              · {m.count}
            </span>
          ))}
        </div>
        {!data.events.length && <p>No activity yet.</p>}
        {data.events.map((e) => {
          const target = e.actor === u._id ? e.subject : e.actor;
          return (
            <div className="row line" key={e._id}>
              <span className="grow">
                {e.action} · {e.info?.company} {when(e.updatedAt)}
              </span>
              {u.role === "recruiter" &&
                ["contact", "download"].includes(e.action) && (
                  <B kind="secondary" onClick={() => open(target)}>
                    View candidate
                  </B>
                )}
              {target && target !== u._id && e.action !== "view" && (
                <button onClick={() => report(target)}>Report or block</button>
              )}
            </div>
          );
        })}
      </section>
      <section className="panel stack">
        <h3>Account & privacy</h3>
        {data.needsPassword && !u.suspended && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              mutate("/auth/set-password", {
                password: new FormData(e.currentTarget).get("password"),
              });
            }}
          >
            <p>Email codes are paused. Set a password before logging out.</p>
            <Field
              name="password"
              label="New password"
              type="password"
              autoComplete="new-password"
              required
              minLength={15}
              maxLength={128}
              placeholder="At least 15 characters"
            />
            <B type="submit">Set password</B>
          </form>
        )}
        {u.blocked.map((id) => (
          <button
            key={id}
            onClick={() => mutate("/blocks/" + id, undefined, "DELETE")}
          >
            Unblock account …{id.slice(-6)}
          </button>
        ))}
        {data.reports.map((r) => (
          <p key={r._id}>
            {r.reason} · {r.resolution || "Pending review"}
          </p>
        ))}
        <div className="row">
          <B kind="secondary" onClick={() => report(u._id)}>
            Request review or appeal
          </B>
          <B
            kind="secondary"
            onClick={() =>
              save(
                new Blob([JSON.stringify(u, null, 2)], {
                  type: "application/json",
                }),
                "profile.json",
              )
            }
          >
            Export profile
          </B>
          <B
            kind="danger"
            onClick={() =>
              confirm("Permanently delete your account and uploads?") &&
              run(async () => {
                await api("/me", undefined, "DELETE");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("intent");
                location.replace("/");
              })
            }
          >
            Delete account
          </B>
        </div>
      </section>
    </div>
  );
}
export function Live() {
  const { go, recruiter, mutate, act, report } = useApp(),
    { data, error } = useData("/live");
  if (!data) return <Notice error={error} />;
  const current = data.some((l) => ["active", "paused"].includes(l.state));
  return (
    <div className="stack">
      <h2>Live Hiring</h2>
      <p>
        {recruiter
          ? "Get calls from matching seekers for up to 24 hours. Slots count unique phone disclosures, not calls."
          : "Your availability, roles, skills, salary, experience and work preferences determine matches."}
      </p>
      {recruiter && !current && (
        <B onClick={() => go("Start")}>Start live hiring</B>
      )}
      {!data.length && (
        <div className="empty">
          No {recruiter ? "sessions" : "matching sessions"} yet.
        </div>
      )}
      {data.map(({ p, id, state, left, until, owner }) => (
        <div key={id} className="panel stack">
          <div className="eyebrow">
            {state} · {left} slots left
          </div>
          <h3>
            {p.designation} · {p.company}
          </h3>
          <p>
            {p.name} · {p.mode} · {p.city} · {p.from}–{p.to} years
          </p>
          <strong>
            {money(p.min)} – {money(p.max)} / month
          </strong>
          <p>{p.skills.join(" · ")}</p>
          <small>Ends {when(until)}</small>
          <div className="row">
            {recruiter ? (
              ["active", "paused"].includes(state) &&
              [state === "active" ? "paused" : "active", "closed"].map(
                (next) => (
                  <B
                    key={next}
                    onClick={() =>
                      mutate("/live/" + id, { state: next }, "PATCH")
                    }
                  >
                    {next === "closed"
                      ? "Close"
                      : next === "active"
                        ? "Resume"
                        : "Pause"}
                  </B>
                ),
              )
            ) : (
              <>
                <B onClick={() => act("unlock", id)}>Reveal phone</B>
                <button onClick={() => report(owner)}>Report or block</button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
export function Bulk() {
  const {
    selected,
    select,
    data: { promos, limit },
    go,
    run,
    mutate,
    refresh,
    notify,
  } = useApp();
  const post =
    "Hiring Mitra lets job seekers share their availability and lets recruiters find talent directly, free of charge. " +
    location.origin;
  return (
    <div className="stack narrow">
      <h2>Bulk résumés</h2>
      <p>
        Selected {selected.length} of {limit}. Each approval unlocks one ZIP.
        Individual downloads are always free.
      </p>
      <div className="row">
        {selected.map((v) => (
          <button className="chip" key={v} onClick={() => select([v])}>
            …{v.slice(-6)} ×
          </button>
        ))}
        <B kind="secondary" onClick={() => go("Discover")}>
          Choose candidates
        </B>
      </div>
      {promos.map((p) => (
        <div key={p._id} className="panel stack">
          <strong>
            {p.channel} · {p.state}
          </strong>
          <small>
            {when(p.createdAt)} · Expires {when(p.expires)}
          </small>
          <p>{p.reason}</p>
          {p.state === "pending" && (
            <B
              onClick={() =>
                mutate("/promotions/" + p._id, undefined, "DELETE")
              }
            >
              Withdraw
            </B>
          )}
          {p.state === "approved" && (
            <B
              disabled={!selected.length}
              onClick={() =>
                run(async () => {
                  const skipped = await api("/bulk/" + p._id, {
                    ids: selected,
                  });
                  select(selected);
                  await refresh();
                  notify(
                    skipped
                      ? "Unavailable profiles omitted: " + skipped
                      : "ZIP prepared",
                  );
                })
              }
            >
              Download ZIP
            </B>
          )}
        </div>
      ))}
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          run(async () => {
            await api("/promotions", {
              ...Object.fromEntries(new FormData(form)),
              consent: true,
            });
            form.reset();
            await refresh();
          }, "Submitted for review");
        }}
      >
        <h3>Share Hiring Mitra</h3>
        <p>{post}</p>
        <div className="row">
          {[post, location.origin].map((v, i) => (
            <B
              key={i}
              kind="secondary"
              onClick={() =>
                run(() => navigator.clipboard.writeText(v), "Copied")
              }
            >
              Copy {i ? "link" : "post"}
            </B>
          ))}
        </div>
        <Field
          name="channel"
          label="Where did you share?"
          options={["LinkedIn", "Company careers page", "WhatsApp community"]}
        />
        <label className="field">
          Public post link or private evidence description
          <textarea name="evidence" minLength={10} required />
        </label>
        <label>
          <input type="checkbox" required /> I had permission to share. My post
          is truthful, contains no candidate data and is not spam.
        </label>
        <B type="submit">Request review</B>
      </form>
    </div>
  );
}
export function Admin() {
  const {
    data: { tags },
    mutate,
  } = useApp();
  const [q, Q] = useState(""),
    [page, P] = useState(1),
    [tab, T] = useState("users");
  const { data: d, error } = useData(
    "/admin?" + new URLSearchParams({ page, q }),
  );
  const command = (action, target) => {
    if (action === "delete" && !confirm("Permanently erase this account?"))
      return;
    const reason = prompt("Review reason");
    if (reason?.trim()) mutate("/admin", { target, action, reason });
  };
  const buttons = (item, actions) =>
    actions.map((a) => (
      <B key={a} kind="secondary" onClick={() => command(a, item._id)}>
        {a}
      </B>
    ));
  return (
    <div className="stack">
      <h2>Administration</h2>
      <div className="chips">
        {[
          "users",
          "inbox",
          "promos",
          "reports",
          "sessions",
          "events",
          "taxonomy",
        ].map((k) => (
          <button
            key={k}
            className={"chip " + (tab === k ? "selected" : "")}
            onClick={() => {
              T(k);
              P(1);
            }}
          >
            {k}
          </button>
        ))}
      </div>
      {tab === "users" && (
        <Field
          label="Find by email, name or ID"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            P(1);
          }}
        />
      )}
      {tab === "taxonomy" ? (
        <>
          <form
            className="panel stack"
            onSubmit={(e) => {
              e.preventDefault();
              mutate("/admin", {
                action: "add",
                ...Object.fromEntries(new FormData(e.target)),
              });
            }}
          >
            <Field
              label="Category"
              name="kind"
              options={["designation", "skills", "city"]}
            />
            <Field label="Suggestion" name="value" required />
            <B type="submit">Add suggestion</B>
          </form>
          {tags.map((t) => (
            <div key={t._id}>
              {t.kind} · {t.value} {buttons(t, ["remove"])}
            </div>
          ))}
        </>
      ) : !d ? (
        <Notice error={error} />
      ) : (
        <>
          {tab === "events" && (
            <div className="row">
              {d.metrics.map((m) => (
                <span className="tag" key={m._id}>
                  {m._id} · {m.count}
                </span>
              ))}
            </div>
          )}
          {!d[tab].length && <p>No records here.</p>}
          {d[tab].map((i) => (
            <div className="panel stack" key={i._id}>
              <small>
                {i._id} · {when(i.createdAt)}
              </small>
              {tab === "inbox" ? (
                <>
                  <strong>{i.name}</strong>
                  <p className="lines">{i.message}</p>
                  <div className="row">
                    <a
                      className="btn secondary"
                      href={
                        "mailto:" +
                        encodeURIComponent(i.email).replace("%40", "@")
                      }
                    >
                      {i.email}
                    </a>
                    {i.handled ? (
                      <span className="status">Handled</span>
                    ) : (
                      <B
                        onClick={() =>
                          mutate("/admin", { action: "handled", target: i._id })
                        }
                      >
                        Mark handled
                      </B>
                    )}
                  </div>
                </>
              ) : tab === "users" ? (
                <>
                  <strong>
                    {i.p?.name} · {i.email} · {i.role}{" "}
                    {i.suspended && "Suspended"} {i.hidden && "Hidden"}
                  </strong>
                  <div className="row">
                    {i.role !== "admin" &&
                      buttons(i, [
                        i.suspended ? "restore" : "suspend",
                        i.hidden ? "show" : "hide",
                        "delete",
                      ])}
                  </div>
                </>
              ) : tab === "promos" ? (
                <>
                  <strong>
                    {i.channel} · {i.state} · {i.owner}
                  </strong>
                  <p>{i.evidence}</p>
                  <p>{i.reason}</p>
                  {i.reviewer && (
                    <small>
                      Reviewed by {i.reviewer} · {when(i.updatedAt)}
                    </small>
                  )}
                  <div className="row">
                    {buttons(
                      i,
                      i.state === "pending"
                        ? ["approved", "rejected"]
                        : i.state === "approved"
                          ? ["revoked"]
                          : [],
                    )}
                  </div>
                </>
              ) : tab === "reports" ? (
                <>
                  <p>
                    {i.actor} reported {i.subject}
                  </p>
                  <p>{i.reason}</p>
                  {i.resolution || buttons(i, ["resolve"])}
                </>
              ) : tab === "sessions" ? (
                <>
                  <p>
                    {i.p.company} · {i.owner} ·{" "}
                    {Date.parse(i.until) < Date.now() ? "expired" : i.state} ·{" "}
                    {i.count}/{i.p.cap}
                  </p>
                  {i.state !== "closed" && buttons(i, ["close"])}
                </>
              ) : (
                <>
                  <strong>
                    {i.action} · {i.actor} → {i.subject}
                  </strong>
                  <small>{JSON.stringify(i.info)}</small>
                </>
              )}
            </div>
          ))}
          <div className="row">
            {page > 1 && <B onClick={() => P(page - 1)}>Previous</B>}
            {d[tab].length === 50 && <B onClick={() => P(page + 1)}>Next</B>}
          </div>
        </>
      )}
    </div>
  );
}
