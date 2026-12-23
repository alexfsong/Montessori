"use client";
import { useState } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

export const Page = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main>
    <h1>{title}</h1>
    {children}
  </main>
);

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, data: await r.json().catch(() => ({})) };
}

export function SignIn() {
  const [msg, setMsg] = useState("");
  async function go() {
    setMsg("");
    try {
      const o = await post("/api/auth/login/options", {});
      if (!o.ok) return setMsg("Could not start.");
      const response = await startAuthentication({ optionsJSON: o.data.options });
      const v = await post("/api/auth/login/verify", { challengeId: o.data.challengeId, response });
      if (!v.ok) return setMsg("That did not work.");
      window.location.href = "/";
    } catch {
      setMsg("That did not work.");
    }
  }
  return (
    <div className="stack">
      <button className="primary" onClick={go}>Sign in with passkey</button>
      <p className="error">{msg}</p>
    </div>
  );
}

export function Setup() {
  const [secret, setSecret] = useState("");
  const [label, setLabel] = useState("");
  const [msg, setMsg] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      const o = await post("/api/auth/setup/options", { secret });
      if (!o.ok) return setMsg(o.data.error ?? "That did not work.");
      const response = await startRegistration({ optionsJSON: o.data.options });
      const v = await post("/api/auth/setup/verify", { challengeId: o.data.challengeId, response, label });
      if (!v.ok) return setMsg(v.data.error ?? "That did not work.");
      window.location.href = "/";
    } catch {
      setMsg("That did not work.");
    } finally {
      setSecret("");
    }
  }
  return (
    <form onSubmit={go} className="stack">
      <p>Enter the connector secret to add a passkey on this device.</p>
      <input type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Secret" aria-label="Secret" />
      <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name for this device (optional)" aria-label="Name for this device" />
      <button type="submit" className="primary">Add passkey</button>
      <p className="error">{msg}</p>
    </form>
  );
}

export function SignOut() {
  return (
    <button className="quiet" onClick={async () => { await post("/api/auth/logout", {}); window.location.href = "/signin"; }}>Sign out</button>
  );
}

export function RemovePasskey({ id }: { id: string }) {
  const [msg, setMsg] = useState("");
  return (
    <>
      <button
        onClick={async () => {
          const r = await fetch("/api/auth/passkeys", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
          if (r.ok) window.location.reload();
          else setMsg((await r.json().catch(() => ({}))).error ?? "Failed");
        }}
      >
        Remove
      </button>
      <span className="error">{msg}</span>
    </>
  );
}
