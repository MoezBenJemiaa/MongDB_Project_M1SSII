import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoadingState } from "@/components/StateBlocks";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <AuthShell titre="Connexion" sousTitre="Clients, artisans et administrateurs : accédez à votre espace MEDINA.">
      <Suspense fallback={<LoadingState />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
