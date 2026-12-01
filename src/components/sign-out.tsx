"use client";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export function SignOut() { const router = useRouter(); return <button className="button secondary" onClick={async () => { await createClient().auth.signOut(); router.push("/login"); router.refresh(); }}>Log out</button>; }
