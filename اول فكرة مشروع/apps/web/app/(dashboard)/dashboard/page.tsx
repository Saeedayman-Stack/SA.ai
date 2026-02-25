"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";

interface Project {
  id: string;
  name: string;
  description?: string | null;
  is_public: boolean;
  deployed_url?: string | null;
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const router = useRouter();
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status === "unauthenticated") {
      void signIn(undefined, { callbackUrl: "/dashboard" });
      return;
    }
    if (status !== "authenticated" || !session?.user?.email) return;

    const load = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/projects`,
          {
            headers: {
              "x-user-email": session.user.email
            }
          }
        );
        if (res.ok) {
          const data = (await res.json()) as Project[];
          setProjects(data);
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [session?.user?.email, status]);

  const createProject = async () => {
    if (!name.trim() || !session?.user?.email) return;
    setCreating(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/projects`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-user-email": session.user.email
          },
          body: JSON.stringify({
            name,
            description
          })
        }
      );
      if (res.ok) {
        const project = (await res.json()) as Project;
        setProjects((prev) => [project, ...prev]);
        setName("");
        setDescription("");
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <section className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-5 shadow-glass backdrop-blur-glass">
        <h2 className="text-sm font-semibold text-zinc-100">
          Start a new project
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Describe your app idea and we&apos;ll scaffold the first version with
          AI.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-[2fr,3fr,auto]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name"
            className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-zinc-100 outline-none ring-0 focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
            className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-zinc-100 outline-none ring-0 focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <button
            disabled={creating}
            onClick={createProject}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white shadow-glass hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? "Creating..." : "Create"}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-black/40 p-5 shadow-glass backdrop-blur-glass">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Your projects</h2>
        </div>
        {loading ? (
          <p className="mt-4 text-xs text-zinc-400">Loading projects…</p>
        ) : projects.length === 0 ? (
          <p className="mt-4 text-xs text-zinc-400">
            No projects yet. Create your first one above.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => router.push(`/editor/${project.id}`)}
                className="flex flex-col items-start rounded-xl border border-white/10 bg-white/5 p-4 text-left text-sm text-zinc-100 hover:border-accent hover:bg-accent-soft"
              >
                <span className="font-medium">{project.name}</span>
                {project.description && (
                  <span className="mt-1 text-xs text-zinc-400">
                    {project.description}
                  </span>
                )}
                {project.deployed_url && (
                  <span className="mt-2 text-[11px] text-emerald-400">
                    Deployed at {project.deployed_url}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

