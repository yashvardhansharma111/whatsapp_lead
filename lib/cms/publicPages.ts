/**
 * Shipped copy for every public page that is not a homepage section.
 * The CMS editor starts from this. A saved page replaces it.
 */

export interface PublicPageDoc {
  slug: string;
  layout: "article" | "legal";
  eyebrow: string;
  title: string;
  description: string;
  lastUpdated: string;
  intro: string;
  body: string;
  note: string;
}

function section(heading: string, paragraphs: string[] = [], bullets: string[] = []) {
  return [
    `## ${heading}`,
    paragraphs.join("\n\n"),
    bullets.map((item) => `- ${item}`).join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
}

function page(doc: PublicPageDoc): PublicPageDoc {
  return doc;
}

const LEGAL: PublicPageDoc[] = [
  page({
    slug: "privacy-policy",
    layout: "legal",
    eyebrow: "Legal",
    title: "Privacy Policy",
    description: "How Waboxa collects, uses, stores and protects your data, and the rights you have over it.",
    lastUpdated: "1 July 2026",
    intro: "This policy explains what data Waboxa collects, why we collect it, how we protect it, and the control you have over it. It applies to waboxa.com and to the Waboxa application.",
    note: "Questions about this policy? Email privacy@waboxa.com and a real person will get back to you.",
    body: [
      section("Data We Collect", ["We collect only the data we need to run Waboxa for you. This falls into three groups."], [
        "Account data: your name, work email, phone number, company name and hashed password.",
        "Workspace data: the contacts, conversations, messages, leads, tickets and documents you or your customers create inside the product.",
        "Usage data: log records such as IP address, browser type, pages visited and error traces, used to keep the service secure and reliable.",
        "Billing data: your plan, billing cycle and invoices. Card details are handled entirely by our payment processor and never touch our servers.",
      ]),
      section("How We Use Your Data", [
        "Your data is used to deliver the service you signed up for and nothing more. Specifically, we use it to operate your workspace, send and receive WhatsApp messages on your behalf, generate AI replies and lead scores, produce your analytics, bill you correctly and respond to your support requests.",
        "We do not sell your data. We do not use the contents of your conversations to train any AI model, ours or a third party's.",
      ]),
      section("Data Storage & Security", [
        "Workspace data is stored in encrypted PostgreSQL databases and is encrypted in transit over TLS. Every workspace is logically isolated, so one customer's data can never be queried from another customer's account.",
        "Access to production data is restricted to the small number of engineers who need it to operate the service, is logged, and requires multi-factor authentication.",
      ]),
      section("Third-Party Services", ["We rely on a small set of vendors to run the product. Each receives only the minimum data required for its function:"], [
        "Meta (WhatsApp Business Cloud API) — to send and receive your WhatsApp messages.",
        "Groq — to generate AI replies, summaries and lead scores. Message content sent for inference is not retained for training.",
        "Neon — managed PostgreSQL hosting for your workspace data.",
        "Pusher — real-time delivery of new messages to your open inbox.",
        "Our payment processor — to handle subscriptions and invoices.",
      ]),
      section("Data Retention", ["We keep your workspace data for as long as your account is active. If you cancel, your data stays available in read-only mode for 30 days so you can export it, after which it is permanently deleted from our production systems. Encrypted backups are purged within a further 60 days."]),
      section("Your Rights", ["You are in control of your data at all times. You may:"], [
        "Access and export your contacts, conversations and leads as CSV from your dashboard.",
        "Correct any inaccurate account or contact information.",
        "Request deletion of your account and all associated data.",
        "Object to or restrict specific processing, including turning off all AI features.",
        "Withdraw consent for marketing email at any time via the unsubscribe link.",
      ]),
      section("Cookies", ["We use strictly necessary cookies to keep you signed in and to protect against cross-site request forgery. We use a small number of analytics cookies to understand which pages of this website are useful. We do not run third-party advertising cookies."]),
      section("Children's Privacy", ["Waboxa is a business product and is not directed at anyone under the age of 18. We do not knowingly collect personal data from children."]),
      section("Changes to This Policy", ["If we make a material change to this policy we will notify you by email and inside the product at least 14 days before it takes effect. Continuing to use Waboxa after that date means you accept the updated policy."]),
      section("Contact Us", ["For any privacy question or to exercise the rights above, write to privacy@waboxa.com or to Corescent Technologies Pvt Ltd, 4th Floor, Indiranagar, Bengaluru 560038, India. We respond to every request within 30 days."]),
    ].join("\n\n"),
  }),
  page({
    slug: "terms",
    layout: "legal",
    eyebrow: "Legal",
    title: "Terms & Conditions",
    description: "The terms that govern your use of Waboxa, including your account, acceptable use, billing and liability.",
    lastUpdated: "1 July 2026",
    intro: "These terms govern your use of Waboxa, operated by Corescent Technologies Pvt Ltd. Please read them carefully — they set out what you can expect from us and what we expect from you.",
    note: "Need clarification on any clause? Write to legal@waboxa.com.",
    body: [
      section("Acceptance of Terms", [
        "By creating a Waboxa account or using the service, you agree to these Terms & Conditions on behalf of yourself and the organisation you represent. If you do not agree, do not use the service.",
        "These terms are between you and Corescent Technologies Pvt Ltd, a company registered in India, which operates Waboxa.",
      ]),
      section("Your Account", ["You must provide accurate information when registering and keep it current. You are responsible for everything that happens under your account, including the actions of agents you invite."], [
        "Keep your password confidential and do not share logins between people.",
        "Tell us immediately at support@waboxa.com if you suspect unauthorised access.",
        "You must be at least 18 years old and legally able to enter into a contract.",
        "One person may not create multiple free trials to avoid paying for the service.",
      ]),
      section("Subscriptions & Billing", [
        "Waboxa is sold as a monthly or annual subscription. Every plan begins with a 14-day free trial that requires no card. When the trial ends, your chosen plan begins and your card is charged unless you cancel first.",
        "Subscriptions renew automatically at the end of each billing cycle until you cancel. Prices are shown exclusive of GST, which is added where applicable. WhatsApp conversation charges levied by Meta are billed to you separately by Meta and are not part of your Waboxa subscription.",
        "We may change our prices, but never mid-cycle. Existing customers get at least 30 days' notice by email before a new price applies at their next renewal.",
      ]),
      section("Plan Limits & Fair Use", [
        "Each plan includes limits on contacts, monthly messages and agent seats, as listed on our pricing page. If you exceed a limit, we will notify you and ask you to upgrade; we may pause outbound sending until you do.",
        "Where a plan says 'unlimited', that means unlimited within normal business use. We reserve the right to contact you if usage is so far outside typical patterns that it degrades the service for other customers.",
      ]),
      section("Acceptable Use", ["You agree not to use Waboxa to do any of the following, and to ensure your agents do not either:"], [
        "Send spam, or message people who have not opted in to hear from you.",
        "Violate WhatsApp's Business Messaging Policy or Meta's Commerce Policy — doing so can get your number banned by Meta, which is outside our control.",
        "Send unlawful, fraudulent, harassing, hateful or misleading content.",
        "Attempt to breach, probe or overload our infrastructure, or access another customer's workspace.",
        "Resell, white-label or sublicense the service except under an Enterprise agreement that permits it.",
        "Reverse engineer the software or use it to build a competing product.",
      ]),
      section("Your Content & Our Rights", [
        "You own everything you put into Waboxa — your contacts, conversations, documents and leads. You grant us only the limited licence needed to host, process and display that content in order to provide the service.",
        "We own the Waboxa software, brand and everything we create around it. Nothing in these terms transfers that ownership to you.",
      ]),
      section("Third-Party Services", ["Waboxa depends on third-party platforms, most importantly Meta's WhatsApp Business Cloud API. Your use of WhatsApp through our product is also governed by Meta's terms. We are not responsible for outages, policy changes, number bans or charges originating from Meta or any other third-party provider."]),
      section("Service Availability", ["We work hard to keep Waboxa available and fast, and Enterprise customers receive a 99.9% uptime SLA. On all other plans the service is provided on an 'as available' basis. We may carry out maintenance, and will give advance notice for anything planned that causes downtime."]),
      section("Suspension & Termination", [
        "You may cancel at any time from your dashboard; your plan then runs to the end of the current billing cycle. We may suspend or terminate an account that breaches these terms, fails to pay, or puts the platform or other customers at risk. Where we can, we will warn you first and give you a chance to fix the problem.",
        "After termination your data remains available in read-only mode for 30 days so you can export it, and is then permanently deleted.",
      ]),
      section("Limitation of Liability", ["To the maximum extent permitted by law, Corescent Technologies is not liable for indirect, incidental or consequential losses, including lost profits, lost business or lost data. Our total liability arising out of the service in any twelve-month period is limited to the amount you paid us in the twelve months before the claim arose."]),
      section("Governing Law", ["These terms are governed by the laws of India. Any dispute is subject to the exclusive jurisdiction of the courts of Bengaluru, Karnataka."]),
      section("Changes to These Terms", ["We may update these terms as the product evolves. For material changes we give at least 14 days' notice by email and in-product. Continuing to use Waboxa after the change takes effect means you accept the new terms."]),
    ].join("\n\n"),
  }),
  page({
    slug: "refund-policy",
    layout: "legal",
    eyebrow: "Legal",
    title: "Refund Policy",
    description: "Waboxa's 7-day refund window, what is and is not covered, and how to request a refund.",
    lastUpdated: "1 July 2026",
    intro: "We want you to pay for Waboxa only if it genuinely works for your team. This policy explains our 7-day refund window, what it covers, and how to claim it.",
    note: "To request a refund, email support@waboxa.com from your registered address with your workspace name and invoice number.",
    body: [
      section("The 7-Day Refund Window", [
        "If you are not happy with Waboxa, you can request a full refund within 7 days of your first paid charge on any plan. No forms to fill in and no justification needed — one email is enough.",
        "This window applies to your first payment only. It covers the initial monthly charge, or the first year of an annual plan.",
      ]),
      section("Start With the Free Trial", ["Every plan begins with a 14-day free trial that needs no card. We would much rather you use the trial to be certain the product fits than pay and ask for the money back. If you need longer to evaluate, write to us and we will usually extend it."]),
      section("What Is Not Covered", ["A refund is not available in the following situations:"], [
        "Requests made more than 7 days after the charge.",
        "Renewal charges — monthly or annual — after your first billing period. Cancel before the renewal date to avoid the next charge.",
        "WhatsApp conversation fees charged directly by Meta. These are billed by Meta, not by us, and we cannot refund them.",
        "Accounts terminated by us for breaching our Terms & Conditions, including sending spam.",
        "Custom development, migration or onboarding work delivered under an Enterprise agreement.",
      ]),
      section("Cancellations", [
        "You can cancel your subscription at any time from Settings → Billing in your dashboard. Cancelling stops all future charges. Your plan stays active until the end of the billing period you have already paid for — we do not cut off access the moment you cancel.",
        "Outside the 7-day window we do not prorate or refund the unused part of a period, including the remaining months of an annual plan.",
      ]),
      section("How to Request a Refund", ["The process is short:"], [
        "Email support@waboxa.com from the address registered on the account.",
        "Include your workspace name and the invoice number of the charge.",
        "We reply within 2 business days, and we may ask what went wrong — only so we can fix it, never to talk you out of it.",
        "Approved refunds are issued to the original payment method within 5–10 business days, depending on your bank.",
      ]),
      section("Downgrades", ["Moving to a cheaper plan takes effect at the start of your next billing cycle, and the price difference is not refunded for the current cycle. Upgrades take effect immediately and we prorate the difference for the remainder of the cycle."]),
      section("Failed Payments", ["If a renewal payment fails, we retry it over the following 7 days and email you each time. Your workspace switches to read-only after 7 days of non-payment and is scheduled for deletion 30 days later. Paying the outstanding invoice at any point in that window restores full access immediately."]),
      section("Questions", ["If anything above is unclear, ask us before you pay rather than after. Write to support@waboxa.com — we would rather spend ten minutes answering a question than process a refund you did not want to need."]),
    ].join("\n\n"),
  }),
  page({
    slug: "cookies",
    layout: "legal",
    eyebrow: "Legal",
    title: "Cookie Policy",
    description: "Which cookies Waboxa sets, what each one is for, how long it lasts, and how to control them in your browser.",
    lastUpdated: "26 August 2026",
    intro: "Waboxa uses the smallest set of cookies that lets the product work. This page lists every one of them, what it is for and how long it lasts.",
    note: "Questions about a specific cookie? Write to support@waboxa.com. You may also want to read our [Privacy Policy](/privacy-policy) and [Security](/security) pages.",
    body: [
      section("What Cookies Are", [
        "A cookie is a small text file a website asks your browser to store and send back on later requests. They are how a site remembers that you are signed in between one page and the next.",
        "This policy covers cookies and the closely related browser storage we use — localStorage and sessionStorage — because from your point of view they do the same job and you control them the same way.",
      ]),
      section("Strictly Necessary Cookies", ["These cannot be switched off. Without them you cannot sign in, and the product does not work."], [
        "Session cookie — keeps you signed in to your workspace. Expires when your session ends or after 30 days, whichever is sooner.",
        "CSRF token — proves that a form submission came from our own page rather than from another site. Expires with the session.",
        "Callback cookie — carries you back to the page you were on after signing in. Deleted immediately after use.",
        "Load-balancing cookie — keeps a request on the server already handling your session. Expires when you close the browser.",
      ]),
      section("Preference Cookies", ["These remember choices you have made so the product does not ask again. Clearing them costs you nothing but the preference itself."], [
        "Active workspace — which business you last had open, if your account has more than one.",
        "Sidebar state — whether you collapsed the navigation.",
        "Dismissed notices — onboarding hints and banners you have already closed.",
      ]),
      section("What We Do Not Set", [
        "We do not set advertising cookies, we do not run third-party trackers on the product, and we do not sell or share cookie data with anyone for marketing purposes.",
        "We do not use cookies to build a profile of you across other websites. Nothing we store leaves our own domain.",
      ]),
      section("Cookies Set by Others", ["Two of our processors set their own cookies on the pages where they operate, and only there."], [
        "Our payment processor sets cookies on the checkout page to detect fraud and complete the payment. We never see your card details.",
        "Embedded video, where an article includes one, is loaded from the video host and follows that host's own cookie policy.",
      ]),
      section("How To Control Cookies", [
        "Every major browser lets you view, block and delete cookies from its settings, usually under Privacy. You can block everything, block only third-party cookies, or clear what is already stored.",
        "Blocking strictly necessary cookies will sign you out and prevent you from signing back in. That is not a fault you can work around — the session cookie is how the product knows who you are.",
      ]),
      section("Changes To This Policy", ["If we add a cookie, this page changes before the cookie ships, and the date at the top moves. If we ever add a category that is not strictly necessary or a preference, we will ask for your consent first rather than adding it quietly."]),
    ].join("\n\n"),
  }),
  page({
    slug: "security",
    layout: "legal",
    eyebrow: "Legal",
    title: "Security",
    description: "How Waboxa protects your workspace: customer isolation, encryption in transit and at rest, access control, and how to report a vulnerability.",
    lastUpdated: "26 August 2026",
    intro: "Your conversations are your business. This page describes the controls that keep them yours — what is enforced, where, and what we ask of you in return.",
    note: "Report a vulnerability at security@waboxa.com. For how we use and retain data, see the [Privacy Policy](/privacy-policy); for cookies specifically, see the [Cookie Policy](/cookies).",
    body: [
      section("Workspace Isolation", [
        "Every record in the database belongs to exactly one customer workspace. Every query the application makes is scoped to the workspace of the signed-in session before it reaches the database — isolation is enforced in the data layer rather than checked in the interface.",
        "There is no code path that reads across workspaces, including for support. When our team needs to look at your workspace to help you, we ask you first.",
      ]),
      section("Encryption", [], [
        "In transit: every connection to the application and to our API is TLS-encrypted. Plain HTTP requests are redirected, never served.",
        "At rest: the database and file storage holding your conversations, documents and contacts are encrypted on disk.",
        "Credentials: passwords are hashed with bcrypt and are never stored, logged or recoverable in plain text — including by us.",
        "Secrets: WhatsApp access tokens and API keys are stored encrypted and are never returned in full through the interface or the API.",
      ]),
      section("Access Control", ["Access inside your workspace is yours to decide. Six roles are available, and every mutation is authorised on the server against the acting user's role — a permission cannot be bypassed by calling the API directly."], [
        "Owner, admin, manager, agent, analyst and viewer roles with distinct permissions.",
        "Invitations are sent by email and expire if unused.",
        "Removing a member revokes their sessions immediately, not at next login.",
        "Plan limits and feature gates are enforced server-side, so no client change can lift them.",
      ]),
      section("The WhatsApp Connection", [
        "Waboxa connects to WhatsApp only through the official Meta WhatsApp Business Cloud API. We do not use unofficial libraries, QR-code bridges or anything else that puts your number at risk of being banned.",
        "Inbound webhooks from Meta are signature-verified before they are processed, so a forged request cannot inject a message into your inbox. Outbound webhooks we send to your systems are signed the same way, for the same reason.",
      ]),
      section("AI and Your Data", [
        "The contents of your conversations and the documents you upload are used to answer your customers and nothing else. They are not used to train any model, ours or a third party's.",
        "Retrieval is scoped to your workspace's own documents. One workspace's knowledge base can never surface in another workspace's answers.",
      ]),
      section("Availability and Backups", [], [
        "The database is backed up on a regular schedule with point-in-time recovery.",
        "Backups are encrypted and retained under the same isolation rules as live data.",
        "Application errors are logged with enough context to debug them and without message bodies.",
      ]),
      section("Your Responsibilities", ["Security is shared. A few things are yours to hold up, and they are the ones most often behind an incident."], [
        "Use a strong, unique password, and do not share a login between people — invite them instead.",
        "Remove members as soon as they leave your organisation.",
        "Treat an API key like a password: store it in a secret manager, never in a repository.",
        "Tell us immediately if you suspect unauthorised access to your workspace.",
      ]),
      section("Reporting a Vulnerability", [
        "If you believe you have found a security issue, write to security@waboxa.com with enough detail for us to reproduce it. We acknowledge every report within two working days and will keep you updated until it is resolved.",
        "We will not pursue legal action against anyone who reports a vulnerability in good faith, gives us reasonable time to fix it, and does not access or modify data belonging to anyone else while investigating.",
      ]),
      section("Data Deletion", ["You can delete contacts, conversations and documents at any time from inside the product. To delete an entire workspace and everything in it, write to us and we will erase it — including from backups on their next rotation — and confirm in writing when it is done."]),
    ].join("\n\n"),
  }),
];

const ARTICLES: PublicPageDoc[] = [
  page({
    slug: "about",
    layout: "article",
    eyebrow: "About us",
    title: "We are here so no lead is ever lost in a chat",
    description: "Our mission is simple: give every business — from a two-person shop to a 200-agent sales floor — the same power to sell on WhatsApp that the largest companies pay millions for.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("Numbers", [], ["500+ — Businesses", "12M+ — Messages handled", "31% — Avg. conversion lift", "2021 — Founded"]),
      section("How Waboxa started", [
        "Waboxa started with a real estate broker in Mumbai — the co-founder's uncle. He was getting forty property enquiries a day on WhatsApp and losing most of them, not because he was bad at selling, but because the messages were buried in a group chat nobody owned. Enquiries got answered two days late, or twice, or never.",
        "We looked for a tool to fix it and found two kinds: enterprise CRMs that cost more than his monthly rent and took a quarter to set up, and simple auto-responders that could not tell a serious buyer from a window shopper. Nothing in between. So in 2021 we built the thing in between.",
        "Today Waboxa runs on the official WhatsApp Business Cloud API and handles millions of messages for more than 500 businesses across India — real estate, coaching centres, D2C brands, clinics, dealerships. The product has grown a lot since that first version, but the goal has not moved: every message gets answered, and every real lead gets found.",
        "We are a small, remote-first team headquartered in Bengaluru, and we are building this for the long run.",
      ]),
      section("What we believe", [], [
        "Ship fast, stay simple — A tool nobody can figure out is a tool nobody uses. If a feature needs a manual, we have not finished designing it.",
        "Own the customer's trust — Your conversations are your business. We isolate every workspace, encrypt data at rest and never train models on your chats.",
        "Support like a teammate — We answer support tickets ourselves — engineers included. If something is broken, you hear from the person fixing it.",
        "Build for the 500th customer — We say no to features that only help one big client. Everything we ship has to work for the small team too.",
      ]),
      section("Team", [], [
        "Aditya Raghav — Co-founder & CEO — Spent eight years building sales software. Started Waboxa after watching his family's business lose leads in a WhatsApp group.",
        "Kavya Menon — Co-founder & CTO — Ex-infrastructure engineer. Designs the real-time messaging layer that keeps thousands of inboxes in sync.",
        "Rishi Bansal — Head of AI — Works on the lead-qualification and auto-reply models, and on making sure the AI never invents an answer.",
        "Neha Kulkarni — Head of Customer Success — Onboards every new workspace personally and turns what she hears into next quarter's roadmap.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "why-choose-us",
    layout: "article",
    eyebrow: "Why choose us",
    title: "Six reasons, each with a mechanism behind it",
    description: "Every WhatsApp tool claims to be powerful and reliable. Here is what Waboxa actually does differently, and why each difference matters on the day you need it.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("The reasons", [], [
        "The official Meta Cloud API, not a workaround — Your number is registered with Meta the way Meta intends. No QR-code bridge, no unofficial library, nothing that gets your number banned the week a policy changes.",
        "AI that reads your documents, not the internet — Upload your price list, brochure or policy and the AI answers from it — and shows which file each answer came from.",
        "Qualification is built in, not bolted on — Budget, authority, need and timeline are read out of the conversation and turned into a 0–100 score automatically.",
        "One workspace instead of four subscriptions — Inbox, CRM, campaigns, flows, tickets and analytics are the same product with the same contact record.",
        "Priced in rupees, for Indian teams — Plans start at ₹999 a month with a free trial that needs no card, and a 7-day refund window on your first paid charge.",
        "Your workspace is yours — Every workspace is isolated at the database level, data is encrypted at rest, and conversations are never used to train a model.",
      ]),
      section("How we build", [], [
        "Ship the boring thing that works — A feature nobody can find is not a feature. We would rather finish one workflow properly than announce five.",
        "Built for how Indian teams actually sell — WhatsApp first, phone second, email a distant third.",
        "Earn the trust before asking for the data — Isolated workspaces, encryption at rest, and a refund policy we honour without asking why.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "careers",
    layout: "article",
    eyebrow: "Career",
    title: "Build the WhatsApp CRM Indian businesses run on",
    description: "We are a small team at Corescent Technologies making software that answers customers when the shop is shut. If that sounds like work worth doing, there is probably a role for you below.",
    lastUpdated: "",
    intro: "Write to careers@waboxa.com with your CV and one paragraph on the role.",
    note: "",
    body: [
      section("Open roles", [], [
        "Senior Full-Stack Engineer — Bengaluru or remote, India",
        "AI / ML Engineer — Bengaluru or remote, India",
        "Product Designer — Bengaluru or remote, India",
        "Customer Success Manager — Bengaluru",
        "Inside Sales Executive — Bengaluru",
        "Support Engineer — Bengaluru or remote, India",
      ]),
      section("Benefits", [], [
        "Remote-friendly — Most roles are remote within India. The Bengaluru office is there when you want it, not a condition of the job.",
        "Health cover — Insurance for you, your partner and your children, from your first day rather than after probation.",
        "Learning budget — An annual budget for courses, books and conferences, and the working hours to actually use it.",
        "Real leave — Generous paid leave, and a team that covers for you properly so you are not answering messages on it.",
        "Parental leave — Paid leave for every new parent, and a phased return that does not pretend nothing has changed.",
        "Ownership from day one — Small team, real surfaces. You will ship something customers use in your first fortnight.",
      ]),
      section("How we work", [], [
        "Small team, wide scope — Nobody here has one narrow lane. The trade-off is that you will have to learn things outside your title.",
        "Async by default — Written decisions, few meetings. If it can be a document, it is a document.",
        "Customers in the room — Engineers sit in on support calls. It is uncomfortable and it is the fastest feedback loop we have.",
      ]),
      section("Hiring process", [], [
        "Apply — Email us with your CV or a link to your work. One paragraph on why this role is plenty.",
        "A first conversation — Thirty minutes with the hiring manager, about what you have built and what you want next.",
        "A practical exercise — Close to the real job, timeboxed, with no unpaid production work.",
        "Meet the team — Ask us the things you would rather not ask a recruiter.",
        "A written decision — Within a week of the last conversation, either way.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "solutions",
    layout: "article",
    eyebrow: "Solutions",
    title: "Start from what is broken, not from a feature list",
    description: "Six problems teams bring to us, and exactly what Waboxa does about each one. Every mechanism below is shipped and running in the product today.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("What we fix", [], [
        "Reply instantly, at any hour — The AI answers from your own documents and cites the file. Anything it cannot answer is handed to a human with the thread intact.",
        "Qualify every lead automatically — Budget, authority, need and timeline are read from the chat, scored 0–100, and filed in the pipeline.",
        "Never lose a conversation again — One number, one inbox, and an owner on every thread. Assignment and internal notes mean a handover is one click.",
        "Reach a segment, not a spreadsheet — Send an approved template to a segment and watch delivery, reads and replies. Replies land back in the same inbox.",
        "Support that does not need another tool — A conversation becomes a ticket with a priority and an owner, without leaving WhatsApp.",
        "See what is working — Conversations, response time, leads and conversion, for the window you care about.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "become-a-partner",
    layout: "article",
    eyebrow: "Partner programme",
    title: "Sell the WhatsApp CRM your clients keep asking you for",
    description: "Refer, resell or build on Waboxa. Recurring revenue share, a free partner workspace, and a solutions engineer on the calls that matter.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("Choose a track", [], [
        "Referral — You introduce a business that needs WhatsApp automation. We take it from the first call onwards.",
        "Reseller — You sell, configure and manage Waboxa for your clients, on your own terms and your own invoice.",
        "Technology — You build on the API, or connect it to the CRM, ERP or storefront your customers already run.",
      ]),
      section("What you get", [], [
        "Recurring revenue share — Commission on every subscription you bring, paid for the life of the account.",
        "Deal registration and support — Register an opportunity and it is yours. A solutions engineer can join the pitch.",
        "A free partner workspace — A full workspace to demo from, test in and train your team on.",
        "Training and certification — Product, WhatsApp Cloud API and AI-configuration training.",
        "Co-marketing — Joint case studies, listings and campaigns once you have a live client.",
        "Priority support — A direct channel for partner tickets.",
      ]),
      section("How it works", [], [
        "Apply — Tell us who you work with and which track fits.",
        "Get enabled — Partner workspace, pricing, demo script and product training, usually inside a week.",
        "Launch your first client — We join the pitch and stay on the first go-live.",
        "Earn and scale — Commission runs monthly. Bring more accounts and the tier moves with you.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "resources",
    layout: "article",
    eyebrow: "Resources",
    title: "Everything you need to learn it, launch it and build on it",
    description: "Guides, documentation, industry playbooks and support — with a map of where each one lives so you are never more than a click from the right page.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("Start here", [], [
        "Connect your WhatsApp number — The Cloud API setup, from Meta verification to the first delivered message. — /blog",
        "Read the API — Authentication, messages, contacts and webhooks. — /api-docs",
        "See the product — Inbox, AI, pipeline, campaigns and analytics. — /features",
        "Talk to us — A demo, a pricing question, or help connecting a number. — /contact",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "documentation",
    layout: "article",
    eyebrow: "Documentation",
    title: "Set it up, teach it, and let it run",
    description: "Connect a WhatsApp number, ground the AI in your own documents, and put every conversation into a pipeline. Start with the three steps below, then go as deep as you need.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("Quick start", [], [
        "Create the workspace — Register, name the business, and you are in. — /register",
        "Connect WhatsApp — The official Cloud API, walked through in onboarding. — /blog",
        "Invite the team — Owners, admins, agents. Each person gets their own login. — /register",
        "Add your documents — Price lists and policies are what the AI is allowed to say. — /features",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "portfolio",
    layout: "article",
    eyebrow: "Portfolio",
    title: "The work, and what a workspace built on it looks like",
    description: "Eight product surfaces we have shipped, and four reference builds showing exactly how a workspace is configured for a real kind of business — documents, flows, scoring rules and routing.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("Surfaces", [], [
        "Shared inbox — One WhatsApp number, every agent, assignment and internal notes. — /features",
        "AI replies — Answers grounded in your documents, with a handoff when a person should take over. — /features",
        "Pipeline — Leads scored from the conversation and moved without a spreadsheet. — /features",
        "Campaigns — Approved templates to a segment, with delivery and replies back in the inbox. — /features",
        "Tickets — A conversation becomes a ticket with a priority and an owner. — /features",
        "Multi-customer admin — Isolated workspaces, roles, plan limits and feature gates enforced on the server. — /security",
      ]),
      section("Underneath", [], [
        "Next.js App Router",
        "TypeScript",
        "PostgreSQL",
        "Meta WhatsApp Cloud API",
        "Vector retrieval for the knowledge base",
        "Role-based access",
        "Signed webhooks",
        "Customer isolation",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "features",
    layout: "article",
    eyebrow: "Features",
    title: "Everything you need to close more deals on WhatsApp",
    description: "Six modules that work together — a shared inbox, an AI that replies, a pipeline that scores leads, campaigns, analytics and a knowledge base. One platform, one price.",
    lastUpdated: "",
    intro: "The first line under each heading is the title. The next paragraph is the description. Bullets are the points on the card.",
    note: "",
    body: [
      section("Shared Inbox", [
        "One WhatsApp inbox for your entire team",
        "Stop juggling a personal phone and a WhatsApp group. Every conversation lands in one shared inbox where any agent can pick it up, assign it, and leave internal notes the customer never sees.",
      ], [
        "Assign chats to specific agents",
        "Internal notes visible only to your team",
        "Filter by Open, Resolved or Mine",
        "Real-time updates — no refresh needed",
      ]),
      section("AI Auto-Reply", [
        "AI that answers instantly, 24×7",
        "Waboxa replies to common questions in seconds using your own product data — so a lead that messages at 2 AM gets an answer at 2 AM, not the next morning.",
      ], [
        "Replies grounded in your knowledge base",
        "Custom system prompt in your brand's tone",
        "Hands over to a human whenever you want",
        "Every AI reply is logged and editable",
      ]),
      section("Lead Pipeline", [
        "A CRM pipeline that scores itself",
        "Drag leads from New Lead to Won on a visual board. AI reads the conversation and scores each lead on budget, authority, need and timeline.",
      ], [
        "Stages from New Lead to Won or Lost",
        "AI scoring from the conversation",
        "Deal value and days-in-stage on every card",
        "Full activity timeline per lead",
      ]),
      section("Campaigns", [
        "Bulk campaigns that actually get read",
        "Send an approved template to a list of contacts and watch delivery, reads and replies land back in your shared inbox.",
      ], [
        "Send to a segment or your whole contact list",
        "Meta-approved message templates",
        "Live sent, delivered and failed counts",
        "Replies flow straight into the inbox",
      ]),
      section("Analytics", [
        "Know what is working, in real time",
        "Track conversations handled, average response time, leads created, deals won and conversion rate.",
      ], [
        "KPI cards updated as the day goes",
        "Messages sent vs received over time",
        "Leads by stage",
        "Per-agent performance",
      ]),
      section("Knowledge base", [
        "Answers that come from your documents",
        "Upload the price list, the brochure and the policy. The AI looks them up before it replies, and can show where the answer came from.",
      ], [
        "PDFs, pages and FAQs",
        "Answers cite the source",
        "Scoped to this workspace only",
        "Update a document and the next reply uses it",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "contact",
    layout: "article",
    eyebrow: "Contact",
    title: "Let's talk",
    description: "Book a demo, ask a pricing question, or get help connecting your WhatsApp number. A real person replies within one business day.",
    lastUpdated: "",
    intro: "Prefer to reach out directly? Here is where to find us.",
    note: "Already a customer? Raise a ticket from inside your dashboard and support will pick it up there.",
    body: [
      section("Channels", [], [
        "Email us — info@waboxa.com — mailto:info@waboxa.com",
        "Call us — +91 7079000777 — tel:+917079000777",
        "Support hours — Monday to Saturday, 9 AM – 8 PM IST",
      ]),
      section("Offices", [], [
        "Registered Office — MNR Complex, 17th Cross, Sampige Road, Malleshwaram, Bangalore, Karnataka 560003",
        "Patna HQ — House No. 8, Kasturba Path, Axis Bank ATM Compound, Boring Road, Near Jamuna Apartment, Patna, Bihar 800001",
        "Delhi Office — 8, Vaishali Enclave, Pitampura, New Delhi, Delhi 110034",
        "Mumbai Office — Office No. G-139, Haware Fantasia Business Park, Behind Inorbit Mall, Near Vashi Railway Station, Plot No. 47, Sector 30 A, Mumbai, Maharashtra 400705",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "industries",
    layout: "article",
    eyebrow: "Industries",
    title: "Built for the way your industry sells",
    description: "Every sector loses leads on WhatsApp in its own way. Pick yours to see the automation that fixes it.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("What every team gets", [], [
        "AI replies from your documents — Grounded answers in seconds, at any hour.",
        "Leads qualified automatically — Scored on what the customer actually wrote.",
        "A pipeline that updates itself — Stage, owner and history, with no data entry.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "api-docs",
    layout: "article",
    eyebrow: "API",
    title: "Build WhatsApp into whatever you already run",
    description: "A REST API over the same workspace your team uses: send messages, sync contacts and leads, read analytics, and receive every event as a signed webhook.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: [
      section("Concepts", [], [
        "Workspace-scoped keys — Every key belongs to exactly one workspace. A leaked key cannot reach another customer's data.",
        "Messages go through Meta — Sends are relayed to the official WhatsApp Business Cloud API. Session windows and template rules are Meta's.",
        "Webhooks are signed — Inbound events from Meta are checked before they are stored. Outbound webhooks to your systems are signed the same way.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "api-reference",
    layout: "article",
    eyebrow: "API reference",
    title: "Every endpoint, in one page",
    description: "Eight resource groups covering messages, conversations, contacts, leads, campaigns, tickets, the knowledge base and analytics. Authentication and webhooks are covered in the docs.",
    lastUpdated: "",
    intro: "Authenticate with the X-Api-Key header. The key is created in Settings → Webhooks & API.",
    note: "",
    body: [
      section("Templates", ["GET /v1/templates returns the approved WhatsApp templates for this workspace."]),
      section("Contacts", ["GET /v1/contacts lists contacts. POST /v1/contacts creates one."]),
      section("Messages", ["POST /v1/messages sends a session message or a template to a contact on the connected number."]),
      section("Errors", [], [
        "401 — The key is missing or no longer valid.",
        "403 — The plan does not include API access.",
        "429 — The workspace rate limit was reached.",
      ]),
    ].join("\n\n"),
  }),
  page({
    slug: "site-map",
    layout: "article",
    eyebrow: "Site map",
    title: "Every page on this site, in one list",
    description: "Five groups of pages, plus every industry page and every article. If something is published, it is linked from here.",
    lastUpdated: "",
    intro: "",
    note: "",
    body: section("On this site", ["The list of links under this heading is generated from the site. Edit the heading and this paragraph here; the links follow the pages that exist."]),
  }),
];

export const PUBLIC_PAGES: PublicPageDoc[] = [...LEGAL, ...ARTICLES];

export function publicPage(slug: string): PublicPageDoc | undefined {
  return PUBLIC_PAGES.find((doc) => doc.slug === slug);
}
