"use client";

import { ArrowLeft, Trophy } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "@/app/muscu/muscu.module.css";
import BodyMap, { type Level } from "@/components/muscu/BodyMap";
import { BUILTIN_TEMPLATES, EXERCISE_BY_ID, MUSCLE_ORDER, MUSCLES, type Muscle, type Template } from "@/data/exercises";
import type { ClientOverview } from "@/lib/coach-space";
import { readLocalMuscu } from "@/lib/muscu-sync";
import { createBrowserSupabaseClient } from "@/lib/supabase";
import { formatTonnage } from "@/lib/workout";

// Espace coach : le client partage ses données avec un code, le coach suit ses séances,
// ses muscles travaillés et sa nutrition, et lui envoie des séances. Tout passe par
// /api/v1/coach/* ; le client peut couper le partage quand il veut.

type View = "clients" | "coach";
type ClientRow = { id: string; since: string; email: string; name: string };
type CoachRow = { id: string; since: string; email: string };
type Detail = ClientOverview & { email: string };

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
const dateFr = (v: string | number, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) => new Date(v).toLocaleDateString("fr-FR", o);
const GOALS: Record<string, string> = { seche: "Perte de gras", perte: "Perte de poids", maintien: "Maintien", prise_masse: "Prise de muscle", recomposition: "Recomposition" };

export default function CoachApp() {
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("clients");
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [coaches, setCoaches] = useState<CoachRow[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [setup, setSetup] = useState(false);

  useEffect(() => {
    if (location.hash === "#coach") setView("coach");
    if (!supabase) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setToken(data.session?.access_token ?? null); setEmail(data.session?.user.email ?? ""); setReady(true); });
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => { setToken(s?.access_token ?? null); setEmail(s?.user.email ?? ""); });
    return () => l.subscription.unsubscribe();
  }, [supabase]);

  const call = useCallback(async (path: string, init: RequestInit = {}) => {
    const r = await fetch(path, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
    const body = await r.json().catch(() => ({}));
    if (r.status === 501 && body?.setup) setSetup(true);
    if (!r.ok) throw new Error(body?.error || `Erreur ${r.status}`);
    return body;
  }, [token]);

  const refresh = useCallback(async () => {
    try { const b = await call("/api/v1/coach/links"); setClients(b.clients || []); setCoaches(b.coaches || []); setMsg(""); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  }, [call]);
  useEffect(() => { if (token) refresh(); }, [token, refresh]);

  const go = (v: View) => { setView(v); setOpen(null); window.history.replaceState(null, "", "#" + v); };

  return (
    <div className={styles.root}>
      <header className={styles.top}>
        <div className={cx(styles.wrap, styles.topbar)}>
          <div className={styles.brand}>
            <Link href="/app" className={styles.back} aria-label="Retour à Macrolens"><ArrowLeft size={20} className="ic" aria-hidden="true" /></Link>
            <h1>Espace coach</h1><span>suivi des séances et de la nutrition</span>
          </div>
          <nav className={styles.tabs} aria-label="Sections">
            <button type="button" aria-current={view === "clients" ? "page" : undefined} onClick={() => go("clients")}>Mes clients</button>
            <button type="button" aria-current={view === "coach" ? "page" : undefined} onClick={() => go("coach")}>Mon coach</button>
          </nav>
        </div>
      </header>
      <main className={cx(styles.wrap, styles.main)}>
        {!ready ? null : !token ? (
          <div className={styles.empty}>
            <p>Connecte-toi d&apos;abord à ton compte Macrolens (onglet Sauvegarde), puis reviens ici.</p>
            <Link href="/app" className={cx(styles.btn, styles.primary)}>Ouvrir Macrolens</Link>
          </div>
        ) : (
          <>
            {setup && <p className={styles.tip}><strong>Une étape à faire une seule fois :</strong> l&apos;espace coach a besoin de deux petites tables dans Supabase. Ouvre ton projet Supabase, SQL Editor, colle le contenu du fichier <code>supabase/coach.sql</code> et clique sur Run.</p>}
            {msg && !setup && <p className={styles.tip} role="alert">{msg}</p>}
            {view === "clients" && (open
              ? <ClientDetail id={open} call={call} back={() => { setOpen(null); refresh(); }} />
              : <Clients clients={clients} call={call} onOpen={setOpen} refresh={refresh} />)}
            {view === "coach" && <MyCoach coaches={coaches} call={call} refresh={refresh} email={email} />}
          </>
        )}
      </main>
    </div>
  );
}

type Call = (path: string, init?: RequestInit) => Promise<Record<string, unknown>>;

function Clients({ clients, call, onOpen, refresh }: { clients: ClientRow[]; call: Call; onOpen: (id: string) => void; refresh: () => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try { const b = await call("/api/v1/coach/links", { method: "POST", body: JSON.stringify({ code }) }); setCode(""); await refresh(); onOpen(String(b.id)); }
    catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
    setBusy(false);
  }
  return (
    <>
      <div className={styles.head}><div><h2>Mes clients</h2><p className={styles.lede}>Ton client crée un code dans son appli (Espace coach, onglet « Mon coach ») et te le donne. Tu vois alors ses séances, ses muscles travaillés et sa nutrition, et tu peux lui envoyer des séances.</p></div></div>
      <form className={styles.filters} onSubmit={add}>
        <input className={styles.search} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Code du client (8 caractères)" aria-label="Code du client" maxLength={12} autoCapitalize="characters" />
        <button type="submit" className={cx(styles.btn, styles.primary)} disabled={busy || code.replace(/[^A-Z0-9]/gi, "").length !== 8}>Ajouter</button>
      </form>
      {err && <p className={styles.tip} role="alert">{err}</p>}
      {clients.length === 0 ? <div className={styles.empty}>Aucun client pour l&apos;instant.</div> : (
        <div className={styles.grid}>
          {clients.map(c => (
            <button key={c.id} type="button" className={cx(styles.card, styles.cardBtn)} onClick={() => onOpen(c.id)}>
              <div className={styles.cat}><span>Client depuis le {dateFr(c.since)}</span></div>
              <h3>{c.name || c.email}</h3>
              {c.name && <span className={styles.muted}>{c.email}</span>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function weekLevels(per: Record<string, number>): Partial<Record<Muscle, Level>> {
  const l: Partial<Record<Muscle, Level>> = {};
  for (const m of MUSCLE_ORDER) { const v = per[m] ?? 0; l[m] = v >= 8 ? 2 : v > 0 ? 1 : 0; }
  return l;
}

function ClientDetail({ id, call, back }: { id: string; call: Call; back: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setD((await call(`/api/v1/coach/client?id=${id}`)) as unknown as Detail); setErr(""); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [call, id]);
  useEffect(() => { load(); }, [load]);
  if (err) return <><button type="button" className={styles.link} onClick={back}>← Mes clients</button><p className={styles.tip} role="alert">{err}</p></>;
  if (!d) return <p className={styles.muted}>Chargement…</p>;
  const n = d.nutrition;
  const pct = (v: number | null, t: number | null) => (v != null && t ? Math.round((v / t) * 100) : null);
  return (
    <>
      <button type="button" className={styles.link} onClick={back}>← Mes clients</button>
      <div className={styles.head} style={{ marginTop: 10 }}>
        <div><h2>{d.name || d.email}</h2><p className={styles.lede}>{[d.name ? d.email : "", d.goal ? GOALS[d.goal] ?? d.goal : "", d.weightKg ? `${String(d.weightKg).replace(".", ",")} kg` : "", d.program ? `Programme : ${d.program}` : ""].filter(Boolean).join(" · ")}</p></div>
        <button type="button" className={cx(styles.btn, styles.small, styles.danger)} onClick={async () => {
          if (!confirm("Arrêter le suivi de ce client ? Il devra te redonner un code.")) return;
          try { await call(`/api/v1/coach/links?id=${id}`, { method: "DELETE" }); back(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
        }}>Arrêter le suivi</button>
      </div>

      <div className={styles.summary}>
        <div className={styles.stat}><span className={styles.lbl}>Cette semaine</span><span className={styles.big}>{d.weekSessions} séance{d.weekSessions > 1 ? "s" : ""}</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Séries</span><span className={styles.big}>{d.weekSets}</span></div>
        <div className={styles.stat}><span className={styles.lbl}>4 semaines</span><span className={styles.big}>{d.sessions28} séances</span></div>
        <div className={styles.stat}><span className={styles.lbl}>Calories moy.</span><span className={styles.big}>{n.avgKcal ?? "–"}</span>{pct(n.avgKcal, n.targetKcal) != null && <span className={styles.muted}>{pct(n.avgKcal, n.targetKcal)} % de l&apos;objectif ({n.targetKcal})</span>}</div>
        <div className={styles.stat}><span className={styles.lbl}>Protéines moy.</span><span className={styles.big}>{n.avgProtein != null ? `${n.avgProtein} g` : "–"}</span>{pct(n.avgProtein, n.targetProtein) != null && <span className={styles.muted}>{pct(n.avgProtein, n.targetProtein)} % de l&apos;objectif ({n.targetProtein} g)</span>}</div>
      </div>

      <h3 className={styles.section}>Muscles travaillés cette semaine</h3>
      <BodyMap levels={weekLevels(d.perMuscle)} label="Muscles travaillés cette semaine" legend={["8 séries ou plus", "Moins de 8 séries", "Pas travaillé"]} />
      <p className={styles.muted}>{MUSCLE_ORDER.filter(m => (d.perMuscle[m] ?? 0) > 0).map(m => `${MUSCLES[m]} ${String(Math.round((d.perMuscle[m] ?? 0) * 2) / 2).replace(".", ",")}`).join(" · ") || "Aucune série cette semaine."}</p>

      <h3 className={styles.section}>Dernières séances</h3>
      {d.lastWorkouts.length === 0 ? <div className={styles.empty}>Pas encore de séance enregistrée.</div> : (
        <div className={styles.hist}>
          {d.lastWorkouts.map((w, i) => (
            <div key={i} className={styles.histRow}>
              <span><strong>{w.name}</strong><span className={styles.muted}>{dateFr(w.at, { weekday: "long", day: "numeric", month: "long" })} · {w.exercises.join(", ")}</span></span>
              <span className={styles.meta}>
                {w.minutes > 0 && <span className={styles.pill}>{w.minutes} min</span>}
                <span className={styles.pill}>{w.sets} séries</span>
                {w.volume > 0 && <span className={styles.pill}>{formatTonnage(w.volume)}</span>}
                {w.records > 0 && <span className={cx(styles.pill, styles.good)}><Trophy size={14} className="ic" aria-label="Records" /> {w.records}</span>}
              </span>
            </div>
          ))}
        </div>
      )}

      <h3 className={styles.section}>Nutrition des 14 derniers jours</h3>
      {n.days.length === 0 ? <div className={styles.empty}>Aucun repas noté sur cette période.</div> : (
        <table className={styles.detail}><tbody>
          {[...n.days].reverse().map(day => (
            <tr key={day.date}><td><strong>{dateFr(day.date, { weekday: "short", day: "numeric", month: "short" })}</strong>{!day.complete && <span className={styles.muted}> (en cours)</span>}</td>
              <td>{day.energy} kcal{day.targets ? ` / ${day.targets.energy}` : ""} · {Math.round(day.protein)} g prot.{day.targets ? ` / ${day.targets.protein}` : ""}</td></tr>
          ))}
        </tbody></table>
      )}

      <SendTemplate id={id} call={call} sent={d.coachTemplates} reload={load} />
    </>
  );
}

function SendTemplate({ id, call, sent, reload }: { id: string; call: Call; sent: { id: string; name: string }[]; reload: () => void }) {
  const mine = useMemo(() => (typeof window === "undefined" ? [] : readLocalMuscu(localStorage).templates.filter(t => !t.from)), []);
  const options: Template[] = [...mine, ...BUILTIN_TEMPLATES];
  const [pick, setPick] = useState(options[0]?.id ?? "");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const tpl = options.find(t => t.id === pick);
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (!tpl) return;
    try {
      await call("/api/v1/coach/program", { method: "POST", body: JSON.stringify({ link: id, template: { ...tpl, name: name.trim() || tpl.name, note: note.trim() || tpl.note } }) });
      setMsg(`« ${name.trim() || tpl.name} » envoyée : elle apparaît dans l'onglet Muscu de ton client.`); setName(""); setNote(""); reload();
    } catch (x) { setMsg(x instanceof Error ? x.message : String(x)); }
  }
  return (
    <>
      <h3 className={styles.section}>Envoyer une séance</h3>
      <form className={cx(styles.card, styles.form)} onSubmit={send}>
        <label>Séance<select value={pick} onChange={e => setPick(e.target.value)}>
          {mine.length > 0 && <optgroup label="Mes modèles">{mine.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>}
          {[...new Set(BUILTIN_TEMPLATES.map(t => t.group))].map(gr => (
            <optgroup key={gr ?? ""} label={gr ?? "Modèles de départ"}>{BUILTIN_TEMPLATES.filter(t => t.group === gr).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
          ))}
        </select></label>
        {tpl && <ul className={styles.list}>{tpl.items.map((i, k) => <li key={k}>{i.sets} × {i.repsMax ? `${i.reps} à ${i.repsMax}` : i.reps}{EXERCISE_BY_ID[i.exId]?.kind === "temps" ? " s" : ""} · {EXERCISE_BY_ID[i.exId]?.name ?? i.exId}</li>)}</ul>}
        <label>Nom vu par le client (facultatif)<input type="text" value={name} onChange={e => setName(e.target.value)} placeholder={tpl?.name} /></label>
        <label>Message (facultatif)<input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="Ex. : 2 fois cette semaine, garde 2 reps en réserve" /></label>
        <button type="submit" className={cx(styles.btn, styles.primary)}>Envoyer au client</button>
        <p className={styles.muted} style={{ margin: 0 }}>Pour une séance sur mesure, crée-la dans ton onglet Muscu (fais-la, puis « Enregistrer comme modèle ») : elle apparaîtra dans « Mes modèles » ici.</p>
        {msg && <p className={styles.tip} role="status" style={{ margin: 0 }}>{msg}</p>}
      </form>
      {sent.length > 0 && <>
        <h3 className={styles.section}>Séances déjà envoyées</h3>
        <div className={styles.picklist}>
          {sent.map(t => (
            <div key={t.id} className={styles.pick}><span>{t.name}</span>
              <button type="button" className={cx(styles.btn, styles.small, styles.danger)} onClick={async () => {
                if (!confirm(`Retirer « ${t.name} » de l'appli du client ?`)) return;
                try { await call(`/api/v1/coach/program?link=${id}&templateId=${encodeURIComponent(t.id)}`, { method: "DELETE" }); reload(); } catch (x) { setMsg(x instanceof Error ? x.message : String(x)); }
              }}>Retirer</button>
            </div>
          ))}
        </div>
      </>}
    </>
  );
}

function MyCoach({ coaches, call, refresh, email }: { coaches: CoachRow[]; call: Call; refresh: () => void; email: string }) {
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [err, setErr] = useState("");
  return (
    <>
      <div className={styles.head}><div><h2>Mon coach</h2><p className={styles.lede}>Donne un code à ton coach pour qu&apos;il suive tes séances, tes muscles travaillés et ta nutrition, et qu&apos;il t&apos;envoie des séances. Tu peux arrêter le partage quand tu veux.</p></div></div>
      <div className={styles.card}>
        <p style={{ margin: 0 }}>Connecté en tant que <strong>{email}</strong>.</p>
        {code ? (
          <>
            <p style={{ margin: 0 }}>Code à donner à ton coach, valable jusqu&apos;au {dateFr(code.expiresAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} :</p>
            <p className={styles.big} style={{ letterSpacing: ".12em", margin: 0 }}>{code.code.slice(0, 4)} {code.code.slice(4)}</p>
            <button type="button" className={styles.btn} onClick={() => navigator.clipboard?.writeText(code.code)}>Copier le code</button>
          </>
        ) : (
          <button type="button" className={cx(styles.btn, styles.primary)} onClick={async () => {
            setErr("");
            try { setCode((await call("/api/v1/coach/invite", { method: "POST" })) as { code: string; expiresAt: string }); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
          }}>Créer un code pour mon coach</button>
        )}
        <p className={styles.muted} style={{ margin: 0 }}>Ton coach voit : tes séances de musculation, ton programme, ton poids, et le total de calories et de protéines de chaque jour (pas le détail des aliments). Rien d&apos;autre.</p>
        {err && <p className={styles.tip} role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>
      <h3 className={styles.section}>Coachs qui me suivent</h3>
      {coaches.length === 0 ? <div className={styles.empty}>Personne ne suit tes données pour l&apos;instant.</div> : (
        <div className={styles.picklist}>
          {coaches.map(c => (
            <div key={c.id} className={styles.pick}>
              <span><strong>{c.email}</strong><br /><span className={styles.muted}>depuis le {dateFr(c.since)}</span></span>
              <button type="button" className={cx(styles.btn, styles.small, styles.danger)} onClick={async () => {
                if (!confirm("Arrêter de partager tes données avec ce coach ?")) return;
                try { await call(`/api/v1/coach/links?id=${c.id}`, { method: "DELETE" }); refresh(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
              }}>Arrêter le partage</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
