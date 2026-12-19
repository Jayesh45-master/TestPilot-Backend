import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), {
    message: "Password must contain at least one letter and one number.",
  });

export const patchMeSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export const deleteMeSchema = z.object({
  confirm: z.literal("DELETE"),
  password: z.string().optional(),
});
