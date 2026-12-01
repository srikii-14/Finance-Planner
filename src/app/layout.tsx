import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Goal Planner", description: "A calmer way to plan your monthly money." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
