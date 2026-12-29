"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogOut, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createClient } from "@/lib/supabase/client";
import {
  createWorkspaceSchema,
  type CreateWorkspaceFormValues,
} from "@/schemas/family";

export default function OnboardingPage() {
  const router = useRouter();
  const [createError, setCreateError] = useState<string | null>(null);
  const [inviteInput, setInviteInput] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateWorkspaceFormValues>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: "" },
  });

  const handleCreate = async (values: CreateWorkspaceFormValues) => {
    setCreateError(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("create_family_workspace", {
      p_name: values.name.trim(),
    });

    if (error) {
      setCreateError(error.message);
      return;
    }

    toast.success(`Created "${values.name.trim()}" workspace`);
    router.push("/");
    router.refresh();
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    const raw = inviteInput.trim();
    if (!raw) {
      setInviteError("Paste the invitation link or token shared by your family admin.");
      return;
    }

    // Extract token if full URL was pasted
    const match = raw.match(/\/invite\/([a-zA-Z0-9_-]+)/);
    const token = match ? match[1] : raw;

    setJoining(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("accept_family_invite", {
      p_token: token,
    });
    setJoining(false);

    if (error) {
      setInviteError(error.message);
      return;
    }

    toast.success("Joined family workspace!");
    router.push("/");
    router.refresh();
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <AuthShell
      title="Set up your family workspace"
      description="Create a new household workspace as Admin, or join an existing one with an invitation link."
      footer={
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#737A74] hover:text-[#181A18]"
        >
          <LogOut className="size-3.5" />
          Sign out
        </button>
      }
    >
      <Tabs defaultValue="create" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 bg-[#ECEAE3]">
          <TabsTrigger value="create" className="gap-1.5">
            <Users className="size-3.5" />
            Create family
          </TabsTrigger>
          <TabsTrigger value="join" className="gap-1.5">
            <UserPlus className="size-3.5" />
            Join with invite
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create">
          <form onSubmit={handleSubmit(handleCreate)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ob-name" className="text-[12.5px] font-medium">
                Family workspace name
              </Label>
              <Input
                id="ob-name"
                placeholder="e.g., Sharma Family"
                className="h-9.5 bg-white"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.name.message}
                </p>
              )}
              <p className="text-[11.5px] text-[#737A74]">
                You will be assigned as the Family Admin. Currency defaults to INR (₹) and timezone to Asia/Kolkata.
              </p>
            </div>

            {createError && (
              <div className="rounded-lg border border-[#F0C8C8] bg-[#FBEDED] px-3 py-2 text-[12.5px] text-[#B53D3D]">
                {createError}
              </div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9.5 w-full bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Create workspace
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="join">
          <form onSubmit={handleJoin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ob-invite" className="text-[12.5px] font-medium">
                Invitation link or token
              </Label>
              <Input
                id="ob-invite"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                placeholder="https://.../invite/... or token"
                className="h-9.5 bg-white"
              />
              <p className="text-[11.5px] text-[#737A74]">
                Paste the single-use invite link shared with you by your family admin.
              </p>
            </div>

            {inviteError && (
              <div className="rounded-lg border border-[#F0C8C8] bg-[#FBEDED] px-3 py-2 text-[12.5px] text-[#B53D3D]">
                {inviteError}
              </div>
            )}

            <Button
              type="submit"
              disabled={joining}
              className="h-9.5 w-full bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              {joining && <Loader2 className="size-4 animate-spin" />}
              Accept invitation
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </AuthShell>
  );
}
