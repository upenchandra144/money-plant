"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Database, Globe, Loader2, LogOut, Monitor, Sun } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAppState } from "@/context/app-state-context";
import { createClient } from "@/lib/supabase/client";
import { profileSchema, type ProfileFormValues } from "@/schemas/family";
import { cn } from "@/lib/utils";

export function SettingsView() {
  const {
    activeMember,
    userEmail,
    updateProfile,
    preferences,
    updatePreferences,
    signOut,
  } = useAppState();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: activeMember.name,
    },
  });

  useEffect(() => {
    reset({ displayName: activeMember.name });
  }, [activeMember, reset]);

  const onSaveProfile = async (values: ProfileFormValues) => {
    const res = await updateProfile(values.displayName);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to update profile.");
    } else {
      toast.success("Display name updated");
    }
  };

  const handlePasswordResetEmail = async () => {
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(userEmail, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Password reset link sent to your email.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Manage your profile display name, INR currency formatting, Asia/Kolkata timezone, and account security."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Profile settings */}
          <form
            onSubmit={handleSubmit(onSaveProfile)}
            className="space-y-4 rounded-lg border border-[#E7E5DF] bg-white p-5"
          >
            <div className="flex items-center gap-3">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold text-white"
                style={{ backgroundColor: activeMember.avatarColor }}
              >
                {activeMember.initials}
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-[#181A18]">
                  Profile settings
                </h2>
                <p className="text-[12px] text-[#737A74]">
                  Signed in as {userEmail} ({activeMember.role})
                </p>
              </div>
            </div>

            <div className="space-y-1.5 sm:max-w-sm">
              <Label htmlFor="prof-name" className="text-[12.5px] font-medium">
                Display name
              </Label>
              <Input
                id="prof-name"
                className="h-9 bg-white"
                {...register("displayName")}
              />
              {errors.displayName && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.displayName.message}
                </p>
              )}
              <p className="text-[11.5px] text-[#737A74]">
                Shown to other family members for expense attribution.
              </p>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Save profile
            </Button>
          </form>

          {/* Preferences */}
          <div className="space-y-4 rounded-lg border border-[#E7E5DF] bg-white p-5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#181A18]">
                Application preferences
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Tune how currency amounts display across dashboards.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <p className="text-[13.5px] font-medium text-[#181A18]">
                  Compact INR notation
                </p>
                <p className="text-[12px] text-[#737A74]">
                  Display large KPI values using Lakh / Crore (e.g., ₹21.40 L).
                </p>
              </div>
              <Switch
                checked={preferences.compactNumbers}
                onCheckedChange={(checked) => {
                  updatePreferences({ compactNumbers: checked });
                  toast.success(
                    checked
                      ? "Compact INR formatting enabled"
                      : "Full INR formatting enabled"
                  );
                }}
              />
            </div>
          </div>

          {/* Theme */}
          <div className="space-y-3 rounded-lg border border-[#E7E5DF] bg-white p-5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#181A18]">
                Theme preference
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Calm warm off-white light palette is active.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:max-w-sm">
              {[
                { key: "light" as const, label: "Light", icon: Sun },
                { key: "system" as const, label: "System", icon: Monitor },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = preferences.theme === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => updatePreferences({ theme: opt.key })}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-[13px] font-medium transition-colors",
                      active
                        ? "border-[#1B4332] bg-[#EBF3EE] text-[#1B4332]"
                        : "border-[#E7E5DF] bg-white text-[#4B524C] hover:bg-[#FAF9F6]"
                    )}
                  >
                    <Icon className="size-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-4 rounded-lg border border-[#E7E5DF] bg-white p-5">
            <div className="flex items-center gap-2">
              <Globe className="size-4 text-[#2D6A4F]" />
              <h2 className="text-[15px] font-semibold text-[#181A18]">
                Regional defaults
              </h2>
            </div>

            <div className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between rounded-md border border-[#F0EEE8] bg-[#FAF9F6] px-3 py-2.5">
                <span className="text-[#4B524C]">Currency</span>
                <Badge
                  variant="secondary"
                  className="bg-[#EBF3EE] font-medium text-[#1B4332]"
                >
                  INR (₹)
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-md border border-[#F0EEE8] bg-[#FAF9F6] px-3 py-2.5">
                <span className="text-[#4B524C]">Timezone</span>
                <Badge
                  variant="secondary"
                  className="bg-[#F3F2EE] font-medium text-[#181A18]"
                >
                  Asia/Kolkata (IST)
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-md border border-[#F0EEE8] bg-[#FAF9F6] px-3 py-2.5">
                <span className="text-[#4B524C]">Number formatting</span>
                <span className="tabular-nums font-medium text-[#181A18]">
                  ₹1,25,000 (en-IN)
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-[#D4E2D9] bg-[#F6FAF7] p-5">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-[#1B4332]" />
              <h2 className="text-[15px] font-semibold text-[#1B4332]">
                Account &amp; security
              </h2>
            </div>
            <p className="text-[13px] leading-relaxed text-[#4B524C]">
              Connected to <strong>Supabase Auth &amp; PostgreSQL</strong> with Row Level Security enabled on every family and private wealth table.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handlePasswordResetEmail()}
              >
                Send password reset
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void signOut()}
                className="text-[#B53D3D] hover:bg-[#FBEDED]"
              >
                <LogOut className="size-3.5" />
                Sign out
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
