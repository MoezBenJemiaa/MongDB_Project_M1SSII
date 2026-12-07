import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";

export const metadata: Metadata = { title: "Changer de mot de passe" };

export default function ChangePasswordPage() {
  return (
    <AuthShell titre="Changer de mot de passe" sousTitre="Votre nouveau mot de passe est haché avant d'être enregistré.">
      <ChangePasswordForm />
    </AuthShell>
  );
}
