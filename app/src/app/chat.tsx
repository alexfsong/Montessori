"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface Shown { seq: number; role: "user" | "assistant"; text: string }
type State = "none" | "inflight" | "done" | "failed";

async function post(url: string, body: unknown = {}) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, data: (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; sessionId?: string } };
}

export function ContinueButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  return (
    <>
      <button
        onClick={async () => {
          setMsg("");
          const r = await post("/api/sessions", { slug });
          if (r.ok && r.data.sessionId) router.push(`/session/${r.data.sessionId}`);
          else setMsg(r.data.error ?? "Could not open it.");
        }}
      >
        Continue
      </button>{" "}
      <span style={{ color: "#b00" }}>{msg}</span>
    </>
  );
}

export function Chat({ id, initial, initialState }: { id: string; initial: Shown[]; initialState: State }) {
  const router = useRouter();
  const [shown, setShown] = useState<Shown[]>(initial);
  const [state, setState] = useState<State>(initialState);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const pending = useRef<{ clientId: string; message: string } | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const refresh = useCallback(async () => {
    const r = await fetch(`/api/sessions/${id}`);
    if (!r.ok) return null;
    const d = (await r.json()) as { shown: Shown[]; state: State };
    setShown(d.shown);
    setState(d.state);
    return d;
  }, [id]);

  const run = useCallback(
    async (url: string, body?: unknown) => {
      setBusy(true);
      setErr("");
      try {
        const r = await post(url, body);
        if (!r.ok || r.data.ok === false) setErr(r.data.error ?? "That did not work.");
        else pending.current = null;
      } catch {
        setErr("The connection dropped.");
      }
      await refresh();
      setBusy(false);
    },
    [refresh],
  );

  // A session that has no reply yet (just opened, or the last reply failed) asks for one once.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (initialState === "failed") void Promise.resolve().then(() => run(`/api/sessions/${id}/retry`));
  }, [id, initialState, run]);

  // Another device or tab may be waiting on a reply: look again until it lands.
  useEffect(() => {
    if (state !== "inflight" || busy) return;
    const t = setInterval(() => void refresh(), 3000);
    return () => clearInterval(t);
  }, [state, busy, refresh]);

  // Braces matter: newer browsers return a promise from scrollIntoView, and React would call it as the cleanup.
  useEffect(() => {
    void bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [shown, busy]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    pending.current = { clientId: crypto.randomUUID(), message };
    setShown((s) => [...s, { seq: -1, role: "user", text: message }]);
    setText("");
    void run(`/api/sessions/${id}/messages`, pending.current);
  }

  const retry = () => (pending.current ? run(`/api/sessions/${id}/messages`, pending.current) : run(`/api/sessions/${id}/retry`));
  const failed = !busy && (state === "failed" || !!err);

  return (
    <div>
      <div style={{ minHeight: "50vh" }}>
        {shown.map((t, i) => (
          <p key={`${t.seq}-${i}`} style={{ whiteSpace: "pre-wrap", background: t.role === "user" ? "#f3f1ec" : "transparent", padding: t.role === "user" ? "8px 12px" : 0, borderRadius: 8 }}>
            {t.text}
          </p>
        ))}
        {busy && <p style={{ color: "#777" }}>…</p>}
        {failed && (
          <p>
            <span style={{ color: "#b00" }}>{err || "The reply did not finish."}</span> <button onClick={retry}>Retry</button>
          </p>
        )}
        <div ref={bottom} />
      </div>
      <form onSubmit={send} style={{ position: "sticky", bottom: 0, background: "#fff", paddingBottom: 12 }}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          style={{ width: "100%", fontSize: 16 }}
          placeholder="Your answer"
          disabled={busy}
        />
        <button type="submit" disabled={busy || !text.trim()}>Send</button>{" "}
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            await post(`/api/sessions/${id}/end`);
            router.push("/");
          }}
        >
          Stop for today
        </button>
      </form>
    </div>
  );
}
