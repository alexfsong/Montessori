import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { shownTurns } from "@/lib/app-session";
import { requireOwnerPage } from "@/lib/session";
import { loadTurns, ownedSession } from "@/lib/turn-store";
import { Chat } from "../../chat";
import { Page } from "../../ui";

async function Loaded({ params }: { params: Promise<{ id: string }> }) {
  const uid = await requireOwnerPage();
  const s = await ownedSession(uid, (await params).id);
  if (!s) notFound();
  if (s.endedAt) return <p>This session has ended. <Link href="/">Back to your topics</Link>.</p>;
  const { shown, state } = shownTurns(await loadTurns(s.id));
  return <Chat id={s.id} initial={shown.map(({ seq, role, text }) => ({ seq, role, text }))} initialState={state} />;
}

export default function Session({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Page title="Montessori">
      <Suspense fallback={<p>Loading…</p>}>
        <Loaded params={params} />
      </Suspense>
    </Page>
  );
}
