import type { Article } from "./journal-core";

/**
 * Sample essays shipped with the prototype. They are loaded only when this browser has
 * no saved archive yet; after that the owner's own edits (in localStorage) win.
 */
export const sampleArticles: Article[] = [
  {
    id: "sample-art-of-not-knowing",
    slug: "the-art-of-not-knowing",
    title: "The Art of Not Knowing",
    subtitle: "Why the most honest sentence in any language might be “I am not sure yet.”",
    categories: ["philosophy"],
    tags: ["uncertainty", "humility", "thinking"],
    featuredImage: "/covers/not-knowing.svg",
    publishedAt: "2026-11-28",
    published: true,
    sample: true,
    content: `We are taught to answer quickly. In school the hand that rises first is praised, and in meetings the confident voice tends to win the room. Somewhere along the way, *not knowing* became something to hide.

## A sentence worth practising

There is a quiet courage in saying "I am not sure yet." It keeps a question open long enough for something better than a guess to arrive. The word *yet* matters most: it turns ignorance from a verdict into a direction.

> Certainty is comfortable. Curiosity is useful.

## Three habits of the open mind

- **Hold conclusions loosely.** Treat them as the best map so far, not the territory.
- **Ask what would change your mind.** If nothing could, you have a belief, not a view.
- **Notice the pleasure of being corrected.** It means you now know more than you did.

### The cost of pretending

Pretending to know is expensive. It closes conversations, protects mistakes, and teaches the people around us to pretend as well. A room where nobody is allowed to be unsure is a room where nobody is learning.

---

None of this is an argument for endless doubt. Decisions still have to be made, and some questions deserve firm answers. But the best answers usually come to people who were willing to live, for a while, without one.`,
  },
  {
    id: "sample-telescope-patience",
    slug: "what-the-telescope-taught-patience",
    title: "What the Telescope Taught Patience",
    subtitle: "Light from distant stars is old news by the time it arrives. Science learned to wait for it.",
    categories: ["science"],
    tags: ["astronomy", "evidence", "patience"],
    featuredImage: "/covers/telescope.svg",
    publishedAt: "2026-11-14",
    published: true,
    sample: true,
    content: `When you look at a star you are reading a letter that was posted long ago. The light entering your eye left its source years, sometimes centuries, before you were born. Astronomy is, in this sense, a science of delayed correspondence.

## Evidence arrives slowly

Most discoveries are not flashes of insight but slow accumulations. A wobble in a star's position, measured night after night, eventually reveals a planet that no one can see directly. The method is unglamorous: *observe, record, compare, repeat.*

> A single observation is a rumour. A thousand careful ones become a fact.

## What patience protects us from

1. Mistaking noise for a signal.
2. Falling in love with the first explanation.
3. Forgetting that instruments have limits too.

### The modest instrument

A telescope does not make the universe smaller. It makes our questions more precise. That may be the deepest lesson science offers to everyday life: you rarely need a bigger answer, only a sharper question and the patience to wait for the light.`,
  },
  {
    id: "sample-architecture-of-habit",
    slug: "the-small-architecture-of-habit",
    title: "The Small Architecture of Habit",
    subtitle: "Most of a day is built from decisions we stopped noticing we were making.",
    categories: ["behaviour"],
    tags: ["habits", "attention", "everyday-life"],
    featuredImage: "/covers/habit.svg",
    publishedAt: "2026-10-30",
    published: true,
    sample: true,
    content: `Think about how you made your tea this morning. You probably did not decide anything. The kettle, the cup, the spoon arrived in their usual order, and your mind was somewhere else entirely.

## Habits are saved decisions

A habit is a choice that has been made so many times it no longer needs to be made. This is a gift: it frees attention for things that genuinely require it. It is also a risk, because a habit keeps running long after the reason for it has gone.

> We do not rise to the level of our intentions. We settle into the shape of our routines.

## Small changes, honestly measured

- Change the **environment** before you try to change the will.
- Make the good option the *easy* option, even slightly.
- Attach a new habit to an old one that already happens every day.

### Paying attention, once

Every so often it is worth watching a routine as if it belonged to a stranger. What is it for? Does it still serve you? Most habits survive this inspection. The few that do not are usually the ones worth rebuilding.`,
  },
  {
    id: "sample-rituals-outlive-reasons",
    slug: "why-rituals-outlive-their-reasons",
    title: "Why Rituals Outlive Their Reasons",
    subtitle: "A lamp lit at dusk, a prayer before food: repeated acts that carry meaning across generations.",
    categories: ["religion", "behaviour"],
    tags: ["ritual", "belief", "tradition"],
    featuredImage: "/covers/ritual.svg",
    publishedAt: "2026-10-12",
    published: true,
    sample: true,
    content: `In many homes a small lamp is lit every evening. Ask why, and the answers vary: devotion, memory, habit, or simply "because my grandmother did." The ritual continues either way.

## Meaning that travels

Rituals are one of the oldest technologies for carrying meaning through time. Words change, explanations are forgotten, but a gesture repeated daily can survive centuries. The act itself becomes a kind of container.

> A ritual is a question a community keeps asking, even after it has forgotten the words.

## What rituals do for us

- They mark time, turning an ordinary evening into a threshold.
- They connect the living to people who are no longer here.
- They make feelings that are hard to say into something that can be *done*.

### Belief and practice

It is tempting to think belief comes first and practice follows. Often the order is reversed: people practise first, and understanding arrives later, sometimes much later. Whatever one believes, there is something worth respecting in that patience.`,
  },
  {
    id: "sample-ramanujan-notebooks",
    slug: "ramanujans-notebooks",
    title: "Ramanujan's Notebooks",
    subtitle: "A clerk in Madras, a letter to Cambridge, and the strange persistence of genius without permission.",
    categories: ["people", "science"],
    tags: ["mathematics", "ramanujan", "persistence"],
    featuredImage: "/covers/notebooks.svg",
    publishedAt: "2026-09-25",
    published: true,
    sample: true,
    content: `Srinivasa Ramanujan learned most of his advanced mathematics on his own, working through results in notebooks while earning a living as a clerk in Madras. In 1913 he wrote to the Cambridge mathematician G. H. Hardy, enclosing pages of formulae that looked, at first glance, almost impossible.

## The letter that was nearly ignored

Hardy later admitted that some of the results seemed wild. But he and his colleague J. E. Littlewood studied them closely and concluded that they could only have been written by a mathematician of the highest class. Ramanujan travelled to Cambridge the following year.

> Talent is common. Being recognised is rare. Persisting before recognition is rarer still.

## What the notebooks show

- **Intuition first, proof later.** Ramanujan often saw a result before he could show why it was true.
- **Work without an audience.** Much of it was done with no guarantee anyone would read it.
- **Collaboration across difference.** Hardy's rigour and Ramanujan's intuition improved each other.

### A short life, a long echo

Ramanujan died in 1920, aged just 32. Mathematicians are still working through ideas in his notebooks today. His story is often told as one of pure genius; it is just as much a story about the courage to send the letter.`,
  },
  {
    id: "sample-on-boredom",
    slug: "on-boredom-briefly",
    title: "On Boredom, Briefly",
    subtitle: "The restless feeling we rush to cure may be the mind asking for room.",
    categories: ["philosophy", "behaviour"],
    tags: ["boredom", "attention", "rest"],
    featuredImage: "/covers/boredom.svg",
    publishedAt: "2026-09-03",
    published: true,
    sample: true,
    content: `Boredom has become almost impossible to experience. There is always something to scroll, something to watch, something to answer. The empty minute in a queue is filled before it has a chance to be empty.

## An uncomfortable signal

Boredom feels unpleasant because it is meant to. It is a signal that the present activity is not using us well. The trouble begins when we answer that signal with the nearest distraction instead of a better question: *what would I actually like to be doing?*

> An idle mind is not an empty one. It is a mind that has stopped being told what to think about.

## Letting the minute stay empty

1. Leave the phone in a pocket for one ordinary wait.
2. Notice where your attention drifts when nothing is asking for it.
3. Write down one thought that arrives. Just one.

---

Many people say their best ideas arrive in the shower or on a walk. Perhaps that is because those are the last places where nobody can reach them. Boredom, met briefly and without panic, might be where curiosity starts.`,
  },
  {
    id: "sample-notes-on-sleep",
    slug: "notes-toward-an-essay-on-sleep",
    title: "Notes Toward an Essay on Sleep",
    subtitle: "Unfinished thoughts on the third of our lives we spend elsewhere.",
    categories: ["science", "behaviour"],
    tags: ["sleep", "draft"],
    featuredImage: "/covers/sleep.svg",
    publishedAt: "2026-12-05",
    published: false,
    sample: true,
    content: `## Working notes

- We spend roughly a third of our lives asleep and remember almost none of it.
- Why does a hard problem sometimes look easier in the morning?
- Find a gentler way to write about insomnia.

> Draft: this essay is not published yet.`,
  },
];
