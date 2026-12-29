"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppState } from "@/context/app-state-context";
import {
  inviteMemberSchema,
  type InviteMemberFormValues,
} from "@/schemas/family";
import { formatDate } from "@/lib/format";
import type { MemberRole } from "@/types/finance";

export function FamilyView() {
  const {
    loading,
    todayIST,
    workspaceName,
    isAdmin,
    members,
    invites,
    updateWorkspaceName,
    createInvite,
    revokeInvite,
  } = useAppState();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const nameInput = nameDraft ?? workspaceName;

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteMemberFormValues>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: {
      role: "Member",
      invitedEmail: "",
      expiresInDays: 7,
    },
  });

  const onCreateInvite = async (values: InviteMemberFormValues) => {
    const res = await createInvite({
      role: values.role,
      invitedEmail: values.invitedEmail || undefined,
      expiresInDays: values.expiresInDays,
    });

    if (!res.ok || !res.data) {
      toast.error(res.error ?? "Unable to create invitation.");
      return;
    }

    setGeneratedLink(res.data.url);
    setCopied(false);
    toast.success("Secure single-use invite link generated");
  };

  const handleCopy = async () => {
    if (!generatedLink) return;
    try {
      await navigator.clipboard.writeText(generatedLink);
      setCopied(true);
      toast.success("Invite link copied — ready to share via WhatsApp or chat");
    } catch {
      toast.error("Copy failed. Select and copy the link manually.");
    }
  };

  const handleRevoke = async (inviteId: string) => {
    const res = await revokeInvite(inviteId);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to revoke invite.");
    } else {
      toast.success("Invitation revoked");
    }
  };

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      toast.error("Workspace name must be at least 2 characters.");
      return;
    }
    setSavingName(true);
    const res = await updateWorkspaceName(trimmed);
    setSavingName(false);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to rename workspace.");
    } else {
      toast.success(`Workspace renamed to "${trimmed}"`);
      setNameDraft(null);
    }
  };

  const pendingInvites = invites.filter((i) => !i.usedAt && !i.revokedAt);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-60 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Household Workspace"
        title="Family"
        description="Manage family members, roles, and single-use invitation links. Display names are shared for expense attribution; private emails are never exposed to other members."
        actions={
          isAdmin ? (
            <Button
              onClick={() => {
                setGeneratedLink(null);
                setCopied(false);
                reset({ role: "Member", invitedEmail: "", expiresInDays: 7 });
                setInviteOpen(true);
              }}
              className="bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              <UserPlus className="size-4" />
              Create Invite Link
            </Button>
          ) : undefined
        }
      />

      {/* Workspace Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#737A74]">
            <Users className="size-4 text-[#2D6A4F]" />
            Workspace
          </div>
          <p className="mt-2 text-[18px] font-semibold text-[#181A18]">
            {workspaceName}
          </p>
          <p className="mt-0.5 text-[12px] text-[#737A74]">
            INR (₹) · Asia/Kolkata
          </p>
        </div>
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4">
          <div className="text-[12px] font-medium text-[#737A74]">
            Family members
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-semibold text-[#181A18]">
            {members.length}
          </p>
          <p className="mt-0.5 text-[12px] text-[#737A74]">
            Shared access to family expenses
          </p>
        </div>
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4">
          <div className="text-[12px] font-medium text-[#737A74]">
            Pending invitations
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-semibold text-[#181A18]">
            {isAdmin ? pendingInvites.length : "—"}
          </p>
          <p className="mt-0.5 text-[12px] text-[#737A74]">
            {isAdmin ? "Single-use 7-day tokens" : "Visible to Family Admins"}
          </p>
        </div>
      </div>

      {/* Member Directory (display names only — no private emails) */}
      <div className="rounded-lg border border-[#E7E5DF] bg-white">
        <div className="border-b border-[#E7E5DF] px-4 py-3.5 sm:px-5">
          <h2 className="text-[14.5px] font-semibold text-[#181A18]">
            Family roster
          </h2>
          <p className="text-[12px] text-[#737A74]">
            Personal / Family Shared is a classification — all members can view all family expenses.
          </p>
        </div>

        <div className="divide-y divide-[#F0EEE8]">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold text-white"
                  style={{ backgroundColor: member.avatarColor }}
                >
                  {member.initials}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-[#181A18]">
                      {member.name}
                    </span>
                    <Badge
                      variant="secondary"
                      className={
                        member.role === "Admin"
                          ? "bg-[#EBF3EE] text-[11px] font-medium text-[#1B4332]"
                          : "bg-[#F3F2EE] text-[11px] font-medium text-[#4B524C]"
                      }
                    >
                      {member.role}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#737A74]">
                    Active family member
                  </p>
                </div>
              </div>

              <div className="text-[12px] text-[#737A74] sm:text-right">
                Joined{" "}
                <span className="tabular-nums font-medium text-[#4B524C]">
                  {formatDate(member.joinedAt, "dd MMM yyyy")}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Admin-only Pending Invitations */}
      {isAdmin && (
        <div className="rounded-lg border border-[#E7E5DF] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5DF] px-4 py-3.5 sm:px-5">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#181A18]">
                Pending invitations
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Only SHA-256 token hashes are stored in PostgreSQL. Share generated links manually via WhatsApp or chat.
              </p>
            </div>
          </div>

          {pendingInvites.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-[#737A74]">
              No active invitations. Click &ldquo;Create Invite Link&rdquo; to invite a family member.
            </div>
          ) : (
            <div className="divide-y divide-[#F0EEE8]">
              {pendingInvites.map((inv) => {
                const expired = inv.expiresAt.slice(0, 10) < todayIST;
                return (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Link2 className="size-3.5 text-[#2D6A4F]" />
                        <span className="text-[13px] font-medium text-[#181A18]">
                          {inv.invitedEmail ?? "Any email (link holder)"}
                        </span>
                        <Badge
                          variant="secondary"
                          className="bg-[#F3F2EE] text-[10.5px] font-medium text-[#4B524C]"
                        >
                          {inv.role}
                        </Badge>
                        {expired && (
                          <Badge
                            variant="secondary"
                            className="bg-[#FBEDED] text-[10.5px] font-medium text-[#B53D3D]"
                          >
                            Expired
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#737A74]">
                        Expires {formatDate(inv.expiresAt.slice(0, 10))}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => void handleRevoke(inv.id)}
                      className="text-[#B53D3D] hover:bg-[#FBEDED]"
                    >
                      <Trash2 className="size-3.5" />
                      Revoke
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Workspace Settings & Privacy Card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleSaveWorkspace}
          className="space-y-4 rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5"
        >
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Workspace settings
            </h2>
            <p className="text-[12px] text-[#737A74]">
              {isAdmin
                ? "Rename your family workspace."
                : "Only Family Admins can change workspace settings."}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ws-name" className="text-[12.5px] font-medium">
              Family workspace name
            </Label>
            <Input
              id="ws-name"
              disabled={!isAdmin}
              value={nameInput}
              onChange={(e) => setNameDraft(e.target.value)}
              className="h-9 bg-white"
            />
          </div>
          {isAdmin && (
            <Button
              type="submit"
              disabled={savingName}
              variant="outline"
              className="border-[#C7DBD0] text-[#1B4332] hover:bg-[#EBF3EE]"
            >
              {savingName && <Loader2 className="size-4 animate-spin" />}
              Save workspace name
            </Button>
          )}
        </form>

        <div className="space-y-2.5 rounded-lg border border-[#E7E5DF] bg-[#F6FAF7] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[#1B4332]">
            <ShieldCheck className="size-4" />
            Security &amp; privacy enforced in PostgreSQL RLS
          </div>
          <p className="text-[13px] leading-relaxed text-[#4B524C]">
            Every family member can view all shared and personal family expenses. Each member&apos;s{" "}
            <strong>Wealth &amp; Portfolio</strong> data (income, cash, assets, trades, price history) is strictly isolated to their own account via Row Level Security.
          </p>
        </div>
      </div>

      {/* Create Invite Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Create family invitation</DialogTitle>
            <DialogDescription>
              Generate a cryptographically random, single-use link to share via WhatsApp or chat.
            </DialogDescription>
          </DialogHeader>

          {generatedLink ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#CBE0D2] bg-[#F6FAF7] p-3 text-[12.5px] text-[#1B4332]">
                Save or copy this link now. For security, only its SHA-256 hash is stored in the database and the raw link cannot be shown again.
              </div>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={generatedLink}
                  className="h-9 bg-white text-[12px]"
                />
                <Button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="shrink-0 bg-[#1B4332] text-white hover:bg-[#143326]"
                >
                  {copied ? (
                    <Check className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <DialogFooter className="mt-2 -mx-4 -mb-4">
                <Button variant="outline" onClick={() => setInviteOpen(false)}>
                  Done
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit(onCreateInvite)}
              className="mt-1 space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="inv-role" className="text-[12.5px] font-medium">
                  Role
                </Label>
                <Controller
                  control={control}
                  name="role"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => v && field.onChange(v as MemberRole)}
                    >
                      <SelectTrigger
                        id="inv-role"
                        className="h-9 w-full bg-white"
                      >
                        <SelectValue>{field.value}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Member">Member</SelectItem>
                        <SelectItem value="Admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="inv-email"
                  className="text-[12.5px] font-medium"
                >
                  Restrict to email{" "}
                  <span className="font-normal text-[#737A74]">(optional)</span>
                </Label>
                <Input
                  id="inv-email"
                  type="email"
                  placeholder="member@example.com"
                  className="h-9 bg-white"
                  {...register("invitedEmail")}
                />
                {errors.invitedEmail && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.invitedEmail.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="inv-days"
                  className="text-[12.5px] font-medium"
                >
                  Expires in (days)
                </Label>
                <Input
                  id="inv-days"
                  type="number"
                  min={1}
                  max={30}
                  className="tabular-nums h-9 bg-white"
                  {...register("expiresInDays", { valueAsNumber: true })}
                />
              </div>

              <DialogFooter className="mt-2 -mx-4 -mb-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInviteOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-[#1B4332] text-white hover:bg-[#143326]"
                >
                  {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                  Generate link
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
