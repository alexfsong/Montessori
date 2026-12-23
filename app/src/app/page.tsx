import { Suspense } from "react";
import { unfinishedTopics } from "@/lib/app-session";
import { menuLine } from "@/lib/rules";
import { requireOwnerPage } from "@/lib/session";
import { topicList } from "@/lib/service";
import { ContinueButton, NewTopic, Unfinished } from "./chat";
import { Page, SignOut } from "./ui";

async function Topics() {
  const uid = await requireOwnerPage();
  const [topics, unfinished] = await Promise.all([topicList(uid), unfinishedTopics(uid)]);
  return (
    <>
    <div style={{ margin: "14px 0" }}><NewTopic startOpen={!topics.length && !unfinished.length} /></div>
    <ul style={{ listStyle: "none", padding: 0 }}>
      {unfinished.map((u) => (
        <li key={u.sessionId} style={{ margin: "14px 0" }}>
          <p>New topic: “{u.text.length > 80 ? `${u.text.slice(0, 80)}…` : u.text}”</p>
          <Unfinished id={u.sessionId} />
        </li>
      ))}
      {topics.map((t) => (
        <li key={t.slug} style={{ margin: "14px 0" }}>
          <pre style={{ fontSize: 13, overflowX: "auto", margin: "0 0 4px" }}>{menuLine(t)}</pre>
          <ContinueButton slug={t.slug} />
        </li>
      ))}
    </ul>
    </>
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
