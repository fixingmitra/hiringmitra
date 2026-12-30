import React, { useState } from "react";
import {
  Search,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  SlidersHorizontal,
  Laptop,
  UsersRound,
  Send,
  ArrowDownUp,
  IndianRupee,
  Phone,
  Bookmark,
  Download,
  MapPin,
  BriefcaseBusiness,
} from "lucide-react";
import { B, Notice, useApp, useData, modes, base, money, when } from "./shared";
import portrait from "./portrait.webp";
export function Hero() {
  const { me, go, recruiter } = useApp();
  return (
    <section className="hero">
      <div className="pitch">
        <div className="eyebrow">
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="3.7"
          >
            <path d="M12 0v24M0 12h24M3.5 3.5l17 17M3.5 20.5l17-17" />
          </svg>{" "}
          Reverse hiring platform
        </div>
        <h1>
          Meet talent.
          <br />
          <em>
            Hire directly.
            <svg
              viewBox="0 0 258 20"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M3 16Q87 -5 253 11Q167 6 47 18"
                stroke="currentColor"
                fill="currentColor"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
          </em>
        </h1>
        <p>
          Discover people ready to work. Compare skills, salary and
          availability, then connect directly for free.
        </p>
        <div className="row">
          <B
            kind="dark"
            onClick={() => {
              document
                .getElementById("search")
                .scrollIntoView({ block: "start" });
              document.getElementById("keyword").focus({ preventScroll: true });
            }}
          >
            Explore talent <ArrowDownRight size={18} />
          </B>
          <B
            kind="secondary"
            onClick={() =>
              go(!me ? "Login" : recruiter ? "Live Hiring" : "Account")
            }
          >
            {!me ? "Get discovered" : recruiter ? "Live Hiring" : "My account"}{" "}
            <ArrowUpRight size={18} />
          </B>
        </div>
      </div>
      <div className="art" aria-hidden="true">
        <div className="sun" />
        <img src={portrait} alt="" fetchPriority="high" />
        <svg
          className="rays"
          viewBox="0 0 90 80"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        >
          <path d="M9 38Q14 21 25 6M26 50Q49 28 72 24M37 67L77 65" />
        </svg>
        <div className="available">
          <i />
          Open to work
        </div>
        <svg
          className="trail"
          viewBox="0 0 136 116"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeDasharray="6 6"
          strokeLinecap="round"
        >
          <path d="M4 102C90 115 117 63 86 51C53 38 35 117 119 9" />
        </svg>
        <div className="plane">
          <Send size="50%" fill="white" strokeWidth={1.6} />
        </div>
      </div>
    </section>
  );
}
export function Facts({ p }) {
  return (
    <>
      <div className="row muted">
        <MapPin size={15} />
        {p.city} · {p.mode}
        <BriefcaseBusiness size={15} />
        {p.exp} yrs
      </div>
      <div className="compensation">
        <div>
          <strong>
            {money(p.min)}
            {p.min !== p.max && " – " + money(p.max)}
          </strong>{" "}
          <small>/ month</small>
        </div>
        {p.negotiable && <span className="flex-pay">Negotiable</span>}
      </div>
      <div className="row">
        {p.skills.map((v, i) => (
          <span key={i} className="tag">
            {v}
          </span>
        ))}
      </div>
    </>
  );
}
export function Card({ p, detail = false, preview = false }) {
  const { me, act, report, open, selected, select, recruiter } = useApp();
  const saved = me?.saved.includes(p.id);
  const can = !preview && (!me || recruiter);
  return (
    <article className={"person-card " + (detail ? "detail" : "")}>
      {p.video ? (
        <video
          src={base + "/video/" + p.id}
          controls
          muted
          playsInline
          preload="none"
          aria-label="Video introduction"
        />
      ) : null}
      <div className="panelBody stack">
        <div className="row">
          {!p.video && (
            <div className="cover">
              <span>
                {p.name
                  .split(" ")
                  .map((v) => v[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            </div>
          )}
          <div className="grow">
            <h3>{p.name}</h3>
            <p className="muted">{p.designation}</p>
          </div>
          {can && (
            <button
              aria-label={saved ? "Remove from shortlist" : "Shortlist"}
              onClick={() => act("save", p.id)}
            >
              <Bookmark fill={saved ? "#f65320" : "none"} />
            </button>
          )}
        </div>
        <Facts p={p} />
        <small className="muted">
          {p.confirmed
            ? "Confirmed " + when(p.confirmed)
            : "Availability unconfirmed"}
        </small>
        {detail && (
          <>
            <p>{p.other.join(" · ")}</p>
            {[
              ["About", p.bio],
              ["Education", p.education],
              [
                "Work history",
                p.history
                  ?.map(
                    (v) =>
                      v.title +
                      " · " +
                      v.company +
                      " · " +
                      v.period +
                      "\n" +
                      v.highlights,
                  )
                  .join("\n\n"),
              ],
              [
                "Certifications · self-reported",
                p.certificates
                  ?.map((v) => v.name + " · " + v.issuer + " · " + v.year)
                  .join("\n"),
              ],
            ].map(
              ([k, v]) =>
                v && (
                  <section key={k}>
                    <h3>{k}</h3>
                    <p className="lines">{v}</p>
                  </section>
                ),
            )}
          </>
        )}
        <div className="row">
          {!detail && (
            <B kind="secondary" onClick={() => open(p.id)}>
              View profile
            </B>
          )}
          {can && p.contact && (
            <B onClick={() => act("contact", p.id)}>
              <Phone size={16} />
              Contact
            </B>
          )}
          {can && p.resume && (
            <B kind="secondary" onClick={() => act("resume", p.id)}>
              <Download size={16} />
              Résumé
            </B>
          )}
        </div>
        {detail && !p.resume && <small>Résumé unavailable</small>}
        {recruiter && p.resume && (
          <label>
            <input
              type="checkbox"
              checked={selected.includes(p.id)}
              onChange={() => select([p.id])}
            />{" "}
            Select for ZIP
          </label>
        )}
        {detail && !preview && me && p.id !== me._id && (
          <B kind="secondary" onClick={() => report(p.id)}>
            Report or block
          </B>
        )}
      </div>
    </article>
  );
}
export function Directory({ saved = false }) {
  const {
    me,
    recruiter,
    selected,
    select,
    go,
    act,
    filters: q,
    setFilters: set,
  } = useApp();
  const update = (k, v) => set({ ...q, page: 1, [k]: v });
  const query = new URLSearchParams(q);
  if (saved && me.saved.length) query.set("ids", me.saved.join(","));
  const { data: d, error } = useData("/candidates?" + query);
  const page = Number(q.page || 1);
  const all = d?.items.filter((p) => p.resume).map((p) => p.id) || [];
  const rows = saved && !me.saved.length ? [] : d?.items;

  const filters = [
    ["city", "Location", d?.cities || [], MapPin],
    ["mode", "Work mode", modes, Laptop],
    ["role", "All roles", d?.roles || [], BriefcaseBusiness],
    ["exp", "Experience", ["0–1", "1–3", "3+"], UsersRound],
    [
      "budget",
      "Monthly budget",
      [
        18000, 20000, 25000, 30000, 35000, 40000, 50000, 60000, 80000, 100000,
        150000, 200000,
      ],
      IndianRupee,
    ],
  ];
  const filtering = Boolean(q.q || filters.some(([k]) => q[k]));
  function picker([k, label, values, Icon]) {
    return (
      <div className={"picker " + (q[k] ? "chosen" : "")} key={k}>
        <Icon size={18} />
        <select
          aria-label={label}
          value={q[k] || ""}
          onChange={(e) => update(k, e.target.value)}
        >
          <option value="">{label}</option>
          {values.map((v) => (
            <option key={v} value={v}>
              {k === "budget"
                ? "Up to " + money(v)
                : k === "exp"
                  ? v + " years"
                  : v}
            </option>
          ))}
        </select>
        <ChevronDown size={16} />
      </div>
    );
  }
  return (
    <>
      {!saved && <Hero />}
      <form
        id="search"
        className="finder"
        onSubmit={(e) => {
          e.preventDefault();
          document.getElementById("results").scrollIntoView({ block: "start" });
        }}
      >
        <label className="keyword">
          <Search size={23} />
          <input
            id="keyword"
            type="search"
            aria-label="Search candidates"
            placeholder="Skill, role or name"
            value={q.q || ""}
            onChange={(e) => update("q", e.target.value)}
          />
        </label>
        {filters.slice(0, 2).map(picker)}
        <B type="submit">
          Search talent <ArrowUpRight size={19} />
        </B>
      </form>
      <div id="results" className="section-head">
        <div className="row">
          <h2>{saved ? "My shortlist" : "Discover talent"}</h2>
          {d && (
            <span className="count">
              {saved && !me.saved.length ? 0 : d.total}{" "}
              {d.total === 1 ? "profile" : "profiles"}
            </span>
          )}
        </div>
        <div className="picker sort">
          <ArrowDownUp size={17} />
          <select
            aria-label="Sort by"
            value={q.sort || ""}
            onChange={(e) => update("sort", e.target.value)}
          >
            <option>Recently confirmed</option>
            <option>Salary</option>
            <option>Experience</option>
          </select>
          <ChevronDown size={15} />
        </div>
      </div>
      <div className="filters">
        <SlidersHorizontal size={19} />
        {filters.slice(2).map(picker)}
        {filtering && (
          <button className="clear" onClick={() => set({})}>
            Clear filters
          </button>
        )}
      </div>
      <div className="row spaced">
        {recruiter && (
          <>
            {!!all.length && (
              <B kind="secondary" onClick={() => select(all)}>
                Select page / clear
              </B>
            )}
            <B onClick={() => go("Bulk résumés")}>
              Bulk résumés ({selected.length})
            </B>
          </>
        )}
      </div>
      {!d ? (
        <Notice error={error} />
      ) : rows.length ? (
        <div className="cards">
          {rows.map((p) => (
            <Card key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <span className="empty-icon">
            <UsersRound />
          </span>
          <h3>
            {saved ? "No matching saved profiles" : "No matching profiles yet"}
          </h3>

          <p>
            {filtering
              ? "Try a different skill, location or salary range."
              : saved
                ? "Use the bookmark on a profile to save it here."
                : "Profiles appear here when candidates confirm their availability."}
          </p>
          {filtering ? (
            <B kind="secondary" onClick={() => set({})}>
              Reset search
            </B>
          ) : saved ? (
            <B kind="secondary" onClick={() => go("Discover")}>
              Explore talent
            </B>
          ) : !me ? (
            <B kind="secondary" onClick={() => go("Login")}>
              Create your profile <ArrowUpRight size={16} />
            </B>
          ) : null}
        </div>
      )}
      {saved &&
        d &&
        d.unavailable.map((id) => (
          <div key={id}>
            Unavailable profile …{id.slice(-6)}{" "}
            <B kind="secondary" onClick={() => act("save", id)}>
              Remove
            </B>
          </div>
        ))}
      <div className="row spaced">
        {page > 1 && <B onClick={() => update("page", page - 1)}>Previous</B>}
        {d?.total > page * 12 && rows.length > 0 && (
          <B onClick={() => update("page", page + 1)}>Next page</B>
        )}
      </div>
    </>
  );
}
