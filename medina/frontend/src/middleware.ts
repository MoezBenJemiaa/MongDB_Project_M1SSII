import { NextRequest, NextResponse } from "next/server";

/**
 * Protection des pages côté frontend (confort de navigation).
 * La SÉCURITÉ réelle reste côté API : chaque endpoint vérifie la session
 * et le rôle en base. Ici, on évite simplement d'afficher une page protégée
 * à un visiteur non connecté ou sans le bon rôle.
 */
const API_URL = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
const COOKIE = process.env.SESSION_COOKIE_NAME || "medina_session";

const REGLES: Array<{ prefixe: string; roles: string[] | null }> = [
  { prefixe: "/admin", roles: ["admin"] },
  { prefixe: "/seller", roles: ["vendeur"] },
  { prefixe: "/account/change-password", roles: null },
  { prefixe: "/account", roles: ["client"] },
  { prefixe: "/checkout", roles: ["client"] }
];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const regle = REGLES.find((r) => pathname === r.prefixe || pathname.startsWith(`${r.prefixe}/`));
  if (!regle) return NextResponse.next();

  const versLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  };

  const jeton = request.cookies.get(COOKIE)?.value;
  if (!jeton) return versLogin();

  let utilisateur: { role: string; mustChangePassword: boolean } | null = null;
  try {
    const reponse = await fetch(`${API_URL}/auth/me`, {
      headers: { cookie: `${COOKIE}=${jeton}` },
      cache: "no-store"
    });
    if (reponse.status === 401) return versLogin();
    if (reponse.ok) utilisateur = (await reponse.json()).data;
  } catch {
    // API injoignable : on laisse la page s'afficher, elle montrera l'erreur.
    return NextResponse.next();
  }
  if (!utilisateur) return versLogin();

  if (utilisateur.mustChangePassword && pathname !== "/account/change-password") {
    const url = request.nextUrl.clone();
    url.pathname = "/account/change-password";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (regle.roles && !regle.roles.includes(utilisateur.role)) {
    const url = request.nextUrl.clone();
    url.pathname = "/acces-refuse";
    url.search = `?from=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/seller/:path*", "/account/:path*", "/checkout"]
};
