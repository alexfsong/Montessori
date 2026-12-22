// One topic for `npm run try`.
import { createTopic, ownerId } from "../../src/lib/service";

async function main() {
  const r = await createTopic(await ownerId(), {
    title: "Kubernetes",
    goal: "run my own cluster",
    skills: [
      { key: "s1", name: "Pods", can_do: "explain what a pod is" },
      { key: "s2", name: "Services", can_do: "explain how a service finds pods", needs: ["s1"] },
    ],
  });
  process.exit("error" in r ? 1 : 0);
}
void main();
