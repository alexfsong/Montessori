import { Suspense } from "react";
import { menuLine } from "@/lib/rules";
import { requireOwnerPage } from "@/lib/session";
import { topicList } from "@/lib/service";
import { ContinueButton } from "./chat";
import { Page, SignOut } from "./ui";

async function Topics() {
  const uid = await requireOwnerPage();
  const topics = await topicList(uid);
  if (!topics.length) return <p>No topics yet. Start one in the chat.</p>;
  return (
    <ul style={{ listStyle: "none", padding: 0 }}>
      {topics.map((t) => (
        <li key={t.slug} style={{ margin: "14px 0" }}>
          <pre style={{ fontSize: 13, overflowX: "auto", margin: "0 0 4px" }}>{menuLine(t)}</pre>
          <ContinueButton slug={t.slug} />
        </li>
      ))}
    </ul>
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
