import React, { useState } from "react";
import {
  ArrowUpRight,
  UserRound,
  BriefcaseBusiness,
  ScanSearch,
  SlidersHorizontal,
  PhoneCall,
  Radio,
  CalendarCheck,
  ShieldCheck,
  FileUser,
  Bookmark,
  Plus,
  Asterisk,
} from "lucide-react";
import { B, useApp } from "./shared";
import "./guides.css";

const candidates = {
  label: "For job seekers",
  title: "Get noticed.",
  accent: "On your terms.",
  intro:
    "Share your skills, salary range and work preferences once. Let recruiters looking for someone like you make the first move.",
  badge: "You control visibility",
  icon: ShieldCheck,
  steps: [
    [
      FileUser,
      "Build your profile",
      "Add your preferred roles, up to five core skills and a monthly salary range. A résumé and video introduction are optional.",
    ],
    [
      SlidersHorizontal,
      "Choose what to share",
      "Turn on discovery when you’re ready. Set separate permissions for your phone number, résumé and public video.",
    ],
    [
      PhoneCall,
      "Start a conversation",
      "Recruiters can call if you share your number. In Live Hiring, you can also reach out to recruiters whose criteria you meet.",
    ],
  ],
  questions: [
    [
      "Who can see my details?",
      "Anyone can see your public profile while you’re discoverable. Only signed-in recruiters with a completed profile can unlock your phone number or download your résumé when you allow it. Keep private details out of your bio.",
    ],
    [
      "What happens after seven days?",
      "Your profile drops out of search unless you confirm again. Open Account and choose Confirm for 7 days to return. You can also pause at any time.",
    ],
    [
      "Can I use Hiring Mitra as a fresher?",
      "Yes. Enter zero years of experience and highlight your core skills, education and projects in your introduction.",
    ],
    [
      "Why can’t I see a Live Hiring session?",
      "Make sure your profile is active. Sessions appear when your role, skills, experience, salary range, work mode and relevant location match. They disappear when closed, full or expired.",
    ],
  ],
};
const recruiters = {
  label: "For recruiters",
  title: "Find talent.",
  accent: "Skip the job post.",
  intro:
    "Browse people who’ve confirmed their availability this week. Check salary expectations and skills before you make the first call.",
  badge: "Availability checked weekly",
  icon: CalendarCheck,
  steps: [
    [
      ScanSearch,
      "Search for a fit",
      "Browse for free. Narrow the directory by role, experience, location, work mode and monthly budget.",
    ],
    [
      Bookmark,
      "Build a shortlist",
      "Set up your recruiter account, save promising profiles and download individual résumés when candidates allow it.",
    ],
    [
      Radio,
      "Connect directly",
      "Reveal a shared phone number or open a 24-hour Live Hiring session to invite calls from matching candidates.",
    ],
  ],
  questions: [
    [
      "Do I need to publish a job?",
      "No. Browse the directory directly. To receive calls from matching job seekers, choose Live Hiring and set your requirements and contact limit.",
    ],
    [
      "How does the salary filter work?",
      "A profile appears when the candidate’s minimum expectation is within your monthly budget. Their full range stays visible. A negotiable badge means they’re open to discussing it.",
    ],
    [
      "What does a Live Hiring slot count?",
      "Each unique seeker who unlocks your number uses one slot. Repeat access during an active session uses no extra slots. The limit applies to number reveals, not phone calls.",
    ],
    [
      "Is downloading a résumé free?",
      "Yes, when the candidate has shared it. Bulk ZIP downloads require separate approval of promotional evidence. You can always download eligible individual résumés without a promotion.",
    ],
  ],
};
function Steps({ content }) {
  return (
    <ol className="journey">
      {content.steps.map(([Icon, title, copy], index) => (
        <li key={title}>
          <div>
            <span>
              <Icon size={25} />
            </span>
            <small>0{index + 1}</small>
          </div>
          <h3>{title}</h3>
          <p>{copy}</p>
        </li>
      ))}
    </ol>
  );
}
export function Guide() {
  const { me } = useApp();
  const [hiring, setHiring] = useState(me?.role === "recruiter");
  const content = hiring ? recruiters : candidates;
  return (
    <section className="guide">
      <div className="guide-top">
        <div className="eyebrow">
          <Asterisk /> How it works
        </div>
        <h2>
          Hiring starts with <em>a profile.</em>
        </h2>
        <p>
          Job seekers share their availability. Recruiters find people who fit.
          Choose your side to see how it works.
        </p>
        <div
          className="switch-role"
          role="group"
          aria-label="Choose your guide"
        >
          {[
            [false, UserRound, "Job seekers"],
            [true, BriefcaseBusiness, "Recruiters"],
          ].map(([value, Icon, label]) => (
            <button
              key={label}
              aria-pressed={hiring === value}
              onClick={() => setHiring(value)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        <Steps content={content} />
      </div>
      <Audience key={String(hiring)} hiring={hiring} />
    </section>
  );
}
function Audience({ hiring }) {
  const { me, go } = useApp();
  const content = hiring ? recruiters : candidates;
  const sameRole = me?.role === (hiring ? "recruiter" : "seeker");
  const create = !me || (sameRole && !me.p && !me.suspended);
  const [label, target] = hiring
    ? ["Explore talent", "Discover"]
    : !me
      ? ["Create my profile", "Login"]
      : sameRole
        ? ["My account", "Account"]
        : ["Browse talent", "Discover"];
  return (
    <>
      <div className="audience">
        <div className="guide-copy">
          <div className="eyebrow">
            <Asterisk />
            {content.label}
          </div>
          <h2>
            {content.title}
            <br />
            <em>{content.accent}</em>
          </h2>
          <p>{content.intro}</p>
          <div className="row">
            <B kind="dark" onClick={() => go(target)}>
              {label}
              <ArrowUpRight size={17} />
            </B>
            {hiring && create ? (
              <B kind="secondary" onClick={() => go(me ? "Edit" : "Login")}>
                {me ? "Finish setup" : "Join as a recruiter"}
              </B>
            ) : sameRole && me.p && !me.suspended ? (
              <B kind="secondary" onClick={() => go("Live Hiring")}>
                <Radio size={17} /> Live Hiring
              </B>
            ) : (
              <B kind="secondary" onClick={() => go("Privacy & terms")}>
                Privacy & terms
              </B>
            )}
          </div>
        </div>
        <div className={"guide-photo" + (hiring ? " hiring-photo" : "")}>
          <span>
            <content.icon size={20} />
            {content.badge}
          </span>
        </div>
      </div>

      <div className="guide-faq">
        <div>
          <h2>Common questions</h2>
          <button className="guide-link" onClick={() => go("Contact Us")}>
            Ask us a question <ArrowUpRight size={16} />
          </button>
        </div>
        <div>
          {content.questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={19} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
