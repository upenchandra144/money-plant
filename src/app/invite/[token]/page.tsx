"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";

interface InvitePreview {
  valid: boolean;
  reason: string | null;
  family_name: string | null;
  role: string | null;
  email_restricted: boolean;
  expires_at: string | null;
}

export default function InvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;

  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const supabase = createClient();
      const [userRes, previewRes] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc("get_invite_preview", { p_token: token }),
      ]);

      if (cancelled) return;
      setSignedInEmail(userRes.data.user?.email ?? null);

      if (previewRes.error) {
        setError(previewRes.error.message);
      } else {
        const row = Array.isArray(previewRes.data)
          ? previewRes.data[0]
          : previewRes.data;
        setPreview(row ?? { valid: false, reason: "Invitation not found.", family_name: null, role: null, email_restricted: false, expires_at: null });
      }
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAccept = async () => {
    setError(null);
    setAccepting(true);
    const supabase = createClient();
    const { error: acceptErr } = await supabase.rpc("accept_family_invite", {
      p_token: token,
    });
    setAccepting(false);

    if (acceptErr) {
      setError(acceptErr.message);
      return;
    }

    toast.success("You joined the family workspace!");
    router.push("/");
    router.refresh();
  };

  if (loading) {
    return (
      <AuthShell
        title="Checking invitation"
        description="Validating your secure family invite link..."
      >
        <div className="flex items-center justify-center py-6">
          <Loader2 className="size-5 animate-spin text-[#1B4332]" />
        </div>
      </AuthShell>
    );
  }

  if (!preview?.valid) {
    return (
      <AuthShell
        title="Invitation unavailable"
        description={preview?.reason ?? "This invitation link is not valid."}
        footer={
          <Link
            href="/login"
            className="font-medium text-[#1B4332] hover:underline"
          >
            Go to sign in
          </Link>
        }
      >
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-[#FBEDED] text-[#B53D3D]">
            <AlertCircle className="size-5" />
          </div>
          <p className="text-[13px] text-[#4B524C]">
            Ask your family admin to generate a fresh invitation link from the Family page.
          </p>
        </div>
      </AuthShell>
    );
  }

  const nextUrl = `/invite/${encodeURIComponent(token)}`;

  return (
    <AuthShell
      title={`Join ${preview.family_name ?? "Family Workspace"}`}
      description="You have been invited to collaborate on shared family expenses."
    >
      <div className="space-y-4">
        <div className="space-y-2.5 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] p-3.5 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="text-[#737A74]">Workspace</span>
            <span className="font-semibold text-[#181A18]">
              {preview.family_name}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#737A74]">Role</span>
            <Badge
              variant="secondary"
              className="bg-[#EBF3EE] font-medium text-[#1B4332]"
            >
              {preview.role}
            </Badge>
          </div>
          {preview.expires_at && (
            <div className="flex items-center justify-between">
              <span className="text-[#737A74]">Valid until</span>
              <span className="tabular-nums text-[#4B524C]">
                {formatDate(preview.expires_at.slice(0, 10))}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-[#F6FAF7] px-3 py-2.5 text-[12px] text-[#4B524C]">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#2D6A4F]" />
          <span>
            You will share family expenses, while your personal Wealth &amp; Portfolio stays strictly private to your account.
          </span>
        </div>

        {preview.email_restricted && (
          <p className="text-[12px] text-[#7C5C12]">
            This invitation is restricted to a specific email address.
          </p>
        )}

        {error && (
          <div className="rounded-lg border border-[#F0C8C8] bg-[#FBEDED] px-3 py-2 text-[12.5px] text-[#B53D3D]">
            {error}
          </div>
        )}

        {signedInEmail ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] text-[#4B524C]">
              <CheckCircle2 className="size-3.5 text-[#1E6F49]" />
              <span>Signed in as {signedInEmail}</span>
            </div>
            <Button
              onClick={handleAccept}
              disabled={accepting}
              className="h-9.5 w-full bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              {accepting && <Loader2 className="size-4 animate-spin" />}
              Accept &amp; join family
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              nativeButton={false}
              render={
                <Link href={`/login?next=${encodeURIComponent(nextUrl)}`} />
              }
              variant="outline"
              className="h-9.5"
            >
              Sign in
            </Button>
            <Button
              nativeButton={false}
              render={
                <Link href={`/signup?next=${encodeURIComponent(nextUrl)}`} />
              }
              className="h-9.5 bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              Create account
            </Button>
          </div>
        )}
      </div>
    </AuthShell>
  );
}
