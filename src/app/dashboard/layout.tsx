import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { RecurringRunner } from "@/components/recurring-runner";
export default async function DashboardLayout({ children }: { children: React.ReactNode }) { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); if (!user) redirect("/login"); return <AppShell email={user.email ?? "Your account"}><RecurringRunner/>{children}</AppShell>; }
