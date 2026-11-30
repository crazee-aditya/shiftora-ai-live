import type { Story } from './insights';

function randomizer(text: string) {
  let value = 2166136261;
  for (const letter of text) value = Math.imul(value ^ letter.charCodeAt(0), 16777619) >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/* Original line artwork, drawn from the story's own link so each one is different and never changes. */
function linePaths(seed: string) {
  const random = randomizer(seed);
  const [bend, tilt, swell, shift] = [1.2 + random() * 1.8, random() * 1.6 - .8, 60 + random() * 70, random() * 6.28];
  const peak = 250 + random() * 700;
  return Array.from({ length: 34 }, (_, line) => {
    const base = 120 + line * 20;
    let path = '';
    for (let x = -20; x <= 1220; x += 20) {
      const near = Math.exp(-(((x - peak) / 330) ** 2));
      const y = base + tilt * (x - 600) * .12
        - near * swell * (1.5 - line / 34) * (1 + .5 * Math.sin(x * .012 * bend + line * .22 + shift))
        + 9 * Math.sin(x * .006 * bend + line * .3 + shift);
      path += `${path ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
    }
    return path;
  });
}

const PHOTOS = new Set(['models', 'research', 'chips', 'policy', 'business']);

/** `repeat` is true when an earlier story in the issue already uses this topic's photo. */
export function StoryArt({ story, repeat, eager = false }: { story: Story; repeat: boolean; eager?: boolean }) {
  if (!repeat && PHOTOS.has(story.topic)) {
    return <img src={`/photos/topic-${story.topic}.webp`} alt="" width="1200" height="800" loading={eager ? 'eager' : 'lazy'} decoding="async" />;
  }
  return (
    <svg className="story-art" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {linePaths(story.url).map((path, index) => <path d={path} pathLength="1" key={index} />)}
    </svg>
  );
}
