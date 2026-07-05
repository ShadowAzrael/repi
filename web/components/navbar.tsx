"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/docs/theme-toggle";
import { motion } from "framer-motion";

export function Navbar() {
  const pathname = usePathname() || "/";

  // The landing page ships its own self-contained navbar (section anchors,
  // theme toggle, GitHub link). Render nothing here so the two don't stack.
  if (pathname === "/") return null;

  return (
    <motion.header 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
    >
      <div className="container flex h-14 items-center max-w-7xl mx-auto px-4">
        <div className="mr-4 flex flex-1">
          <Link
            href="/"
            className="mr-6 flex items-center space-x-2 transition-transform hover:scale-105 active:scale-95 duration-200"
          >
            <Brand size={24} />
            <span className="font-bold inline-block tracking-tight">repi</span>
          </Link>
          <nav className="flex items-center space-x-6 text-sm font-medium">
            <Link
              href="/chats"
              className={`transition-colors duration-200 hover:text-foreground ${pathname === "/chats" ? "text-foreground" : "text-foreground/60"}`}
            >
              Chat
            </Link>
            <Link
              href="/conf"
              className={`transition-colors duration-200 hover:text-foreground ${pathname === "/conf" ? "text-foreground" : "text-foreground/60"}`}
            >
              Config
            </Link>
          </nav>
        </div>
        <ThemeToggle />
      </div>
    </motion.header>
  );
}
