import { Suspense } from "react";
import { unfinishedTopics } from "@/lib/app-session";
import { ago, progress } from "@/lib/rules";
import { requireOwnerPage } from "@/lib/session";
import { topicList } from "@/lib/service";
import { ContinueButton, NewTopic, Unfinished } from "./chat";
import { Page, SignOut } from "./ui";

async function Topics() {
  const uid = await requireOwnerPage();
  const [topics, unfinished] = await Promise.all([topicList(uid), unfinishedTopics(uid)]);
  const now = new Date();
  return (
    <>
      <NewTopic startOpen={!topics.length && !unfinished.length} />
      <ul className="cards">
        {unfinished.map((u) => (
          <li key={u.sessionId} className="card">
            <p>New topic: “{u.text.length > 80 ? `${u.text.slice(0, 80)}…` : u.text}”</p>
            <div className="row"><Unfinished id={u.sessionId} /></div>
          </li>
        ))}
        {topics.map((t) => {
          const pct = Math.floor(progress(t.levels) * 100);
          return (
            <li key={t.slug} className="card">
              <h2>{t.title}</h2>
              <div className="meter" role="img" aria-label={`${pct}% of the way`}><span style={{ width: `${pct}%` }} /></div>
              <div className="row">
                <span className="muted">{pct}% · {ago(t.updatedAt, now)}</span>
                <span className="push row"><ContinueButton slug={t.slug} /></span>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function Home() {
  return (
    <Page title="Montessori">
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Topics />
        <div className="row foot"><a href="/settings/security">Passkeys</a><SignOut /></div>
      </Suspense>
    </Page>
  );
}
