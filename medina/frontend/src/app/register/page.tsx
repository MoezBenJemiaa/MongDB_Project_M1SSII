import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Créer un compte" };

export default function RegisterPage() {
  return (
    <AuthShell
      titre="Créer un compte client"
      sousTitre="Commandez auprès des artisans tunisiens et suivez vos livraisons."
      aside={
        <ul className="mt-6 space-y-3 text-sm text-white/75">
          <li>• Mot de passe haché (bcrypt), jamais stocké en clair</li>
          <li>• Historique et suivi de vos commandes</li>
          <li>• Avis vérifiés sur vos achats</li>
        </ul>
      }
    >
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-navy-500">
        Déjà inscrit ?{" "}
        <Link href="/login" className="font-semibold text-terracotta-600 hover:underline">Se connecter</Link>
      </p>
    </AuthShell>
  );
}
