# Research: method for the material and the person

Companion to [research.md](research.md). That file covers method by kind of knowledge,
testing, spacing and feedback; this one covers the **person**: what makes learning
enjoyable, what builds "I can learn this", which individual differences change method,
how a tutor can tell, and how to test a change.

**Sources.** Links were opened or surfaced by search on 2026-12-17; for several I read
only the abstract or search summary, not the full text, and the text says so. Anything
marked *(from memory)* is not linked and should be checked before it is relied on.
Where I extrapolate (most studies are children or classrooms; our learner is an adult
studying alone with an LLM), the text says so.

Verdict scale: **Strong** (meta-analysis or replications agree) · **Supported**
(good evidence, with caveats) · **Plausible** (mechanism and some evidence) ·
**Weak** (single or small studies) · **Doesn't hold up**.

## Q1. Enjoyment and wanting to continue

| Claim | Source | Strength | Verdict |
|---|---|---|---|
| Support for autonomy, competence and relatedness goes with better learning and well-being | [Howard, Slemp & Wang 2024](https://selfdeterminationtheory.org/wp-content/uploads/2024/02/2024_HowardSlempWang_Meta.pdf) (meta-analysis, 637 samples, N≈389k; abstract only read); [Patzak & Zhang 2025](https://link.springer.com/article/10.1007/s10648-025-09994-2) (autonomy support and structure together) | Mostly correlational, students in classes | Supported |
| Competence is the strongest predictor of self-determined motivation, then autonomy, then relatedness | Same literature, per search summary | Correlational | Supported |
| Autonomy support works best together with structure, not instead of it | Patzak & Zhang 2025 | Meta-analysis, inconsistent constructs | Supported |
| Curiosity comes from a felt gap between what one knows and wants to know | Loewenstein 1994 (from memory; summarised in [this review](https://link.springer.com/article/10.1007/s10648-019-09497-x)) | Theory with experiments | Plausible |
| Interest develops from situational to individual interest in phases; repeated resolved curiosity may build it | [Hidi & Renninger 2006 model, via review](https://pmc.ncbi.nlm.nih.gov/articles/PMC7618219) | Review; the curiosity link is a suggestion | Plausible |
| Flow (challenge matched to skill, clear goals, feedback) | Csikszentmihalyi 1990 (from memory) | Mostly self-report | Plausible |
| Showing why material matters to the learner's own goals raises interest | [Hulleman & Harackiewicz 2009 and follow-ups](https://pmc.ncbi.nlm.nih.gov/articles/PMC4610746) (search summary only; school and college students) | Field experiments, some replicated | Supported |

**Can a text conversation produce it on purpose?**
- *Competence:* yes, the most reliably. Questions pitched just above the current level
  that the learner then gets right, and a visible level going up. The pilot's 11/40 →
  20/40 is this working (research.md, pilot data).
- *Autonomy:* yes. Offer a choice of next subskill or of worked example vs. question; let
  the learner say "just tell me". Autonomy without structure doesn't help, so the choice
  is among good options, not "what do you want to do?".
- *Relatedness:* weakly. A chat tutor can be warm, but D8 (explain to a real person) is
  the only relatedness mechanism we have. Treat it as the main one.
- *Curiosity / interest:* yes. Open a topic with the question it answers or a surprising
  case, and link it to the learner's stated goal (the record's `goal` and `context`).
- *Flow:* partly. The tutor can keep difficulty matched; it can't give uninterrupted
  time. Long turns and frequent meta-talk break it.

**What kills it** (mechanisms from the literature above; the specific list is my
inference from D1 and D25 and has not been tested):
- Questions about facts the learner can't know (D25): feels like a quiz, not a conversation.
- Overcorrection and pedantic grading of wording when the idea is right.
- Lectures before the learner has a question (kills the information gap).
- Flattery: undermines the competence signal (research.md, Hattie & Timperley).
- Repeated failure with no path forward; long meta-explanations of the system.

**What this means for the tutor**
- Do: start from the learner's goal; pitch the next question at roughly 70–80% expected
  success *(a common design target, from memory; not verified)*; offer a small real
  choice; say what changed ("you can now trace a request through the whole path").
- Avoid: praise of the person, hint-chains on facts, correcting style over substance,
  explaining the method.

## Q2. "I can learn this"

| Claim | Source | Strength | Verdict |
|---|---|---|---|
| Self-efficacy has four sources: mastery experiences, vicarious experience, verbal persuasion, physiological state; mastery is the strongest | Bandura 1997 (from memory) | Theory with broad support | Supported |
| Self-efficacy and performance are reciprocal; for adults performance → self-efficacy (β≈0.21) is stronger than self-efficacy → performance (β≈0.07) | [Talsma et al. 2018](https://figshare.utas.edu.au/articles/journal_contribution/I_believe_therefore_I_achieve_and_vice_versa_a_meta-analytic_cross-lagged_panel_analysis_of_self-efficacy_and_academic_performance/22962173) (search summary) | Meta-analysis | Strong, and it means: **success builds belief more than belief builds success** |
| Self-efficacy relates more strongly to performance when measured for the specific task | Talsma et al. 2018, per search summary | Meta-analysis | Supported |
| Brief growth-mindset interventions have small average effects on achievement | [Sisk et al. 2018](https://pubmed.ncbi.nlm.nih.gov/29505339/) (two meta-analyses, N≈366k and 57k); Macnamara & Burgoyne 2022, Psychological Bulletin (found by search; link not verified, treat as from memory) | Meta-analyses, skeptical, contested | Supported (small effects) |
| ...but a national preregistered trial found +0.10 GPA overall, concentrated in lower achievers and supportive peer climates | [Yeager et al. 2019](https://pubmed.ncbi.nlm.nih.gov/31391586/) | Large RCT, adolescents | Supported, small, context-dependent |
| Effort/strategy attributions after failure help more than ability attributions | Weiner; Dweck (from memory) | Classic, mixed replications | Plausible |
| Person-directed praise ("you're smart") is weaker than task feedback | Hattie & Timperley 2007 (see research.md) | Strong | Strong |
| Adults' mindset–achievement link is weaker than children's | Sisk et al. 2018 | Meta-analysis | Supported |

**Replication debate in one line:** mindset is not a lever worth a speech. Effects are
small (Sisk, Macnamara) or small and conditional (Yeager). Extrapolating to an adult
learning alone, the safest reading is that it is not worth building around, whereas
real mastery experiences (Talsma) are.

**What this means for the tutor**
- Do: make mastery visible and specific ("last week you couldn't say why the pod was
  pending; now you diagnosed it"); after an error, name the *strategy* that failed or
  the *missing fact* and give the next step ("the scheduler checks resource requests
  first; try that"); say that confusion at this stage is normal when it is true;
  calibrate: success must be real, so keep grading strict (D3/D25 are consistent with this).
- Avoid: mindset lectures; "you're so good at this"; "don't worry, it's easy" (makes
  failure mean something about ability); inflating a verdict to cheer someone up;
  effort praise for no result.

## Q3. Differences between people that matter for method

| Factor | Evidence | Verdict | Change method? |
|---|---|---|---|
| **Prior knowledge** | [Tetzlaff et al. 2025](https://www.pedocs.de/frontdoor.php?source_opus=34113) (meta-analysis, 60 studies, N=5,924, from search summary; this link did not resolve from the sandbox, so unchecked): low-prior learners gain from high assistance (d≈0.51), high-prior learners from low assistance (d≈−0.43 for high assistance). Kalyuga 2007 review (expertise reversal; from memory) | **Strong** | **Yes.** It is the one to adapt on. D7 does this at levels 0–1 using level as proxy; level is per subskill, which is right, since prior knowledge is domain-specific |
| **Goals** | Hulleman & Harackiewicz (above); goal-orientation work (from memory) | Supported for interest; weak for method | Mostly content and order, not method: choose examples and the order from the goal |
| **Reading level / language** | No LLM-tutor study found; plausible from cognitive load | Plausible | Yes, cheaply: match vocabulary and length of the learner's own messages; define terms |
| **Working memory** | Cowan 2001 (from memory); working-memory capacity moderates cognitive-load effects (from memory) | Plausible, hard to measure | Not directly. Keep steps small for everyone; for those who ask to slow down, do |
| **Anxiety** | [Barroso et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8300863) (meta-analysis, 223 studies): math anxiety is negatively related to math achievement; correlational | Supported (correlation); intervention evidence not checked | Yes in tone, not content: lower stakes, no timed pressure, framing of tests as practice (testing effect still applies) |
| **Motivation** | SDT (Q1) | Supported | Yes: autonomy and goal link; short sessions when low |
| **Learning styles** | [Pashler et al. 2008](https://pubmed.ncbi.nlm.nih.gov/26162104/): people state preferences, but virtually no evidence for the needed matching interaction; [Willingham 2018](https://www.aft.org/sites/default/files/ae_summer2018_willingham.pdf) says later work agrees | **Doesn't hold up** | **No.** Never adapt method to "visual/verbal learner". Use whatever representation fits the *content* (a diagram for a topology) |

Caution: anxiety and working-memory findings are from children and test situations;
extrapolating to a self-chosen adult topic is a guess.

**What this means for the tutor**
- Do: adapt on prior knowledge per subskill (existing), on goal for choice of examples,
  on reading level for wording, on stress for tone.
- Avoid: asking learners their style; personality typing; one global "learner type".

## Q4. Telling where someone is, without questionnaires (D3)

None of these needs a questionnaire. Reliability is my judgment, not measured;
validating each is part of Q5.

| Factor | Observable signal in the transcript | Reliability (verdict) | What the tutor does | New record field? |
|---|---|---|---|---|
| Prior knowledge | Whether the learner uses terms correctly unprompted; the diagnostic result; wrong-answer pattern (missing fact vs. wrong model) | High (already used: level, `prompted`, `verdict`) | Worked example vs. question; tell the fact (D25) | No |
| Competence / efficacy | Hedging ("I think", "not sure"), answer length shrinking, "I guess" | Medium (already `confidence`, D3) | Smaller next step after low confidence and a right answer; reassure with evidence | No |
| Miscalibration | High confidence + wrong; low confidence + right | High, objective | Hypercorrection; point out that the knowing is ahead of the feeling | No (both fields exist) |
| Frustration / anxiety | Short curt replies, "I don't know" streaks, "this is stupid", apologies, three wrong in a row | Medium | Switch to a worked example, lower stakes, say that the topic is hard | Maybe: a per-session `mood` note |
| Motivation / interest | Learner asks tangential "why" questions; session length; unprompted continuation; return after a gap | Medium for interest, noisy for return | Follow a tangent briefly, link to the goal | Return days derivable from `sessions`; tangent count would be new |
| Abandonment | Topic with no sessions for N days; sessions ended mid-unit | Medium | In the next session, ask what got in the way, offer to resize the scope | Derivable from `sessions.endedAt` and `subjects.updatedAt` |
| Reading level | Vocabulary and sentence length of the learner's messages; asking for definitions | Low–medium | Match wording | New (a short `style` note could live in `subjects.context`) |
| Goals | Stated at set-up; drift visible in tangents | High when stated | Reorder | Exists (`goal`) |
| Explicit preference | "Just tell me", "give me an example first" | High, since volunteered | Honor it (autonomy); log it | `note` already exists |

A volunteered preference is not a questionnaire, and honoring it is consistent with D3.
Nothing here relies on learning styles. The verdict scale is the Reliability column:
High = use it to act; Medium = act gently and let it accumulate; Low = never act on it alone.

**What this means for the tutor**
- Do: act on the objective signals (miscalibration, wrong-answer pattern, stated goal)
  at once; treat mood and interest signals as hints that need two or more in a row;
  honor volunteered preferences.
- Avoid: any questionnaire or "how are you feeling?" check-in (D3); acting on one curt
  reply; inferring a learner type from style of writing.

## Q5. Testing a change

**For one learner, existing or cheap measures** (from the schema: `skill_state.level`,
`checks`, `sessions`, `due`, `lapses`):

| Measure | What it shows | What it can't show |
|---|---|---|
| Level change per session / per hour | Progress as judged by the tutor | The grader drifted in the pilot (research.md), so it is self-graded |
| Delayed re-test (due reviews, `lapses`) | Retention, the harder measure | Needs weeks; confounded with how the review was set |
| Prompted vs. unprompted correct | Transfer from hints to independence | Small counts per subskill |
| Confidence–correctness agreement | Calibration over time | Needs enough checks |
| Return gap, sessions per week, session length | Wanting to continue, a proxy for enjoyment | Life gets in the way; length may reflect struggle, not enjoyment |
| Abandoned subjects | Failure of fit | Late signal |
| The owner's own rating (opt-in, rare) | Ground truth on enjoyment | Burdens the learner; breaks D3 if routine |

**One learner is a poor experiment.** One person, many confounders; use
within-learner A/B by *subskill* (alternating methods across comparable subskills) only
with a tolerance for noise. Real signal needs several learners.

**Transcript eval (belongs to the "Know if it works" milestone):**
- *Transcripts:* replay saved real sessions (the pilot, dogfooding) as fixed inputs to
  the changed tutor prompt and compare the next tutor turn. Add *simulated learners*
  (an LLM role-playing a beginner, a frustrated learner, an expert, a hedger) to cover
  cases real transcripts lack.
- *Raters:* an LLM judge with a rubric (did it state the missing fact? did it avoid
  flattery? did it change method on the signal?), spot-checked by the owner on a sample.
  Rubric items map one-to-one to the rules in Q1–Q4, so each is a pass/fail check.
- *Limits:* simulated learners are not people and tend to be more cooperative and more
  articulate; an LLM judge shares the tutor's biases (sycophancy). The eval shows the
  tutor follows a rule, **not** that the rule improves learning. Only the learner's
  measures above, over time, show that.

**What this means for the tutor**
- Do: none of this changes what the tutor says in a session. It tells the owner what
  to look at (level change, delayed re-tests, return gaps) and what to build next
  (the transcript eval).
- Avoid: claiming a method change "works" from one learner's level changes or from a
  transcript eval alone; adding a routine rating prompt (D3).

## Design changes this implies

Ordered by expected value. "Small" = prompt/skill text; "large" = schema or server work.

1. **Make success visible and specific** (small). Q2: Talsma — performance builds
   efficacy. At session end and on level-ups, name what the learner can now do
   that they couldn't. Extends D3's silent confidence tracking. Touches `.claude/skills/montessori/SKILL.md`
   and the session summary in `app/src/lib/service.ts`.
2. **Keep the "no flattery, strict grading" rule and state it as an efficacy rule**
   (small). Q2: mindset effects are small, accurate success is what matters. No
   conflict with D3/D25; it supports them. Nothing to change beyond not adding mindset
   talk; at most one line in `.claude/skills/montessori/SKILL.md`.
3. **Respond to frustration signals** (small; 3b is large). Q4/Q1: after a run of wrong answers or
   curt replies, drop to a worked example, say the topic is hard, and shrink the step.
   *Tension with D6/D7:* D7 switches on level, this would also switch on the learner's
   state, so a level-3 learner can get a worked example. Touches
   `.claude/skills/montessori/SKILL.md`. 3b (large, optional): store a per-session
   `mood` note in `app/src/db/schema.ts`; not needed for 3.
4. **Offer small real choices** (small). Q1: autonomy plus structure. Example: "trace one
   request or look at a failing one?" Extends D5's invisible planning without
   making the learner manage it.
5. **Start from the goal** (small). Q1/Q3: open each subskill by linking it to the stated
   goal. Uses existing `goal` and `context`;
   edit `.claude/skills/montessori/SKILL.md` only. Extends D13's scoping around the goal.
6. **Adapt method on state, not just level, for prior knowledge** (small).
   Q3: expertise reversal is the strongest result. D7 is level-based; allow a fast
   learner at level 0 (shown by unprompted correct use) to skip the worked example.
   *Would refine* D7.
7. **Re-engagement after a gap** (large). Q4: return days and abandonment are derivable
   from `sessions`. A greeting that offers to resize the scope. Server change in the
   planner (`app/src/lib/service.ts`, `app/src/lib/rules.ts`). Extends D12's spacing.
8. **Build the transcript eval** (large). Q5, "Know if it works". Required before 3
   and 6 can be judged. Extends D9 (levels follow written rules on logged evidence);
   new files under a future `evals/` directory, none in the skill or `app/` yet.
9. **Learning styles: record the decision not to use them** (small). Q3. Add a D-entry
   if anyone proposes it. Touches `docs/decisions.md` only; extends D3.

Contradictions to call out: item 3 and 6 bend D7 (method by level) toward method by
observed state. Nothing here requires asking questionnaires, so D3 stands. D6 and D25
are consistent with Q1's "pedantry kills enjoyment".

## Open questions

- Does visible-success feedback change return rate for an adult self-learner? No study
  found; needs several real learners.
- What does the tutor do with low-confidence-and-right? Nothing shows which response
  helps.
- Is the 70–80% success target right for LLM dialogue? From memory; untested.
- Are the Q4 signals reliable? Their reliability here is my judgment. Needs labelled
  transcripts.
- Can adult anxiety about a self-chosen topic be detected and does acting on it help?
  Evidence is on children and exams.
- How much weight does relatedness need if D8 is the only mechanism?
- Are the effect sizes above, taken from abstracts and search summaries, as stated in
  the full texts? I did not read the full papers.
