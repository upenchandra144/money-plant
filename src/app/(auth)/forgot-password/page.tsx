"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "@/schemas/auth";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setError(null);
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      values.email.trim(),
      {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      }
    );

    if (resetError) {
      setError(resetError.message);
      return;
    }

    setSent(true);
  };

  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email address and we'll send a password reset link."
      footer={
        <Link
          href="/login"
          className="font-medium text-[#1B4332] hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-[#ECF6F0] text-[#1E6F49]">
            <CheckCircle2 className="size-5" />
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#4B524C]">
            If an account exists for that email, a reset link is on its way. Open it to set a new password.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fp-email" className="text-[12.5px] font-medium">
              Email address
            </Label>
            <Input
              id="fp-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="h-9.5 bg-white"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-[12px] text-[#B53D3D]">
                {errors.email.message}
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
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
