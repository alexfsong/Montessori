# Research behind the design

What learning science says about each part of the tutor. Jane Street's skill cites
none of this; the links are to sources checked on 2026-12-06, and the rest are
well-known papers cited from memory.

Person-level questions (enjoyment, self-efficacy, individual differences, how to tell, how to test) are in [research-person.md](research-person.md).

## Summary

| Part | Evidence | Verdict |
|---|---|---|
| Ask instead of tell | Testing effect (Roediger & Karpicke 2006), generation effect, self-explanation (Chi 1989); Chi et al. 2001: tutors barred from explaining did as well | Strong, for learners with some prior knowledge |
| ...but not for complete beginners | Expertise reversal (Kalyuga 2003); Kirschner, Sweller & Clark 2006; productive failure only works with explanation after it ([Sinha & Kapur 2021](https://ouci.dntb.gov.ua/works/4KnMgZq7), g≈0.36) | Use worked examples at levels 0–1 (D7) |
| No answers from the AI | [Bastani et al. 2025, PNAS](https://papers.ssrn.com/abstract=4895486): unrestricted GPT-4 practice +48%, exam −17%; a hint-giving tutor practice +127%, no exam harm | Strong, and specific to LLMs |
| Well-designed AI tutoring works | [Kestin et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12179260/): beat in-class active learning in a physics course, effect ≥0.63 | Supported (single course) |
| How tutoring helps | [VanLehn 2011](https://eric.ed.gov/?id=EJ946764): human tutoring d≈0.79, step-by-step tutoring software 0.76; the benefit comes from frequent interaction, not clever questioning | Supported; Bloom's "2 sigma" is overstated |
| One question, then stop | Wait time (Rowe 1986); learners overuse available hints (Aleven & Koedinger 2000; Baker 2004) | Supported |
| More help after failure, less after success | [Wood, Wood & Middleton 1978](https://scilit.com/publications/1b3be94d465786c25344907b700aa41b), the "contingent shift" rule | Supported |
| Misconceptions | [Chi 2005](https://education.asu.edu/sites/default/files/lcl/emergjlspdf_3.pdf): errors that use the wrong kind of explanation (treating a decentralized process as direct causation) survive questioning; teach the right model explicitly, then contrast | Gap in upstream, addressed in the skill |
| Diagnostic before teaching | Ausubel; the [pretesting effect](https://link.springer.com/doi/10.1007/s10648-023-09814-5): being tested before learning, even failing, helps | Strong |
| Strict, delayed grading | Learning ≠ performance (Soderstrom & Bjork 2015); judgments made after a delay are more accurate (Nelson & Dunlosky 1991) | Strong |
| No flattery | Praise aimed at the person is the least effective feedback (Hattie & Timperley 2007); about a third of feedback interventions harm performance (Kluger & DeNisi 1996); LLM sycophancy (Sharma et al. 2023) | Strong |
| Spacing | Spacing across days (Cepeda 2006/2008); the best gap is roughly 10–20% of how long you want to remember | Right principle; upstream only spaces within a session |
| Interleaving | [Brunmair & Richter 2019](https://pubmed.ncbi.nlm.nih.gov/31556629/): g≈0.42, largest for similar, confusable categories, negative for word lists | Supported, once each item has been learned |
| Visible skill map | Open learner models (Bull & Kay) support reflection, and let the learner contest the model | Supported |
| Mastery before moving on | Mastery learning about +0.5 SD (Kulik et al. 1990) | Supported |
| "4–10 subskills", "0–5" | No direct evidence; fits working-memory limits (Cowan 2001) and is easy to read at a glance | Convention |
| Teach it to be level 5 | Learning by teaching (Fiorella & Mayer 2013); teachable agents (Biswas et al.) | Supported. We use a real person (D8) |
| Devil's advocate on right answers | Weak direct evidence; confident errors are the easiest to correct (hypercorrection, Butterfield & Metcalfe 2001) | Plausible |
| Enjoyment, self-efficacy, individual differences | See [research-person.md](research-person.md) | Learning styles don't hold up; adapt on prior knowledge |

## Method follows the kind of knowledge

The [Knowledge-Learning-Instruction framework](https://kilthub.cmu.edu/articles/journal_contribution/The_knowledge-learning-instruction_framework_bridging_the_science-practice_chasm_to_enhance_robust_student_learning_/6470522)
(Koedinger, Corbett & Perfetti 2012, drawn from 360+ classroom studies) groups
learning into three processes, each needing different teaching:

- **Memory and fluency** (facts, vocabulary, syntax): tell, then spaced retrieval.
- **Induction and refinement** (categories, patterns, telling similar things apart):
  varied examples, contrasting cases, interleaving.
- **Understanding and sense-making** (principles, mechanisms, "why"): explanation,
  argument, self-explanation, Socratic dialogue.

The upstream skill applies the third to everything, which is why some questions felt
pedantic.

## Recent LLM tutoring studies (mixed)

- A Socratic tutor improved support for reasoning but not measured learning, against
  a non-Socratic one ([65 pre-service teachers](https://www.researchgate.net/publication/386547103_The_Impact_of_Large_Language_Models_on_Students_A_Randomised_Study_of_Socratic_vs_Non-Socratic_AI_and_the_Role_of_Step-by-Step_Reasoning_Statements_and_Declarations)).
- [Tutor CoPilot](https://arxiv.org/abs/2410.03017): AI suggestions to human tutors
  raised student mastery 4 percentage points, 9 for weaker tutors. It is a
  human-in-the-loop design.
- [An evaluation taxonomy for AI tutors](https://arxiv.org/abs/2412.09416) (MRBench):
  LLM tutors are fluent but often give the answer away or lack pedagogical depth.
- [A supervisor architecture](https://arxiv.org/html/2608.12292) for stopping a tutor
  from giving answers (2026 preprint), relevant to the separate-grader idea.

## Programming (for the curriculum layer)

- Read before write: [Xie et al. 2019](https://faculty.washington.edu/ajko/papers/Xie2019IntroCSTheoryOfInstruction.pdf)
  — tracing → writing syntax → reading common patterns → writing with patterns.
- Novices who can't trace code can't write it (Lister et al. 2004).
- PRIMM (Sentance et al. 2019); Parsons problems; subgoal-labelled worked examples
  (Margulieux et al.); whole tasks from the start (van Merriënboer, 4C/ID).

## Spaced repetition at scale

- [FSRS](https://pypi.org/project/fsrs) (`pip install fsrs`), the open-source scheduler.
- [Math Academy's FIRe](https://www.justinmath.com/individualized-spaced-repetition-in-hierarchical-knowledge-structures):
  reviews of advanced topics count as partial reviews of their prerequisites, and
  confusable topics are kept apart when new.

## Transfer (for the bridges layer)

- People given an analogous solution mostly fail to use it on a new problem until
  told the two are related (Gick & Holyoak 1980, the radiation and fortress problems).
- Comparing two cases side by side helps the shared principle stand out, more than
  studying each on its own (Gentner, Loewenstein & Thompson 2003).
- Teaching for transfer has two halves: "hugging", making practice look like where it
  will be used, and "bridging", drawing the connection explicitly (Perkins & Salomon
  1988).
- How far knowledge travels depends on how far apart the two contexts are, in subject,
  setting, time and form, so transfer should be measured, not assumed (Barnett & Ceci
  2002).

## Pilot data (Kubernetes, 2026-12-05)

- 8 subskills. 11/40 after the diagnostic, 20/40 after about 5–6 active hours.
- About 144k tokens of context for 9 level points, so roughly 16k tokens per point.
- Reaching 4/5 everywhere would have needed about 410k tokens, past the ~400k
  automatic compaction point.
- One learner and one topic, and the tutor's grading drifted, so treat these as
  rough figures.
