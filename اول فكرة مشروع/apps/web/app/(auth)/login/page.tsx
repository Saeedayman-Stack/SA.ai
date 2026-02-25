"use client";

import { signIn } from "next-auth/react";
import { motion } from "framer-motion";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-black via-zinc-950 to-purple-950">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-4 w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 shadow-glass backdrop-blur-glass"
      >
        <h1 className="bg-gradient-to-r from-white via-violet-200 to-violet-400 bg-clip-text text-center text-3xl font-semibold text-transparent">
          Welcome to YourPlatformName
        </h1>
        <p className="mt-3 text-center text-sm text-zinc-300">
          Sign in to start building AI-powered apps in minutes.
        </p>

        <div className="mt-8 space-y-3">
          <button
            onClick={() => signIn("google")}
            className="flex w-full items-center justify-center rounded-xl bg-white/90 px-4 py-2 text-sm font-medium text-zinc-900 transition hover:bg-white"
          >
            Continue with Google
          </button>
          <button
            onClick={() => signIn("github")}
            className="flex w-full items-center justify-center rounded-xl border border-white/20 bg-black/40 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-black/60"
          >
            Continue with GitHub
          </button>
        </div>
      </motion.div>
    </main>
  );
}

