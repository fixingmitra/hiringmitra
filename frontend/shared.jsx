import React, { useState, useEffect, createContext, useContext } from "react";
export const Context = createContext(null),
  useApp = () => useContext(Context);
export const base = import.meta.env.VITE_API_URL || "http://localhost:4000";
export const modes = ["Remote", "On-site", "Hybrid", "Freelance"];
export const money = (n) => "₹" + n.toLocaleString("en-IN");
export const when = (t) =>
  new Date(t).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function save(blob, name) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function api(
  path,
  data,
  method = data === undefined ? "GET" : "POST",
) {
  const form = data instanceof FormData;
  const headers = form ? {} : { "Content-Type": "application/json" };
  if (sessionStorage.token)
    headers.Authorization = "Bearer " + sessionStorage.token;
  const r = await fetch(base + path, {
    method,
    headers,
    body: form ? data : JSON.stringify(data),
  });
  if (r.status === 401 && sessionStorage.token) {
    sessionStorage.removeItem("token");
    location.reload();
  }
  if (!r.ok)
    throw Error((await r.json().catch(() => null))?.error || "Request failed");
  const file = r.headers.get("Content-Disposition");
  if (file) {
    save(await r.blob(), file.split('"')[1] || "download");
    return r.headers.get("X-Omitted");
  }
  return r.json();
}
export function useData(path) {
  const { version } = useApp(),
    [result, set] = useState({});
  useEffect(() => {
    let active = true;
    set({});
    const timer = setTimeout(
      () =>
        api(path)
          .then((data) => active && set({ data }))
          .catch((e) => active && set({ error: e.message })),
      180,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, version]);
  return result;
}
export function B({ kind = "", children, ...props }) {
  return (
    <button type="button" className={"btn " + kind} {...props}>
      {children}
    </button>
  );
}
export function Notice({ error }) {
  return (
    <div role="status" className="notice">
      {error === "Failed to fetch"
        ? "Can’t reach Hiring Mitra. Check your connection and try again."
        : error || "Loading…"}{" "}
      {error && <B onClick={() => location.reload()}>Retry</B>}
    </div>
  );
}
export function Field({ label, options, ...props }) {
  return (
    <label className="field">
      {label}
      {options ? (
        <select {...props}>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input {...props} />
      )}
    </label>
  );
}
export function Policy() {
  return (
    <div className="stack">
      <h3>Privacy & recruitment terms</h3>
      <p>
        Use accurate information for genuine recruitment only. No scraping,
        resale, fees to applicants, spam or harassment. Credentials are
        self-reported. Hiring Mitra does not guarantee placements.
      </p>
      <p>
        We use your email for sign-in. Availability reminders require verified
        email and active email delivery. Public fields and opted-in videos are
        visible to everyone while active. Keep private details out of public
        fields. Only recruiters can access shared phone numbers and résumés,
        including approved bulk downloads. Live Hiring shares a recruiter’s
        number with matching seekers.
      </p>
      <p>
        Pause, withdraw permission or delete your account to stop future access.
        Copies already shared cannot be recalled. Delete downloaded files when
        recruitment ends. Report abuse or appeal from Account.
      </p>
      <p>
        Media expires after a year, promotion evidence after 90 days, live
        sessions after 31 days, reports and activity after 180 days. Account
        information stays until deletion. Restricted audit records may outlast
        account deletion.
      </p>
    </div>
  );
}
