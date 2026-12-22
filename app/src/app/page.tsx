import { Suspense } from "react";
import { menuLine } from "@/lib/rules";
import { requireOwnerPage } from "@/lib/session";
import { topicList } from "@/lib/service";
import { Page, SignOut } from "./ui";

async function Topics() {
  const uid = await requireOwnerPage();
  const topics = await topicList(uid);
  if (!topics.length) return <p>No topics yet. Start one in the chat.</p>;
  return (
    <pre style={{ fontSize: 14, overflowX: "auto" }}>{topics.map((t) => menuLine(t)).join("\n")}</pre>
  );
}

export default function Home() {
  return (
    <Page title="Montessori">
      <Suspense fallback={<p>Loading…</p>}>
        <Topics />
        <p><a href="/settings/security">Passkeys</a> · <SignOut /></p>
      </Suspense>
    </Page>
  );
}
