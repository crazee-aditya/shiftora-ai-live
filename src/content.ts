export const FIRM_DESCRIPTION_BODY =
  'Shiftora is an integrated strategy and systems firm operating across world governments and enterprises. Strategy, organization, capital, operations, data, and technology are ordered as one institutional architecture. We advise the course, build the capacity to carry it, and remain through operation until the intended result is in force.';

export const FIRM_DESCRIPTION_CLOSE =
  'Shiftora brings the vantage to see the whole—and the means to make ambition executable.';

export const ESTATE_OPENING_HEADLINE = ['Institutional', 'intelligence.'] as const;

export const HOME_LEDE =
  'We design, build and run AI systems tailored to how your enterprise works.';

export const HOME_ABOUT = {
  title: 'Every enterprise works differently. Its systems should too.',
  body: 'As your partner, Shiftora takes the time to understand your business, then shapes each system around it.',
} as const;

export const HOME_FIRM = {
  title: 'One team, from first idea to everyday use.',
  body: 'Shiftora is an AI engineering company. We don’t sell packaged software. We bring together everything needed to design, build and run a system made for you.',
  skills: [
    { title: 'AI systems', body: 'Models, agents and assistants that support important decisions and everyday work.' },
    { title: 'Data engineering', body: 'Scattered information brought together, so each system has data it can use.' },
    { title: 'Software', body: 'Apps, platforms and operations tools shaped around the people who use them.' },
    { title: 'Integration', body: 'New systems connected to the ERP, CRM and other tools you already use.' },
  ],
} as const;

export const HOME_IMPACT = {
  title: 'See what changes when the system fits.',
  action: 'Explore the work',
} as const;

export const APPLICATIONS = {
  updated: '2026-12-03',
  title: ['The impact of our', 'tailored AI systems'],
  body: 'What becomes possible when our team is put to work on challenges like these.',
  jump: 'See our work',
  indexTitle: ['How our tailored AI', 'has impacted industries'],
} as const;

export interface Application {
  industry: string;
  /** A dark grey picture of the subject, from public/photos. It never shows a client. */
  photo: string;
  title: string;
  body: string;
}

/*
 * Shiftora's own delivered work, from the October 2026 portfolio. The first four lead the page.
 * Keep it anonymous and qualitative: no client names, countries, numbers or measured results.
 */
export const APPLICATION_RECORDS: Application[] = [
  {
    industry: 'Travel',
    photo: 'travel',
    title: 'One platform powering visas across borders',
    body: 'We built the platform that powers the visa journey across countries and channels, from eligibility and documents to pricing, payment and fulfillment. Behind it, a wide network of integrations connects the systems that move each application forward.',
  },
  {
    industry: 'Hospitality',
    photo: 'hospitality',
    title: 'Vision AI behind every guest arrival',
    body: 'We built vision AI that inspects each property before every guest handover and writes the full report itself. Around it, we automated email, gave the operations team its own assistant and re-architected the backend.',
  },
  {
    industry: 'Manufacturing',
    photo: 'manufacturing',
    title: 'Demand intelligence for every product',
    body: 'We built a forecasting system that covers every product and turns expected demand into clear signals for what to reorder and when. Each cycle, it tests its own forecasts and shows the error, so planners know how far to trust them.',
  },
  {
    industry: 'Legal',
    photo: 'legal',
    title: 'Sales intelligence at marketplace scale',
    body: 'We built a system of AI models that scores accounts across a legal marketplace and delivers the results inside its CRM almost instantly. Automated emails and a sales assistant help a large sales floor act on the strongest opportunities.',
  },
  {
    industry: 'Logistics',
    photo: 'logistics',
    title: 'Autonomous review that learns on the job',
    body: 'We built an autonomous review loop for enterprise logistics. Every correction feeds back into the system, and its accuracy, measured week by week, rose as the work continued.',
  },
  {
    industry: 'Insurance',
    photo: 'insurance',
    title: 'AI for the entire underwriting paper trail',
    body: 'We built document intelligence for the paperwork at the heart of underwriting. It reads proposal forms, quotes and supporting documents, then turns them into information teams can use.',
  },
  {
    industry: 'Education',
    photo: 'education',
    title: 'Support infrastructure built for scale',
    body: 'We built the infrastructure that handles incoming questions at scale. It resolves routine requests from start to finish, and passes the rest to a counselor with the full context attached.',
  },
  {
    industry: 'Consumer goods',
    photo: 'consumer-goods',
    title: 'A sales engine built on its own data',
    body: 'We built a custom CRM with lead scoring at its core, based on the company’s own sales data. It brings the strongest business opportunities forward and shows the sales team where to focus.',
  },
];

export const SECURITY_CAPABILITY = {
  label: 'Security engineering',
  path: '/engagements/post-quantum-cryptography-migration',
  service: 'Post-quantum cryptography migration',
  updated: '2026-12-06',
  description: 'Shiftora helps enterprise security teams assess post-quantum readiness, inventory cryptographic dependencies and pilot NIST-standard key exchange and digital signatures.',
  title: 'Preparing for post-quantum cryptography',
  body: 'We’ve built customer platforms that connect to payment providers through APIs. We help teams identify where their systems exchange keys or verify digital signatures, then test NIST-standard post-quantum alternatives before a wider rollout.',
  statement: {
    summary: 'Anthropic and seven other companies are urging organizations to speed up the transition.',
    label: 'Read Anthropic’s statement on X',
    href: 'https://x.com/AnthropicAI/status/2128328091781226844',
  },
  sections: [
    {
      title: 'What changes with post-quantum cryptography?',
      body: 'Post-quantum cryptography (PQC) uses algorithms designed to resist attacks by both conventional and future quantum computers. For an enterprise, migration starts with two questions. How do systems establish shared keys for confidential connections? How do they verify digital signatures on software, documents and messages?',
    },
    {
      title: 'Where should a readiness assessment start?',
      body: 'Choose one business workflow and trace its cryptographic dependencies. For a payment API, that can include the TLS connection to the provider, the certificate used to identify it and the signing keys used to verify callbacks. A cryptographic inventory records which team or vendor controls each dependency, how long the data must stay confidential and what would have to change.',
    },
    {
      title: 'Which NIST standards apply?',
      body: 'ML-KEM (FIPS 203) lets two parties establish a shared secret. ML-DSA (FIPS 204) and SLH-DSA (FIPS 205) are digital signature standards. A migration plan treats key establishment and signing as separate decisions, because they protect different parts of a system.',
    },
    {
      title: 'What does a migration pilot test?',
      body: 'Start with one integration in a test environment. Check whether both ends support the proposed change, measure its effect on latency and message size, and test the rollback path. The results help the team decide which dependencies are ready, which need a vendor change and which to migrate next.',
    },
  ],
  worksheet: {
    title: 'Example readiness worksheet for a payment API',
    intro: 'Illustrative assessment. For one integration, record who controls each dependency, what evidence is available and which decision that evidence supports.',
    rows: [
      { title: 'Customer platform to payment provider', body: 'The platform owner records where TLS terminates and which versions the client supports. Ask the provider for its supported key establishment options. If either endpoint is undocumented, record the owner and the open question before scheduling a pilot.' },
      { title: 'Signed payment notifications', body: 'Where a provider uses digital signatures for callbacks, the provider owns the signing key and the platform verifies the signature. Record the supported signing algorithms, how key rotation is communicated and which versions of the verification library are deployed.' },
      { title: 'Pilot decision', body: 'Agree on an acceptable latency budget and rollback criteria with the application owner before testing. Record the baseline, the pilot result and any incompatible clients. The decision is whether to proceed, repeat the test or wait for a specific vendor dependency.' },
    ],
  },
  sources: [
    { label: 'NIST post-quantum cryptography standards', href: 'https://csrc.nist.gov/projects/post-quantum-cryptography' },
    { label: 'Joint industry statement on the transition', href: 'https://openai.com/index/joint-statement-post-quantum-cryptography/' },
  ],
} as const;

/* Each point reflects how the October 2026 portfolio says an engagement runs. */
export const PARTNER = {
  label: 'How we work together',
  title: 'We’re the right partner when',
  points: [
    { title: 'Your business doesn’t fit a standard product', body: 'We start with the people who do the work. Together, we map how it happens today, then design a system around it.' },
    { title: 'Your existing systems need to stay in place', body: 'Your ERP and CRM can remain your systems of record. We build around them and take care of the integrations.' },
    { title: 'You want a clear first step', body: 'You get a written scope, a timeline and a fixed price. We start with one focused phase before planning the next.' },
    { title: 'You want to know what changed', body: 'We measure where things stand before we build. As the system runs, we compare the results with that starting point.' },
    { title: 'You want to own what gets built', body: 'Every system is built for one client, and you own what we build for you.' },
    { title: 'You need a partner after launch', body: 'We stay while the system is running. What the first phase changes helps us plan the next one together.' },
  ],
} as const;

/* Keep roles general. Never hint at a client, or suggest that any particular work has been won. */
export const CAREERS_PEOPLE = {
  title: 'Engineers who think clearly and build well.',
  lead: 'We’re a technology company looking for technically capable engineers with great articulation skills.',
  body: 'You could join a small team that goes into an entire group of companies, learns how each business works and figures out where AI can help most. You’re comfortable when the answer isn’t clear, ready to do the groundwork and able to explain your thinking simply.',
  roles: [
    { title: 'AI engineers', body: 'Turn models and agents into systems people can rely on every day.' },
    { title: 'Data engineers', body: 'Connect and clean scattered data, then build the pipelines AI depends on.' },
    { title: 'Software engineers', body: 'Build the apps, tools and integrations that bring each system together.' },
    { title: 'Field engineers', body: 'Work closely with each business and turn what you learn into a technical plan.' },
  ],
  apply: {
    title: 'Send your resume and a short video',
    body: 'In two minutes or less, show us something you’ve built and explain the hardest decision behind it. A link to the video is fine.',
  },
} as const;

/* Buttondown's public sign-up address. "shiftora" is the newsletter's username, not a secret. */
export const NEWSLETTER_ACTION = 'https://buttondown.com/api/emails/embed-subscribe/shiftora';

export const INSIGHTS = {
  title: ['The AI frontier,', 'every week'],
  body: 'The AI advances worth knowing about, and what they could mean for your business.',
  jump: 'Read this week’s brief',
  subscribe: 'Subscribe to the newsletter',
  earlier: 'Earlier briefs',
  note: 'Written with AI each week from the sources linked.',
  newsletter: {
    title: 'A sharper view of AI, once a week',
    body: 'One short email on the research, tools and real-world work moving AI forward.',
    action: 'Subscribe',
    note: 'One email a week. Unsubscribe anytime.',
    opened: 'Finish signing up in the new tab, then confirm your email from your inbox.',
  },
} as const;

export const HOME_CONTACT = {
  title: 'Tell us how your business works.',
  action: 'Request appointment',
  href: 'https://cal.com/shiftora.ai/30min',
} as const;

export const FIRM_DESCRIPTION_HIGHLIGHTS = [
  'strategy',
  'systems',
  'world governments',
  'enterprises',
  'result',
  'vantage',
] as const;

export const ENGAGEMENTS_LEGAL_NOTICE =
  'The following disclosure remains subject to continuing legal duties of confidence.';

export const ENGAGEMENTS_INTRO =
  'Selected systems for public authority and enterprise. Architecture alone is disclosed.';

export const ENGAGEMENTS_CLOSE =
  "A Shiftora system is complete when the institution's capacity to decide and act is equal to the responsibility it carries.";

export interface EngagementRecord {
  title: string;
  description: string;
}

export interface EngagementChapter {
  number: string;
  condition: string;
  records: EngagementRecord[];
}

export const ENGAGEMENT_CHAPTERS: EngagementChapter[] = [
  {
    number: '01',
    condition: 'Where nations move',
    records: [
      {
        title: 'Command across a sovereign logistics network',
        description:
          'The sovereign command infrastructure through which a government logistics institution coordinates ports, freight, customs, suppliers, and public authorities across the systems governing national movement.',
      },
      {
        title: 'Govern passage across borders',
        description:
          'An institution’s entire visa IP—policy, eligibility, documentation, pricing, payment, and fulfillment—transformed into agentic systems operating across jurisdictions.',
      },
    ],
  },
  {
    number: '02',
    condition: 'Where institutional knowledge cannot be divided',
    records: [
      {
        title: "Place a legal institution's memory beside every decision",
        description:
          'A sovereign intelligence estate spanning matters, precedent, clients, communications, and commercial knowledge—placing the firm’s institutional memory beside counsel within the bounds of privilege and professional duty.',
      },
      {
        title: 'Keep frontier intelligence inside the institution',
        description:
          'Frontier models, retrieval architectures, and governed data infrastructure deployed within the institution—reasoning across sensitive knowledge without transferring custody, authority, or control.',
      },
    ],
  },
  {
    number: '03',
    condition: 'Where capital takes physical form',
    records: [
      {
        title: 'Govern the making of a city',
        description:
          'The operating fabric of a major developer—from land and construction through inventory, agents, commercial assets, and sales—rendered legible and governable as an urban estate takes form.',
      },
    ],
  },
  {
    number: '04',
    condition: 'Where scale exceeds human attention',
    records: [
      {
        title: 'Make capital answer to strategy',
        description:
          'The financial and operating architecture through which forecasts, obligations, capital allocation, and executive judgment are reconciled—making the next quarter answerable to the next decade.',
      },
      {
        title: 'Put live judgment inside every commercial conversation',
        description:
          'A live commercial intelligence layer interpreting market conditions, account history, institutional policy, and the conversation itself—placing judgment beside the representative while the decision is still forming.',
      },
    ],
  },
];

/* Marked pure so the retired records stay out of the pages' script when nothing uses them. */
export const ENGAGEMENT_NAMES = /* @__PURE__ */ ENGAGEMENT_CHAPTERS.flatMap((chapter) =>
  chapter.records.map((record) => record.title)
);
