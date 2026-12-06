# Future work

Everything deliberately left out of the MVP. Roughly in priority order within each
section. When something here gets built, record the decision in `decisions.md`.

The web app draft (`web-app.md`) designs several of these in one place: FSRS, the
separate grader, the curriculum layer, implicit review credit and the level-5 loop.

## Next up

- **Daily review in the page itself.** The `sample` page capability lets a page ask
  Claude directly, so the page could run today's 3–5 review questions without a chat
  session. That would be the lowest-friction daily habit, but it would be the page's
  first write and a second place to learn, so it has to stay as simple as the chat
  (D15).
- **A daily nudge.** At most one per day ("5 quick questions, about 4 min"), through a
  scheduled task or a task-list connector.
- **FSRS scheduling** (`fsrs` / `ts-fsrs`) computed in the page, replacing the fixed
  ladder (D12). This also allows a "fading" estimate per subskill.
- **A separate grader.** A second model call that sees only the question and answer,
  not the rapport of the conversation, and labels the verdict. It would audit the
  tutor's labels and catch drift.

## Larger topics

- **Curriculum layer** for things like "how to code": curriculum → topics → subskills,
  as a prerequisite graph. Always work on topics whose prerequisites are mastered.
- **Implicit review credit:** practising an advanced subskill counts as partial review
  of its prerequisites (Math Academy's FIRe).
- **Domain-specific methods**, for example for programming:
  - read before write (tracing → syntax → common patterns → writing with patterns)
  - PRIMM (Predict, Run, Investigate, Modify, Make)
  - Parsons problems (reorder scrambled lines)
  - worked examples with labelled subgoals
  - code execution as ground truth

## Options, off by default

These suit learners who are improving the system, not just learning with it.

- Citations on every new claim
- Explicit confidence ratings (1–5) after each answer
- An AI "naive student" with planted misconceptions, as a practice run before the
  real-person level-5 test
- A visible evidence log in the conversation
- Analytics: retention curves, calibration (how well confidence predicts correctness),
  points per hour

## Measuring whether it works

- Delayed re-tests one week and one month after a subskill reaches its target, to see
  whether levels hold.
- Switch individual features on and off for a topic and compare outcomes. It's a sample
  of one, but still informative.
- Tutor errata: a list of claims the tutor taught that later turned out wrong.

## Human in the loop

- A misconception summary a human mentor or teacher can read before a session.
- A level-5 "explainer" mode: after explaining to someone, the learner shares a
  one-paragraph version that a friend can learn from.
- A shared topic: several learners on the same topic, each with a private learner
  model, and aggregated misconceptions visible to a teacher.

## Tried in v1 and cut

The first dashboard (2026-12-06) had all of these. They were removed because they
left it unclear what to do, or showed machinery that should stay hidden (D15, D17).
Bring one back only with a reason that outweighs that.

- A "Today" card with the number of reviews due and a "Copy start message" button
- "Watch for": the open misconceptions
- "Explain it to someone": the level-5 brief on the page, and a form to report back
- "Where you are": notes on what was covered and what's next
- A drawer per subskill with the checks behind its level, and a re-test request
- Subskills labelled by kind of knowledge
- Faded beads for overdue reviews, and faint beads past the target
- The `inbox` document the page wrote to, and the per-viewer `data/users/<id>/` storage

## Open questions

- Is 4–8 subskills right for every topic, or should size follow measured hours?
- How strict should "unprompted" be? Today the rule is "not within 3 turns of being
  told".
- Should reviews ever be announced, for learners who like knowing?
- Is the page worth keeping, or is the menu in chat enough?
- Reviews only come up when the learner opens that topic. Should the menu hint that
  an untouched topic is fading?
