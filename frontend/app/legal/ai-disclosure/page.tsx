import type { Metadata } from "next";

/*
 * ⚠️ TEMPLATE — describes the platform's actual AI behaviour and safeguards
 * accurately, but regulatory obligations (EU AI Act, NYC Local Law 144,
 * national labour law) depend on where and how the product is sold. Counsel
 * must review before public launch or any enterprise sale.
 */

export const metadata: Metadata = {
  title: "AI Disclosure — Karworks",
  description:
    "What Karworks' AI does, what it never decides, and the safeguards applied when its output is used in hiring.",
};

export default function AiDisclosurePage() {
  return (
    <>
      <h1>AI Disclosure</h1>
      <p>
        <strong>Last updated: June 2026.</strong> Karworks is an AI-assisted
        platform. This page explains in plain language where AI is used, what
        it produces, what it is <em>not</em> allowed to decide, and what rights
        you have. It applies to candidates practising on Karworks and to
        candidates interviewed through a recruiter&rsquo;s pipeline.
      </p>

      <h2>Where AI is used</h2>
      <ul>
        <li>
          <strong>Conducting interviews</strong> — the interviewer you speak
          with is an AI voice agent. You are always told this; there is no
          attempt to pass the AI off as a human.
        </li>
        <li>
          <strong>Planning interviews</strong> — AI builds the question plan
          from the job description, your CV, and your chosen seniority.
        </li>
        <li>
          <strong>Evaluating interviews</strong> — after a session, an AI model
          analyses the transcript (and your CV where relevant) and produces
          scores, strengths/weaknesses, per-question feedback, and a learning
          plan.
        </li>
        <li>
          <strong>CV analysis</strong> — AI extracts and scores CV content to
          tailor interviews and feedback.
        </li>
      </ul>

      <h2>What the AI never decides</h2>
      <ul>
        <li>
          <strong>Karworks does not make hiring decisions.</strong> It produces
          structured evidence — transcripts, scores, replays — for humans to
          review.
        </li>
        <li>
          The platform contains <strong>no automated rejection</strong>: no
          candidate is advanced, rejected, or filtered out by the system on its
          own. Pipeline stage changes are explicit human actions by the
          recruiting team, and every one of them is audit-logged.
        </li>
        <li>
          Recruiter organizations using Karworks results in employment
          decisions are contractually required (see{" "}
          <a href="/legal/terms">Terms</a>) to apply human review and not to
          use AI scores as the sole basis for a decision.
        </li>
      </ul>

      <h2>Known limitations</h2>
      <ul>
        <li>
          AI evaluations can be wrong, miss context, or vary between runs.
          Scores are calibrated signals, not measurements.
        </li>
        <li>
          Speech recognition quality affects evaluation quality — accents,
          audio issues, or interruptions can degrade the transcript the
          evaluation is based on.
        </li>
        <li>
          The models have not been independently audited for demographic bias.
          Until such an audit exists, scores should be weighted accordingly —
          this is one reason human review is mandatory in hiring contexts.
        </li>
      </ul>

      <h2>Camera and emotion inference</h2>
      <p>
        Karworks has an optional, <strong>default-off</strong> feature that
        summarises aggregate visual engagement signals from the camera during
        interviews. It is disabled platform-wide unless explicitly enabled by
        the operator after legal review. Karworks does not use emotion
        inference to score candidates, and regulators in some jurisdictions
        (including under the EU AI Act) restrict emotion recognition in
        employment contexts — the flag exists precisely so this capability
        stays off unless it is lawful and disclosed where you are.
      </p>

      <h2>Your rights as a candidate</h2>
      <ul>
        <li>You are informed you are interacting with an AI system.</li>
        <li>
          You can review everything the AI produced about you — scorecards,
          feedback, and transcripts are visible in your account, with full
          replay.
        </li>
        <li>
          You can export all of your data and delete (anonymize) your account
          at any time from Settings.
        </li>
        <li>
          If a recruiter used Karworks output in a decision about you, you may
          ask that organization for human review of the decision; their
          obligations to you are described above and in their own applicable
          policies.
        </li>
      </ul>

      <h2>Regulatory positioning</h2>
      <p>
        AI systems used in recruitment are regulated in several jurisdictions
        (for example as high-risk systems under the EU AI Act, and under New
        York City Local Law 144 for automated employment decision tools).
        Karworks&rsquo; design choices — explicit AI disclosure, no automated
        decisions, mandatory human review, audit logging, candidate data
        rights, and default-off camera analysis — are built to support
        compliance, but each deploying organization remains responsible for
        its own obligations (such as bias audits or candidate notices) in the
        jurisdictions where it hires.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about this disclosure: <strong>legal@karworks.example</strong>.
      </p>
    </>
  );
}
