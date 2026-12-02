"use client";

import { useCallback, useEffect, useState } from "react";
import { OPENGYM_URL } from "@/lib/opengym";

type LinkedToken = { id: string; label: string | null; app: string; created_at: string; last_used_at: string | null };
type Tr = (key: string) => string;

// Carte « Relier openGym » (Mon compte) : code d'appairage, jeton personnel, applis reliées.
export default function OpenGymLink({ accessToken, tr, locale }: { accessToken: string; tr: Tr; locale: string }) {
  const [tokens, setTokens] = useState<LinkedToken[]>([]);
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [secret, setSecret] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(async (path: string, method = "GET") => {
    const r = await fetch(path, { method, headers: { Authorization: `Bearer ${accessToken}` } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body?.error || `Erreur ${r.status}`);
    return body;
  }, [accessToken]);

  const refresh = useCallback(async () => {
    try { const b = await call("/api/v1/integration/tokens"); setTokens(b.tokens || []); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  }, [call]);
  useEffect(() => { refresh(); }, [refresh]);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setMsg("");
    try { await fn(); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  const makeCode = () => run(async () => { setSecret(""); setCode(await call("/api/v1/integration/pair/code", "POST")); });
  const makeToken = () => run(async () => { setCode(null); const b = await call("/api/v1/integration/tokens", "POST"); setSecret(b.token); await refresh(); });
  const revoke = (id: string) => run(async () => {
    if (!confirm(tr("og.revokeConfirm"))) return;
    await call(`/api/v1/integration/tokens?id=${id}`, "DELETE"); await refresh();
  });
  const copy = (text: string) => { navigator.clipboard?.writeText(text).then(() => setMsg(tr("og.copied")), () => {}); };
  const site = typeof window !== "undefined" ? window.location.origin : "";
  const fmt = (iso: string) => new Date(iso).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="card span-6">
      <h2>{tr("og.title")}</h2>
      <p className="muted">{tr("og.desc")}</p>
      <p className="muted">{tr("og.address")} <strong>{site}</strong></p>
      <div className="row">
        <button className="btn" onClick={makeCode} disabled={busy}>{tr("og.makeCode")}</button>
        <button className="btn secondary" onClick={makeToken} disabled={busy}>{tr("og.makeToken")}</button>
        {OPENGYM_URL && <a className="btn secondary" href={OPENGYM_URL} target="_blank" rel="noopener noreferrer">{tr("og.open")}</a>}
      </div>
      {code && (
        <div className="notice">
          {tr("og.codeIntro")} <strong style={{ fontSize: "1.3em", letterSpacing: 2 }}>{code.code}</strong>
          <br /><span className="muted">{tr("og.codeUntil")} {new Date(code.expiresAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      )}
      {secret && (
        <div className="notice">
          {tr("og.tokenIntro")}
          <div className="row" style={{ marginTop: 6 }}>
            <input readOnly value={secret} onFocus={e => e.currentTarget.select()} />
            <button className="btn secondary" onClick={() => copy(secret)}>{tr("og.copy")}</button>
          </div>
        </div>
      )}
      <h3>{tr("og.linked")}</h3>
      {tokens.length === 0 ? <p className="muted">{tr("og.none")}</p> : (
        <div className="list">
          {tokens.map(t => (
            <div className="item space" key={t.id}>
              <span>
                <strong>{t.label || t.app}</strong>
                <br /><span className="muted">{tr("og.since")} {fmt(t.created_at)} · {t.last_used_at ? `${tr("og.lastRead")} ${fmt(t.last_used_at)}` : tr("og.neverRead")}</span>
              </span>
              <button className="btn danger" onClick={() => revoke(t.id)} disabled={busy}>{tr("og.revoke")}</button>
            </div>
          ))}
        </div>
      )}
      {msg && <p className="notice">{msg}</p>}
    </div>
  );
}
