import Link from "next/link";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/session";
import { Page, RemovePasskey } from "../../ui";

async function List() {
  const uid = await requireOwnerPage();
  const keys = await db.select().from(schema.passkeys).where(eq(schema.passkeys.userId, uid));
  return (
    <ul>
      {keys.map((k) => (
        <li key={k.id}>
          {k.label || "Passkey"}, added {k.createdAt.toISOString().slice(0, 10)}
          {k.lastUsedAt ? `, used ${k.lastUsedAt.toISOString().slice(0, 10)}` : ""} <RemovePasskey id={k.id} />
        </li>
      ))}
    </ul>
  );
}

export default function Security() {
  return (
    <Page title="Passkeys">
      <Suspense fallback={<p>Loading…</p>}>
        <List />
      </Suspense>
      <p>Add another device: <a href="/setup">set up a passkey</a>. Keep a spare.</p>
      <p><Link href="/">Back</Link></p>
    </Page>
  );
}
