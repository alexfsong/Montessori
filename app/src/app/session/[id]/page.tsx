import Link from "next/link";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { shownTurns } from "@/lib/app-session";
import { requireOwnerPage } from "@/lib/session";
import { loadTurns, ownedSession } from "@/lib/turn-store";
import { Chat } from "../../chat";
import { Page } from "../../ui";

async function Loaded({ params }: { params: Promise<{ id: string }> }) {
  const uid = await requireOwnerPage();
  const s = await ownedSession(uid, (await params).id);
  if (!s) notFound();
  if (s.endedAt) return <Page title="Session ended"><p><Link href="/">Back to your topics</Link></p></Page>;
  const { shown, state } = shownTurns(await loadTurns(s.id));
  const [topic] = s.subjectId ? await db.select({ title: schema.subjects.title }).from(schema.subjects).where(eq(schema.subjects.id, s.subjectId)) : [];
  return <Chat id={s.id} title={topic?.title ?? "New topic"} initial={shown.map(({ seq, role, text }) => ({ seq, role, text }))} initialState={state} />;
}

export default function Session({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main><p className="muted">Loading…</p></main>}>
      <Loaded params={params} />
    </Suspense>
  );
}
