import { APPLICATION_RECORDS } from './content';

export type Section = [heading: string, body: string];
export interface Page {
  path: string;
  category: string;
  title: string;
  intro: string;
  sections: Section[];
  photo?: string;
}

const projects: {slug: string; decision: string; design: string; test: string}[] = [
  {
    slug: 'travel-visa-platform',
    decision: 'A family applies together. One traveller still owes a document, while the others are ready. What should the customer see, and what can operations move forward?',
    design: 'Keep the order, the payment and each traveller’s application distinct. A payment confirms the commercial step. Eligibility and supporting documents still determine which application can proceed. A shared order gives the team a single place to reconcile those states.',
    test: 'Walk one multi-traveller booking through a missing document, a replacement upload and a repeated payment notification. Check that each traveller has the right next step and that finance sees one payment.',
  },
  {
    slug: 'hospitality-property-inspection',
    decision: 'A guest arrives in an hour. The latest photographs show the bedroom but miss the bathroom. A clean bedroom gives no evidence about the rest of the property.',
    design: 'Use the room checklist to organise the photographs. Distinguish a visible defect from a missing view. The report should show the photograph behind each finding and tell the on-site team when it needs another angle.',
    test: 'Compare reports with a supervisor’s inspection. Review missed defects, unnecessary revisits and missing photographs separately. Each points to a different change in the system.',
  },
  {
    slug: 'manufacturing-demand-forecasting',
    decision: 'A planner has enough stock for an average week. A seasonal peak is approaching and the supplier needs time to deliver. Should the next order go out today?',
    design: 'Combine demand during the replenishment window with a buffer. Subtract usable stock and deliveries due in time. Show forecast error by product so that a planner can challenge an unreliable recommendation before ordering.',
    test: 'Replay previous purchasing dates using only the information available then. Compare shortages and excess stock against the original ordering rule. Review seasonal products separately from steady sellers.',
  },
  {
    slug: 'legal-marketplace-sales',
    decision: 'A representative opens a long account queue. A recent enquiry may deserve attention before a large account that has gone quiet. The team needs a reason to choose.',
    design: 'Put the score, the supporting signals and the next task in the CRM. Keep the source of each signal visible. A representative can then see whether the recommendation reflects fresh activity or an outdated record.',
    test: 'Freeze the queue at a past date and compare the highest-ranked accounts with an equal-sized group from the old queue. Track qualified conversations and inspect promising accounts the ranking missed.',
  },
  {
    slug: 'logistics-review',
    decision: 'A shipment has two conflicting delivery dates. A reviewer knows which one to trust. How can the next review benefit from that correction?',
    design: 'Save the original value, the correction and the reason together. Group repeated exceptions by document type. Before applying a revised rule to live records, replay earlier cases that the previous rule handled correctly.',
    test: 'Hold back a separate batch for evaluation each week. Inspect incorrect approvals as well as unnecessary escalations. Changes in the mix of shipments can disguise a decline in either measure.',
  },
  {
    slug: 'insurance-document-intelligence',
    decision: 'A proposal and its accompanying quote disagree on the insured amount. An underwriter needs to see both figures and the evidence behind them.',
    design: 'Extract each value with its document, page, currency and effective date. Present competing values together for review. Keep an unresolved discrepancy visible when the file moves to a colleague.',
    test: 'Compare extracted values against reviewed files field by field. Include superseded quotes, scanned amendments and documents containing several currencies. Measure how often a conflict passes through unnoticed.',
  },
  {
    slug: 'education-support',
    decision: 'A learner asks about a missed deadline. The published policy covers routine requests, but an exception needs a counsellor with the authority to decide.',
    design: 'Separate questions answerable from approved material from decisions that need judgement. Pass the question, relevant policy and previous steps to the counsellor so the learner can continue the conversation.',
    test: 'Replay support threads with the policy version that applied at the time. Count incorrect answers, repeat contacts and handovers that required the learner to start again.',
  },
  {
    slug: 'consumer-goods-crm',
    decision: 'Several distributors enquire about the same product. Some already have an owner and others appear twice under slightly different names. Which opportunity should the team visit first?',
    design: 'Resolve duplicates before ranking leads. Connect prior orders, recent enquiries and territory ownership to the customer record. Route the strongest opportunities to a named owner with a clear reason for follow-up.',
    test: 'Inspect the first page of each territory’s queue. Compare duplicate calls, time to first contact and qualified opportunities with the existing process. Check how new customers fare when they have little history.',
  },
];

export const cases: Page[] = APPLICATION_RECORDS.map((record, index) => {
  const project = projects[index];
  return {
    path: '/engagements/' + project.slug, category: record.industry, title: record.title,
    intro: record.body, photo: record.photo,
    sections: [['An example decision', project.decision], ['Design approach', project.design], ['How to evaluate it', project.test]],
  };
});

function capability(slug: string, title: string, intro: string, input: string, pilot: string, measure: string): Page {
  return {path: '/expertise/' + slug, category: 'Expertise', title, intro,
    sections: [['What to bring', input], ['First working version', pilot], ['Decision to expand', measure]]};
}

export const capabilities = [
  capability('enterprise-ai', 'Custom enterprise AI systems',
    'Start with a decision someone already makes. Trace the information they use, the action they take and who takes responsibility when the answer is uncertain.',
    'Bring a routine example, an exception and a case two colleagues resolved differently. Include the source records, the eventual decision and the cost of being wrong.',
    'Recreate the decision alongside the current workflow. Show the evidence, let the operator amend the recommendation and record why it changed.',
    'Compare handling time and corrections on equivalent work. Investigate disagreements before extending the system to a second team.'),
  capability('ai-agents', 'AI agents for operations',
    'Give an agent one bounded task, such as preparing a change to a purchase order when a supplier revises a delivery date.',
    'List the records the agent can read, the actions it can propose and the person who can approve each change. Include an example where the supplier corrects their own message.',
    'Read the current order and draft a change. Check whether the order changed during review. After approval, submit once and read back the result.',
    'Interrupt a submission and replay it. Check for duplicate changes, stale approvals and cases where the operator cannot tell what happened.'),
  capability('private-language-models', 'Private language model deployment',
    'Choose where a model runs by tracing what it receives, what it stores and who needs access to its answers.',
    'Map prompts, retrieved passages, logs, backups and support access. Identify the data that must remain inside your environment and the busiest period the service must handle.',
    'Benchmark a small set of representative tasks inside the proposed boundary. Include long documents, concurrent requests and questions the model should decline to answer.',
    'Compare quality, response time and cost per accepted answer. Agree who maintains the model, applies updates and can restore a previous version.'),
  capability('enterprise-search', 'Enterprise search and retrieval',
    'Give teams answers they can check against the exact policy, contract or operating record behind a decision.',
    'Select a collection with an owner, dated revisions and access rules. Collect questions that require more than one source and questions with no documented answer.',
    'Carry permissions into retrieval. Display the governing passage and version beside the answer. Flag conflicts between documents for the owner to resolve.',
    'Score whether the right passage was found separately from whether the answer used it correctly. Repeat the checks after changing a document or revoking access.'),
  capability('legacy-integration', 'Legacy system integration',
    'Connect existing systems even when a critical step still depends on a file export or a person switching between screens.',
    'Bring a sample transaction from each system, its stable identifiers and the team’s current reconciliation procedure. Mark which system owns each field.',
    'Begin with a read-only comparison. Use supported APIs or approved file exchanges, surface unmatched records and prepare an update for human review.',
    'Reconcile every change against the destination. Test repeated files, interrupted writes and corrections that arrive after the original transaction.'),
  capability('demand-forecasting', 'Demand forecasting and replenishment',
    'Turn product demand into a purchasing decision that accounts for delivery time, supply constraints and uncertainty.',
    'Use dated orders, available stock, lead times and promotions. Mark periods when sales were limited by unavailable stock.',
    'Compare a straightforward seasonal baseline with a candidate forecast. Convert both into orders using the same pack sizes, lead times and buffer policy.',
    'Replay ordering cycles and count units short, excess inventory and expedited shipments. Inspect the products responsible for the largest differences.'),
  capability('document-intelligence', 'Document intelligence',
    'Extract the fields that drive a decision and show reviewers exactly where each value came from.',
    'Include clean files, poor scans, handwritten changes and conflicting versions. Identify which fields can stop a transaction and which can wait.',
    'Start with one document family. Return values with page references, compare them with the destination record and send uncertain fields for review.',
    'Measure missed discrepancies by field. A correct address and an incorrect payment amount have different consequences, so set acceptance criteria separately.'),
];

function note(slug: string, title: string, intro: string, sections: Section[]): Page {
  return {path: '/insights/' + slug, category: 'Engineering notes', title, intro, sections};
}

export const notes = [
  note('integration-failures', 'The order changed while the model was thinking',
    'An assistant reads a purchase order and drafts a new delivery date. While a manager reviews it, a colleague cancels the order. The draft is still perfectly plausible.',
    [['Read twice', 'Keep the record version alongside the proposal. Check that version again immediately before writing. If it changed, show the reviewer what moved and ask for a fresh decision.'],
     ['Make retries boring', 'Give the approved action a stable identifier. If the connection drops, check whether the destination accepted it before trying again. A timeout only tells you that an answer failed to arrive.'],
     ['A useful acceptance test', 'Open the order in two windows. Cancel it in one, then approve the draft in the other. The second window should explain the cancellation and leave the order alone.']]),
  note('erp-without-an-api', 'When the ERP has no usable API',
    'Watch someone close yesterday’s accounts. The export they use to reconcile the ledger may already contain the information a new application needs.',
    [['Find a reliable exchange', 'Ask when the export becomes final, which field survives a correction and whether a missing row means deletion. Compare two consecutive exports before designing a connector.'],
     ['Prove the read path', 'Import a closed period and reproduce the totals finance signed off. Put unmatched references in a queue with the original row attached. A person should be able to explain every difference.'],
     ['Introduce writes separately', 'Where an approved import exists, prepare a reviewable batch and retain the receipt. If the only option is a screen, leave the final action with an operator until a stable supported process exists.']]),
  note('agent-recovery', 'What should happen after an agent makes a mistake?',
    'Imagine a delivery change sent to the wrong branch. Turning off the agent prevents another error. The first shipment is still moving.',
    [['Trace the effects', 'Start with the original request and follow the action through the warehouse, carrier and customer notification. Give each destination a receipt and a person who can intervene.'],
     ['Decide what can be reversed', 'A draft can be discarded. A dispatched shipment may require a carrier call. A message already read needs a correction. Write these responses into the workflow before delegating the action.'],
     ['Run a rehearsal', 'Give the duty manager one incorrect reference. Time how long it takes to identify affected records and contact the right owners. Missing receipts are a design defect.']]),
  note('private-model-decision', 'When does a private model make sense?',
    'A team asks to host its own model because contracts contain sensitive terms. The first design question is where else those terms travel.',
    [['Draw the data boundary', 'Trace one clause through extraction, search, prompts, responses, diagnostic logs and backups. A locally hosted model covers only part of that journey.'],
     ['Compare the same work', 'Give each permitted deployment option the same difficult clauses. Have a reviewer mark evidence, omissions and corrections without seeing which model produced the answer.'],
     ['Price the accepted answer', 'Include idle capacity, updates, review time and failed requests. Divide by accepted answers. That figure gives a procurement team a fairer comparison than token price alone.']]),
  note('airline-disruption', 'Connecting the decisions behind a flight disruption',
    'A revised departure time can change a passenger connection, a crew assignment and a gate plan. Each team sees a different part of the same event.',
    [['Start with one connection', 'Replay a past delay using the schedule versions available at the time. Link each onward booking to its inbound flight and show the margin left for a transfer.'],
     ['Keep authority visible', 'Display the timestamp and source beside each estimate. Let the operations controller validate a recovery option before another team communicates it to passengers.'],
     ['Test a second delay', 'Move the arrival again while a recovery plan is open. Identify which proposed alternatives are stale and preserve the decisions that are still valid. This makes a useful first exercise for an airline’s internal engineering team.']]),
  note('visa-order-design', 'A paid order can still have an incomplete application',
    'Consider a family booking with one payment and three travellers. Two have complete paperwork. One needs a replacement photograph. A single order status cannot explain all three.',
    [['Separate the questions', 'Finance needs to know whether the payment settled. Operations needs to know which applications are ready. The traveller needs to know what to do next. Give each question its own state.'],
     ['Connect the evidence', 'Attach the replacement request to the relevant traveller and retain the previous submission. When the new photograph arrives, recheck only the affected application.'],
     ['Make the summary useful', 'A useful summary might read “Payment received. Two applications ready. One photograph needed.” Each statement can link to its own evidence and action.']]),
];

export const trust: Page = {
  path: '/engineering-and-trust', category: 'Delivery', title: 'Engineering & trust',
  intro: 'These are the decisions we work through with your team before a pilot takes on live work. The agreed scope records the controls and responsibilities for your project.',
  sections: [
    ['Where the system runs', 'Compare your cloud, private infrastructure and on-premises options against data restrictions, latency and the people available to operate them. Document where each component runs.'],
    ['Data and access', 'Map what enters the system, who can read it and where copies remain. Agree retention periods, deletion procedures and access reviews for documents, logs and backups.'],
    ['Model evaluation', 'Choose representative cases with the people who handle exceptions. Agree when to ask for human approval, how to record an override and which failures should pause a rollout.'],
    ['Existing applications', 'Identify the source of truth for each field. Test the read path first, then agree how updates are authorised, reconciled and reversed.'],
    ['Ownership and handover', 'Record ownership of deliverables, third-party licences and access to repositories in the agreement. Define what the receiving team needs to build, operate and maintain the system.'],
    ['After launch', 'Name an owner for support, monitoring, escalation and rollback. Set response expectations and review dates in the operating agreement.'],
  ],
};
export const expertise: Page = {path: '/expertise', category: 'The firm', title: 'Engineering expertise', intro: 'Explore a starting point for your project, the records to bring and the evidence to look for before expanding a pilot.', sections: []};
export const contact: Page = {path: '/contact', category: 'Contact', title: 'Discuss a project', intro: 'Bring one process that takes too long, one decision you want to improve or a system your team struggles to connect.', sections: []};
export const pages = [...cases, ...capabilities, ...notes, trust, expertise, contact];
