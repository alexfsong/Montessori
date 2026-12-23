"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Markdown } from "./markdown";

interface Shown { seq: number; role: "user" | "assistant"; text: string }
type State = "none" | "inflight" | "done" | "failed";

async function post(url: string, body: unknown = {}) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, data: (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; sessionId?: string } };
}

/** A text box that grows with what you type. Enter sends; Shift+Enter starts a new line. */
function Box(props: React.ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`; // 2: the border
  }, [props.value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      enterKeyHint="send"
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
      }}
      {...props}
    />
  );
}

export function ContinueButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  return (
    <>
      <button
        className="primary"
        onClick={async () => {
          setMsg("");
          const r = await post("/api/sessions", { slug });
          if (r.ok && r.data.sessionId) router.push(`/session/${r.data.sessionId}`);
          else setMsg(r.data.error ?? "Could not open it.");
        }}
      >
        Continue
      </button>
      <span className="error">{msg}</span>
    </>
  );
}

/** New topic: say what you want to learn, and the tutor takes it from there. */
export function NewTopic({ startOpen }: { startOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (!open) return <div><button onClick={() => setOpen(true)}>New topic</button></div>;
  return (
    <form
      className="card"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !text.trim()) return;
        setBusy(true);
        setMsg("");
        const r = await post("/api/sessions", { newTopic: text }).catch(() => null);
        setBusy(false);
        if (!r?.ok || !r.data.sessionId) return setMsg(r?.data.error ?? "Could not start it.");
        router.push(`/session/${r.data.sessionId}`);
        setText(""); // Next keeps this page's state, so coming back would show the old text
        setOpen(false);
      }}
    >
      <label htmlFor="new-topic">What do you want to learn?</label>
      <Box id="new-topic" value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000} placeholder="A topic, and what you want to do with it" disabled={busy} />
      <div className="row">
        <button type="submit" className="primary" disabled={busy || !text.trim()}>Start</button>
        <button type="button" className="quiet" onClick={() => setOpen(false)}>Cancel</button>
        <span className="error">{msg}</span>
      </div>
    </form>
  );
}

/** A new topic that isn't finished yet: go back to it, or drop it. */
export function Unfinished({ id }: { id: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  return (
    <>
      <button className="primary" onClick={() => router.push(`/session/${id}`)}>Continue</button>
      <button
        className="quiet"
        onClick={async () => {
          const r = await post(`/api/sessions/${id}/end`, { discard: true }).catch(() => null);
          if (r?.ok) router.refresh();
          else setMsg("Could not remove it.");
        }}
      >
        Remove
      </button>
      <span className="error">{msg}</span>
    </>
  );
}

export function Chat({ id, title, initial, initialState }: { id: string; title: string; initial: Shown[]; initialState: State }) {
  const router = useRouter();
  const [shown, setShown] = useState<Shown[]>(initial);
  const [state, setState] = useState<State>(initialState);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const pending = useRef<{ clientId: string; message: string } | null>(null);
  const log = useRef<HTMLDivElement>(null);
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
  // A long reply shows from its start, so you don't have to scroll back up to read it.
  useEffect(() => {
    const last = log.current?.lastElementChild;
    if (!last) return;
    void last.scrollIntoView({ behavior: "smooth", block: last.clientHeight > window.innerHeight * 0.6 ? "start" : "end" });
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
    <main className="chat">
      <header className="bar">
        <Link href="/" aria-label="Back to your topics">‹ Topics</Link>
        <h1>{title}</h1>
        <button
          type="button"
          className="quiet"
          disabled={busy}
          onClick={async () => {
            await post(`/api/sessions/${id}/end`);
            router.push("/");
          }}
        >
          Stop for today
        </button>
      </header>
      <div className="log" role="log" ref={log}>
        {shown.map((t, i) => (t.role === "user" ? <div key={`${t.seq}-${i}`} className="mine">{t.text}</div> : <Markdown key={`${t.seq}-${i}`} text={t.text} />))}
        {(busy || state === "inflight") && <p className="thinking">Thinking…</p>}
        {failed && (
          <div className="row">
            <span className="error">{err || "The reply did not finish."}</span> <button onClick={retry}>Retry</button>
          </div>
        )}
      </div>
      {/* The box stays usable while the tutor thinks, so the phone keyboard doesn't close; sending waits. */}
      <form onSubmit={send} className="composer">
        <Box value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer" aria-label="Your answer" />
        <button type="submit" className="primary" disabled={busy || !text.trim()}>Send</button>
      </form>
    </main>
  );
}
