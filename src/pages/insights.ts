export type Topic = 'models' | 'research' | 'chips' | 'robotics' | 'policy' | 'business';

export interface Story {
  topic: Topic;
  title: string;
  /** One sentence, used in the newsletter. */
  brief: string;
  summary: string;
  why: string;
  source: string;
  published: string;
  url: string;
}

export interface Issue {
  date: string;
  title: string;
  intro: string;
  stories: Story[];
}

/* Issues are written by scripts/insights/generate.mjs. The newest comes first. */
export const ISSUES: Issue[] = Object.values(
  import.meta.glob<Issue>('../content/insights/*.json', { eager: true, import: 'default' }),
).sort((a, b) => b.date.localeCompare(a.date));

export const TOPIC_NAMES: Record<Topic, string> = {
  models: 'Models',
  research: 'Research',
  chips: 'Chips',
  robotics: 'Robotics',
  policy: 'Safety and policy',
  business: 'AI at work',
};

const FORMAT = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const longDate = (date: string) => FORMAT.format(new Date(`${date}T00:00:00Z`));
