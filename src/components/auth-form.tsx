"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup" | "forgot";
export function AuthForm({ mode }: { mode: Mode }) {
  const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [busy, setBusy] = useState(false); const router = useRouter();
  const supabase = createClient();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    const data = new FormData(event.currentTarget); const email = String(data.get("email") ?? "").trim(); const password = String(data.get("password") ?? "");
    let result;
    if (mode === "signup") result = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    else if (mode === "login") result = await supabase.auth.signInWithPassword({ email, password });
    else result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/reset-password` });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    if (mode === "signup") setNotice("Check your email to verify your account, then come back to log in.");
    else if (mode === "forgot") setNotice("If an account exists for that email, a reset link is on its way.");
    else router.push("/dashboard");
    router.refresh();
  }
  async function google() { setError(""); const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } }); if (error) setError(error.message); }
  const title = mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back";
  return <main className="form-wrap"><section className="form-card"><Link className="brand" href="/"><span className="brand-mark">G</span>Goal Planner</Link><p className="eyebrow" style={{marginTop:30}}>A clearer month starts here</p><h1 className="title">{title}</h1><p className="subtle">{mode === "forgot" ? "We’ll email you a link to choose a new password." : "Plan your money with less guesswork."}</p>
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      {mode !== "forgot" && <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required /><span className="subtle" style={{fontSize:12}}>Use at least 8 characters.</span></div>}
      {error && <p className="error" role="alert">{error}</p>}{notice && <p className="subtle" role="status">{notice}</p>}
      <button className="button" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Log in"}</button>
    </form>
    {mode !== "forgot" && <><div style={{display:"flex",alignItems:"center",gap:12,margin:"20px 0",color:"#87938b",fontSize:12}}><span style={{height:1,background:"#e6ebe6",flex:1}}/>OR<span style={{height:1,background:"#e6ebe6",flex:1}}/></div><button className="button secondary" style={{width:"100%"}} onClick={google}>Continue with Google</button></>}
    <div className="form-note">{mode === "signup" ? <>Already registered? <Link href="/login" style={{color:"var(--green)"}}>Log in</Link></> : mode === "forgot" ? <Link href="/login" style={{color:"var(--green)"}}>Back to log in</Link> : <><Link href="/forgot-password" style={{color:"var(--green)"}}>Forgot password?</Link><br/>New here? <Link href="/signup" style={{color:"var(--green)"}}>Create an account</Link></>}</div>
    <p className="form-note" style={{fontSize:11}}>Budgeting tool only. Not financial or investment advice.</p>
  </section></main>;
}
