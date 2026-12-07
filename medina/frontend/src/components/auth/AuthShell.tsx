import Link from "next/link";

/** Mise en page commune des écrans d'authentification (visuel + formulaire). */
export function AuthShell({
  titre,
  sousTitre,
  children,
  aside
}: {
  titre: string;
  sousTitre: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className="container-medina py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-linen bg-white shadow-soft lg:grid-cols-[1.05fr_1fr]">
        <div className="relative hidden overflow-hidden bg-navy-900 p-10 text-white lg:block">
          <div className="zellige-pattern absolute inset-0 opacity-[0.12]" aria-hidden />
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-terracotta-500/30 blur-3xl" aria-hidden />
          <div className="absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" aria-hidden />
          <div className="relative flex h-full flex-col">
            <Link href="/" className="font-display text-2xl tracking-[0.12em] text-gold-300">
              MEDINA
            </Link>
            <div className="mt-auto">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-300/90">Marketplace tunisienne</p>
              <h2 className="mt-4 font-display text-4xl leading-tight">
                L&apos;artisanat tunisien,
                <br />
                entre tradition et modernité.
              </h2>
              {aside ?? (
                <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/70">
                  Retrouvez vos commandes, vos adresses et vos artisans favoris dans un espace sécurisé.
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="p-6 sm:p-10">
          <h1 className="font-display text-3xl font-semibold text-navy-900 sm:text-4xl">{titre}</h1>
          <p className="mt-2 text-sm text-navy-500">{sousTitre}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </section>
  );
}
