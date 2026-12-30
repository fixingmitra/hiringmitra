import { Mail, KeyRound, UsersRound } from "lucide-react";
import React, { useState } from "react";
import { api, useApp, B, Field, modes, Policy } from "./shared";
export function Login() {
  const { data } = useApp();
  return data.otpEnabled === false ? <PasswordLogin /> : <CodeLogin />;
}
function PasswordLogin() {
  const { go, run, refresh } = useApp();
  const [choose, setChoose] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const login = (role) =>
    run(async () => {
      const result = await api("/auth/login", { email, password, role });
      if (result.choose) {
        setChoose(true);
        return;
      }
      sessionStorage.token = result.token;
      await refresh(true);
    });
  return (
    <form
      className="panel narrow stack login"
      onSubmit={(e) => {
        e.preventDefault();
        if (!choose) login();
      }}
    >
      <span className="empty-icon">
        {choose ? <UsersRound /> : <KeyRound />}
      </span>
      <h2>{choose ? "Choose your account type" : "Join or log in"}</h2>
      {choose ? (
        <>
          <p>
            Create an account for <strong>{email}</strong>. Your role is
            permanent.
          </p>
          <B onClick={() => login("seeker")}>I’m a job seeker</B>
          <B kind="secondary" onClick={() => login("recruiter")}>
            I’m a recruiter
          </B>
          <B kind="secondary" onClick={() => setChoose(false)}>
            Edit details
          </B>
        </>
      ) : (
        <>
          <p>
            Enter your email and password. New here? Choose a password and
            select your role on the next screen.
          </p>
          <Field
            label="Email address"
            type="email"
            autoComplete="username"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Field
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            minLength={15}
            maxLength={128}
            placeholder="At least 15 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <B type="submit">Continue</B>
          <small>
            Previously signed in by email code? Set a password in Account if
            you’re still signed in, or{" "}
            <button type="button" onClick={() => go("Contact Us")}>
              contact support
            </button>
            .
          </small>
          <B
            kind="secondary"
            onClick={() => {
              sessionStorage.removeItem("intent");
              go("Discover");
            }}
          >
            Back to discovery
          </B>
        </>
      )}
    </form>
  );
}
function CodeLogin() {
  const { run, refresh, go } = useApp(),
    [email, E] = useState(""),
    [code, C] = useState(""),
    [step, set] = useState(0);
  const login = (role) =>
    run(async () => {
      if (!step) {
        await api("/auth/code", { email });
        set(1);
        return;
      }
      const result = await api("/auth/login", { email, code, role });
      if (result.choose) return set(2);
      sessionStorage.token = result.token;
      await refresh(true);
    });
  return (
    <form
      className="panel narrow stack login"
      onSubmit={(e) => {
        e.preventDefault();
        if (step < 2) login();
      }}
    >
      <span className="empty-icon">
        {step === 0 ? <Mail /> : step === 1 ? <KeyRound /> : <UsersRound />}
      </span>
      <h2>
        {["Join or log in", "Check your inbox", "What brings you here?"][step]}
      </h2>
      {!step && (
        <p>
          Enter your email to get a one-time sign-in code. It’s free to join.
        </p>
      )}
      {step === 0 ? (
        <Field
          placeholder="you@example.com"
          autoComplete="email"
          label="Email address"
          type="email"
          required
          value={email}
          onChange={(e) => E(e.target.value)}
        />
      ) : step === 1 ? (
        <>
          <p>
            Enter the six-digit code sent to {email}. It expires in 10 minutes.
          </p>
          <Field
            label="Sign-in code"
            maxLength={6}
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            required
            value={code}
            onChange={(e) => C(e.target.value)}
          />
        </>
      ) : (
        <>
          <p>Choose your permanent account type.</p>
          <B onClick={() => login("seeker")}>I’m a job seeker</B>
          <B kind="secondary" onClick={() => login("recruiter")}>
            I’m a recruiter
          </B>
        </>
      )}
      {step < 2 && (
        <B type="submit">{step ? "Verify email" : "Email me a code"}</B>
      )}
      <B
        kind="secondary"
        onClick={() => {
          C("");
          step ? set(0) : (sessionStorage.removeItem("intent"), go("Discover"));
        }}
      >
        {step ? "Start again" : "Back to discovery"}
      </B>
    </form>
  );
}
const labels = {
  name: "Full name",
  city: "City",
  phone: "Phone with country code",
  designation: "Primary designation",
  company: "Company or consultancy",
  size: "Company size",
  website: "Website (optional)",
  bio: "Introduction (optional)",
  education: "Education (optional)",
  exp: "Relevant experience in years",
  skills: "Core skills (1–5, comma separated)",
  other: "Additional roles (up to 2, optional)",
  mode: "Work mode",
  min: "Minimum ₹ / month",
  max: "Maximum ₹ / month",
  negotiable: "Salary is negotiable",
  visible: "Show my profile in search",
  contact: "Share my number with recruiters",
  share: "Share my résumé individually and in approved ZIPs",
  intro: "Show my intro video publicly",
  history:
    "Work history · one job per line with title, company, dates and highlights",
  certificates: "Certifications · one per line with name, issuer and year",
  terms: "I accept the privacy and recruitment terms",
  consent: "I agree to receive calls from eligible job seekers",
  from: "Minimum years",
  to: "Maximum years",
  cap: "Unique contact slots",
};
function Entries({ field, entries, change }) {
  const fields =
    field === "history"
      ? {
          title: "Job title",
          company: "Organisation",
          period: "Dates or duration",
          highlights: "Highlights (optional)",
        }
      : { name: "Credential", issuer: "Issuer", year: "Year" };
  const title = field === "history" ? "Work history" : "Certifications";
  const blank = Object.fromEntries(Object.keys(fields).map((k) => [k, ""]));
  return (
    <details open={entries.length > 0 || undefined}>
      <summary>{title} · optional</summary>
      <div className="stack">
        {entries.map((entry, index) => (
          <div className="panel stack" key={index}>
            {Object.entries(fields).map(([key, label]) => (
              <Field
                key={key}
                label={label}
                value={entry[key]}
                required={key !== "highlights"}
                pattern={key === "year" ? "[0-9]{4}" : undefined}
                onChange={(e) =>
                  change(
                    entries.map((v, i) =>
                      i === index ? { ...entry, [key]: e.target.value } : v,
                    ),
                  )
                }
              />
            ))}
            <B
              kind="secondary"
              onClick={() => change(entries.filter((_, i) => i !== index))}
            >
              Remove entry
            </B>
          </div>
        ))}
        {entries.length < 20 && (
          <B kind="secondary" onClick={() => change([...entries, blank])}>
            Add entry
          </B>
        )}
      </div>
    </details>
  );
}
const checks = [
  "terms",
  "consent",
  "visible",
  "contact",
  "share",
  "intro",
  "negotiable",
];
const numeric = ["exp", "min", "max", "from", "to", "cap"];
const split = (s) => [
  ...new Set(
    s
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  ),
];
export function Editor({ live = false }) {
  const {
      data: { me, tags, slots },
      go,
      run,
      refresh,
    } = useApp(),
    seeker = me.role === "seeker";
  const steps = live
    ? [
        ["designation", "skills", "mode", "city"],
        ["from", "to", "min", "max", "cap"],
        ["company", "name", "phone", "consent"],
      ]
    : seeker
      ? [
          ["name", "city", "phone", "bio"],
          ["designation", "exp", "skills", "other", "education"],
          ["mode", "min", "max", "negotiable"],
          [
            "history",
            "certificates",
            "visible",
            "contact",
            "share",
            "intro",
            "terms",
          ],
        ]
      : [
          ["name", "company", "city", "phone", "website"],
          ["designation", "mode", "size"],
          ["terms"],
        ];
  const [step, set] = useState(0),
    [p, P] = useState(() => ({
      ...Object.fromEntries(
        Object.keys(labels).map((k) => [k, checks.includes(k) ? false : ""]),
      ),
      history: [],
      certificates: [],
      mode: modes[0],
      cap: Math.min(10, slots),
      ...me.p,
      skills: me.p?.skills?.join(", ") || "",
      other: me.p?.other?.join(", ") || "",
    }));
  const put = (k, v) => P({ ...p, [k]: v });
  const submit = (e) => {
    e.preventDefault();
    run(
      async () => {
        if (step < steps.length - 1) return set(step + 1);
        const body = Object.fromEntries(
          steps
            .flat()
            .map((k) => [
              k,
              numeric.includes(k)
                ? Number(p[k])
                : ["skills", "other"].includes(k)
                  ? split(p[k])
                  : p[k],
            ]),
        );
        await api(live ? "/live" : "/me", body, live ? "POST" : "PUT");
        await refresh(!live && !me.p);
        if (live || me.p) go(live ? "Live Hiring" : "Account");
      },
      step === steps.length - 1 ? "Saved" : "",
    );
  };
  return (
    <form className="panel narrow stack" onSubmit={submit}>
      <div className="eyebrow">
        {live ? "Live Hiring" : seeker ? "Job seeker" : "Recruiter"} · Step{" "}
        {step + 1} of {steps.length}
      </div>
      <progress max={steps.length} value={step + 1} />
      <h2>
        {
          (live
            ? [
                "Who are you hiring?",
                "Experience & budget",
                "Confirm your contact details",
              ]
            : seeker
              ? [
                  "Let’s get to know you",
                  "What do you do?",
                  "Your next role",
                  "Experience & permissions",
                ]
              : [
                  "About your company",
                  "Hiring preferences",
                  "Recruitment commitment",
                ])[step]
        }
      </h2>
      <small>{me.email}</small>
      {steps[step].map((k) => {
        const label =
          k === "designation" && !seeker
            ? "Hiring role"
            : k === "skills" && live
              ? "Required skills (optional, up to 5)"
              : labels[k];
        const props = { value: p[k], onChange: (e) => put(k, e.target.value) };
        if (checks.includes(k))
          return (
            <label key={k}>
              <input
                type="checkbox"
                checked={p[k]}
                required={["terms", "consent"].includes(k)}
                onChange={(e) => put(k, e.target.checked)}
              />{" "}
              {label}
            </label>
          );
        if (["history", "certificates"].includes(k))
          return (
            <Entries
              key={k}
              field={k}
              entries={p[k]}
              change={(v) => put(k, v)}
            />
          );
        if (["bio", "education"].includes(k))
          return (
            <details key={k} open={!!p[k] || undefined}>
              <summary>{label}</summary>
              <label className="field">
                <textarea aria-label={label} maxLength={2000} {...props} />
              </label>
            </details>
          );
        const suggestions = tags
          .filter((t) => t.kind === k)
          .map((t) => t.value);
        return (
          <div key={k}>
            <Field
              label={label}
              {...props}
              options={k === "mode" ? modes : null}
              placeholder={k === "phone" ? "+919876543210" : undefined}
              pattern={k === "phone" ? "[+]?[0-9]{8,15}" : undefined}
              type={
                numeric.includes(k)
                  ? "number"
                  : k === "website"
                    ? "url"
                    : k === "phone"
                      ? "tel"
                      : "text"
              }
              min="0"
              step={["exp", "from", "to"].includes(k) ? "0.1" : "1"}
              max={k === "cap" ? slots : undefined}
              list={k}
              required={
                !["other", "website"].includes(k) && !(live && k === "skills")
              }
            />
            {k === "skills" ? (
              <div className="chips">
                {[
                  ...new Set([
                    ...suggestions,
                    "React",
                    "JavaScript",
                    "Excel",
                    "SQL",
                    "Communication",
                  ]),
                ]
                  .slice(0, 12)
                  .map((v) => (
                    <button
                      className="chip"
                      key={v}
                      type="button"
                      onClick={() =>
                        put(
                          k,
                          split(p[k] + "," + v)
                            .slice(0, 5)
                            .join(", "),
                        )
                      }
                    >
                      {v} +
                    </button>
                  ))}
              </div>
            ) : (
              <datalist id={k}>
                {suggestions.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </datalist>
            )}
          </div>
        );
      })}
      {steps[step].includes("terms") && (
        <details>
          <summary>Read terms and privacy notice</summary>
          <Policy />
        </details>
      )}
      {seeker && step === 3 && (
        <p>
          Upload your optional résumé and video in Account after saving.
          Reconfirm every seven days.
        </p>
      )}
      <div className="row">
        <B
          kind="secondary"
          onClick={() =>
            step ? set(step - 1) : go(me.p ? "Account" : "Discover")
          }
        >
          Back
        </B>
        <B type="submit">
          {step < steps.length - 1
            ? "Continue"
            : live
              ? "Start 24-hour session"
              : "Save profile"}
        </B>
      </div>
    </form>
  );
}
