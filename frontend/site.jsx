import React, { useState, useRef, useEffect } from "react";
import {
  ArrowUpRight,
  Menu,
  X,
  Send,
  CheckCircle,
  ShieldCheck,
  CalendarCheck,
  MessagesSquare,
  LogOut,
} from "lucide-react";
import { useApp, B, Field, api } from "./shared";

function Brand() {
  const { go } = useApp();
  return (
    <button className="brand" onClick={() => go("Discover")}>
      <img src="/mark.svg" width="38" height="38" alt="" />
      Hiring Mitra
    </button>
  );
}
export function Header({ page, logout }) {
  const { me, recruiter, go } = useApp();
  const [open, toggle] = useState(false);
  const toggleButton = useRef(),
    header = useRef();
  const links = [
    "Discover",
    ...(!me
      ? ["How it works"]
      : me.role === "admin"
        ? ["Admin", "Account"]
        : [
            "Account",
            ...(me.p && !me.suspended ? ["Live Hiring"] : []),
            ...(recruiter ? ["Shortlist", "Bulk résumés"] : []),
          ]),
    "About Us",
    "Contact Us",
  ];
  useEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!header.current.contains(e.target)) toggle(false);
    }
    function escape(e) {
      if (e.key === "Escape") {
        toggle(false);
        toggleButton.current.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <header
      ref={header}
      className="header"
      onClick={(e) => {
        if (e.target.closest("button") !== toggleButton.current) toggle(false);
      }}
    >
      <div className="header-inner">
        <Brand />
        <nav
          aria-label="Main"
          id="main-nav"
          className={"nav" + (open ? " expanded" : "")}
        >
          {links.map((k) => (
            <button
              key={k}
              aria-current={page === k ? "page" : undefined}
              className={page === k ? "active" : ""}
              onClick={() => go(k)}
            >
              {k}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          {me ? (
            <B kind="secondary exit" onClick={logout}>
              <LogOut size={16} /> Log out
            </B>
          ) : (
            <>
              <B kind="secondary" onClick={() => go("Login")}>
                Log in
              </B>
              <B onClick={() => go("Login")}>
                Join free <ArrowUpRight size={17} />
              </B>
            </>
          )}
          <button
            className="menu-toggle"
            ref={toggleButton}
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  const { go } = useApp();
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-intro">
          <Brand />
          <p>
            Find your next teammate or get discovered by recruiters across
            India.
          </p>
        </div>
        <div>
          <h3>Explore</h3>
          <button onClick={() => go("Discover")}>Browse talent</button>
          <button onClick={() => go("How it works")}>How it works</button>
        </div>
        <div>
          <h3>Hiring Mitra</h3>
          {["About Us", "Contact Us", "Privacy & terms"].map((k) => (
            <button key={k} onClick={() => go(k)}>
              {k}
            </button>
          ))}
        </div>
        <div className="footer-end">
          <span>
            © {new Date().getFullYear()} Hiring Mitra. All rights reserved.
          </span>
          <button onClick={() => window.scrollTo(0, 0)}>Back to top ↑</button>
        </div>
      </div>
    </footer>
  );
}
export function About() {
  const { go } = useApp();
  return (
    <section className="info-page">
      <div className="eyebrow">About Us</div>
      <h2>
        Hiring starts with <em>people.</em>
      </h2>
      <p>
        Hiring Mitra is a free reverse hiring platform for India. Job seekers
        share what they want from their next role. Recruiters can find them
        directly, without posting a vacancy.
      </p>
      <div className="values">
        {[
          [
            CalendarCheck,
            "Current availability",
            "Candidates confirm every seven days. When they pause or their confirmation expires, their profile leaves the directory.",
          ],
          [
            ShieldCheck,
            "Your profile, your choice",
            "You choose whether to share your phone number, résumé or introduction video. You can change each setting anytime.",
          ],
          [
            MessagesSquare,
            "Direct conversations",
            "Recruiters can reach out when you opt in. Live Hiring also lets you contact recruiters looking for your skills.",
          ],
        ].map(([Icon, title, text]) => (
          <article key={title} className="panel stack">
            <Icon size={30} />
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <div className="row">
        <B onClick={() => go("Discover")}>
          Browse talent <ArrowUpRight size={18} />
        </B>
        <B kind="secondary" onClick={() => go("Contact Us")}>
          Contact Us
        </B>
      </div>
    </section>
  );
}
export function Contact() {
  const { me, run } = useApp();
  const [sent, setSent] = useState(false);
  function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      await api("/inquiries", body);
      setSent(true);
    });
  }
  return (
    <section className="info-page contact-page">
      <div>
        <div className="eyebrow">Contact Us</div>
        <h2>
          How can we <em>help?</em>
        </h2>
        <p>
          Ask about your profile, hiring or account access. Include the step
          where you got stuck, and leave out passwords and sign-in codes.
        </p>
      </div>
      {sent ? (
        <div role="status" className="panel stack">
          <CheckCircle size={34} />
          <h3>Message received</h3>
          <p>Your message is in the Hiring Mitra team’s inbox.</p>
          <B kind="secondary" onClick={() => setSent(false)}>
            Send another message
          </B>
        </div>
      ) : (
        <form className="panel stack" onSubmit={submit}>
          <Field
            name="name"
            label="Your name"
            autoComplete="name"
            required
            maxLength={100}
            defaultValue={me?.p?.name}
          />
          <Field
            name="email"
            type="email"
            label="Reply email"
            autoComplete="email"
            required
            maxLength={254}
            defaultValue={me?.email}
          />
          <label className="field">
            Message
            <textarea
              name="message"
              placeholder="Tell us what you need help with…"
              minLength={10}
              maxLength={2000}
              required
            />
          </label>
          <small>
            Only our admin team can read your message. We keep inquiries for up
            to 90 days.
          </small>
          <B type="submit">
            Send message <Send size={16} />
          </B>
        </form>
      )}
    </section>
  );
}
