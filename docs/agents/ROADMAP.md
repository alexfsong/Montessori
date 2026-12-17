# Roadmap

Humans own this file; agents propose changes in PRs. `/groom` turns roadmap items into issues, and every proposal
names the goal or milestone it serves. Parked ideas live in `docs/future-work.md`: grooming proposes from there
only when an idea serves a goal below.

## North star

Anyone can feel they can learn anything, and enjoy doing it. Montessori is a layer that passes what LLMs know (very
nearly all written knowledge) on to people, in the most engaging, rewarding and effective way we can make it, for
people who want supplemental or primary education and can't afford a tutor or a school. The first learners after
the owner are adults learning on their own.

## Goals

1. **Learning feels possible.** Someone who starts a topic comes away believing "I can learn this", whatever their
   background.
2. **It's enjoyable.** People stay because they want to, not because of streaks or badges. The bar is the pilot in
   `docs/decisions.md` D1: with a ~100-line Socratic skill that didn't overdirect and let the model's knowledge do
   the work, the owner stayed absorbed in Kubernetes for 5–6 hours (levels 11/40 → 20/40) and wanted to continue.
3. **It sticks.** What you learn still holds on re-tests a week and a month later.
4. **The right method for the material and for the person.** Questioning suits principles but turns pedantic on
   facts (the model-benchmarks pilot, D25). How to teach should depend on what is being learned and who is learning
   it. This is partly open research: see the research milestone.
5. **Simple.** The model already knows almost everything. Before adding machinery, ask whether the model would do
   it well unaided. Simple is a test for overengineering, not a line count. Machinery stays out of sight (D2, D17).
6. **Easy to reach.** A web app that works the way people expect, with nothing to install or set up (D19).

Cost is not a goal yet. It's revisited once enough people use it; the server already logs what sessions cost.

## Milestones

In order. Each one exists because a goal needs it.

- [x] **The record lives on a server** (D27): levels, reviews, misconceptions and spending, with the chat as one way in.
- [ ] **Checks agents can trust.** `scripts/verify` runs the type check, lint and tests of the level, review and
  misconception rules. Nothing else can be built safely without it.
- [ ] **Research: what works for this material and this person** (goals 1, 2, 4). `docs/research.md` covers
  method by kind of knowledge. It doesn't yet cover what makes learning enjoyable, what builds "I can learn this",
  or which differences between people matter (prior knowledge does; "learning styles" doesn't hold up). Done when
  each question has sources, a verdict and the design changes it implies, and the owner has reviewed them.
- [ ] **Know if it works** (goals 1–3). A measure for each goal that the owner can see for their own topics, such as
  delayed re-tests and return days. It comes before the bigger changes, so we can tell whether they helped.
- [ ] **Web app, for the owner** (goal 6). The same tutor in a browser, against the same record (`docs/web-app.md`).
  Done when the owner would rather use it than the chat.
- [ ] **Teaching that adapts to the person** (goal 4). Designed from the research; specced after it, not before.
- [ ] **Open to any adult** (goals 1, 6). Invitations and sign-in. Done when someone the owner invites learns a topic
  with no help from them.
