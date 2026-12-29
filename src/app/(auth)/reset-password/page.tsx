"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/schemas/auth";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password: values.password,
    });

    if (updateError) {
      setError(updateError.message);
      return;
    }

    toast.success("Password updated successfully.");
    router.push("/");
    router.refresh();
  };

  return (
    <AuthShell
      title="Set a new password"
      description="Choose a strong password for your Money Plant account."
      footer={
        <Link
          href="/login"
          className="font-medium text-[#1B4332] hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="rp-password" className="text-[12.5px] font-medium">
            New password
          </Label>
          <Input
            id="rp-password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            className="h-9.5 bg-white"
            {...register("password")}
          />
          {errors.password && (
            <p className="text-[12px] text-[#B53D3D]">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rp-confirm" className="text-[12.5px] font-medium">
            Confirm new password
          </Label>
          <Input
            id="rp-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            className="h-9.5 bg-white"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p className="text-[12px] text-[#B53D3D]">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-[#F0C8C8] bg-[#FBEDED] px-3 py-2 text-[12.5px] text-[#B53D3D]">
            {error}
          </div>
        )}

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-9.5 w-full bg-[#1B4332] text-white hover:bg-[#143326]"
        >
          {isSubmitting && <Loader2 className="size-4 animate-spin" />}
          Update password
        </Button>
      </form>
    </AuthShell>
  );
}
