"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { signupSchema, type SignupFormValues } from "@/schemas/auth";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const nextPath =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/onboarding";

  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: SignupFormValues) => {
    setError(null);
    const supabase = createClient();
    const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
      nextPath
    )}`;

    const { data, error: authError } = await supabase.auth.signUp({
      email: values.email.trim(),
      password: values.password,
      options: {
        emailRedirectTo: callbackUrl,
        data: {
          display_name: values.displayName.trim(),
        },
      },
    });

    if (authError) {
      setError(authError.message);
      return;
    }

    if (data.session) {
      router.push(nextPath);
      router.refresh();
      return;
    }

    setNeedsConfirmation(true);
  };

  if (needsConfirmation) {
    return (
      <AuthShell
        title="Check your email"
        description="We sent a confirmation link to activate your Money Plant account."
        footer={
          <Link
            href={
              nextPath !== "/onboarding"
                ? `/login?next=${encodeURIComponent(nextPath)}`
                : "/login"
            }
            className="font-medium text-[#1B4332] hover:underline"
          >
            Back to sign in
          </Link>
        }
      >
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-[#ECF6F0] text-[#1E6F49]">
            <CheckCircle2 className="size-5" />
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#4B524C]">
            Click the confirmation link in your inbox, then sign in to create or join your family workspace.
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      description="Start tracking family expenses and your private INR portfolio."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={
              nextPath !== "/onboarding"
                ? `/login?next=${encodeURIComponent(nextPath)}`
                : "/login"
            }
            className="font-medium text-[#1B4332] hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="signup-name" className="text-[12.5px] font-medium">
            Display name
          </Label>
          <Input
            id="signup-name"
            autoComplete="name"
            placeholder="e.g., Aarav Sharma"
            className="h-9.5 bg-white"
            {...register("displayName")}
          />
          {errors.displayName && (
            <p className="text-[12px] text-[#B53D3D]">
              {errors.displayName.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-email" className="text-[12.5px] font-medium">
            Email address
          </Label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="h-9.5 bg-white"
            {...register("email")}
          />
          {errors.email && (
            <p className="text-[12px] text-[#B53D3D]">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="signup-password"
            className="text-[12.5px] font-medium"
          >
            Password
          </Label>
          <Input
            id="signup-password"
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
          <Label
            htmlFor="signup-confirm"
            className="text-[12.5px] font-medium"
          >
            Confirm password
          </Label>
          <Input
            id="signup-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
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
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-[13px] text-[#737A74]">
          Loading signup...
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  );
}
