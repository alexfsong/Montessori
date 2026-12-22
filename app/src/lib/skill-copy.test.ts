import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { SKILL } from "../generated/skill";

test("skill copy matches the skill file", { skip: !existsSync("../.claude/skills/montessori/SKILL.md") }, () => {
  assert.equal(SKILL, readFileSync("../.claude/skills/montessori/SKILL.md", "utf8"));
});
