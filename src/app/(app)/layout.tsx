import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/lib/date";
import { AppStateProvider } from "@/context/app-state-context";
import { AppShell } from "@/components/layout/app-shell";
import { Skeleton } from "@/components/ui/skeleton";

function AppBootSkeleton() {
  return (
    <div className="flex min-h-screen bg-[#FAF9F6]">
      <div className="hidden w-[238px] shrink-0 border-r border-[#E7E5DF] bg-[#F6F5F1] p-4 md:block">
        <Skeleton className="h-8 w-36" />
        <div className="mt-8 space-y-2.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  );
}

async function AuthenticatedAppGate({
  children,
}: {
  children: React.ReactNode;
}) {
  // Explicitly wait for an incoming request before Supabase Auth (which reads
  // Date.now() internally for token expiry checks) or reading today's IST date.
  await connection();
  const todayIST = getTodayIST();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: membership } = await supabase
    .from("family_members")
    .select("family_id, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    redirect("/onboarding");
  }

  return (
    <AppStateProvider
      initialUserId={user.id}
      initialUserEmail={user.email ?? ""}
      initialFamilyId={membership.family_id}
      initialRole={membership.role}
      initialTodayIST={todayIST}
    >
      <AppShell>{children}</AppShell>
    </AppStateProvider>
  );
}

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AppBootSkeleton />}>
      <AuthenticatedAppGate>{children}</AuthenticatedAppGate>
    </Suspense>
  );
}
