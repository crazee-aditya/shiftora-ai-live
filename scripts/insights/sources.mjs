// Where each week's stories may come from. Every story must link to one of these
// hosts, over HTTPS. Feeds were checked on 30 November 2026.
export const SOURCES = [
  { name: 'OpenAI', feed: 'https://openai.com/news/rss.xml', host: 'openai.com' },
  { name: 'Google DeepMind', feed: 'https://deepmind.google/blog/rss.xml', host: 'deepmind.google' },
  { name: 'Google', feed: 'https://blog.google/technology/ai/rss/', host: 'blog.google' },
  { name: 'Google Research', feed: 'https://research.google/blog/rss/', host: 'research.google' },
  { name: 'Microsoft Research', feed: 'https://www.microsoft.com/en-us/research/feed/', host: 'microsoft.com' },
  { name: 'NVIDIA', feed: 'https://blogs.nvidia.com/feed/', host: 'blogs.nvidia.com' },
  { name: 'Mistral AI', feed: 'https://mistral.ai/rss.xml', host: 'mistral.ai' },
  { name: 'Hugging Face', feed: 'https://huggingface.co/blog/feed.xml', host: 'huggingface.co' },
  { name: 'Amazon Web Services', feed: 'https://aws.amazon.com/blogs/machine-learning/feed/', host: 'aws.amazon.com' },
  { name: 'Meta Engineering', feed: 'https://engineering.fb.com/category/ml-applications/feed/', host: 'engineering.fb.com' },
  { name: 'MIT News', feed: 'https://news.mit.edu/rss/topic/artificial-intelligence2', host: 'news.mit.edu' },
  { name: 'Berkeley AI Research', feed: 'https://bair.berkeley.edu/blog/feed.xml', host: 'bair.berkeley.edu' },
  { name: 'MIT Technology Review', feed: 'https://www.technologyreview.com/feed/', host: 'technologyreview.com' },
  { name: 'NIST', feed: 'https://www.nist.gov/news-events/news/rss.xml', host: 'nist.gov' },
];

/* Each topic has a matching picture in public/photos. */
export const TOPICS = ['models', 'research', 'chips', 'robotics', 'policy', 'business'];
