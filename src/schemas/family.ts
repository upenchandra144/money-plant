import { z } from "zod";

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(80, "Keep workspace name under 80 characters"),
});

export type CreateWorkspaceFormValues = z.infer<typeof createWorkspaceSchema>;

export const inviteMemberSchema = z.object({
  role: z.enum(["Admin", "Member"]),
  invitedEmail: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Enter a valid email address or leave blank"
    )
    .optional(),
  expiresInDays: z.number().int().min(1).max(30),
});

export type InviteMemberFormValues = z.infer<typeof inviteMemberSchema>;

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(80, "Keep display name under 80 characters"),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;
