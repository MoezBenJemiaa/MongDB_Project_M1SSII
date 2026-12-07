"use client";

import { useState } from "react";
import { Pagination } from "@/components/Pagination";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { buildQuery } from "@/lib/api";
import { formatDateHeure, formatNombre } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { AdminHeader, Badge, FilterSelect, Table, Toolbar } from "./ui";

interface EntreeAudit {
  _id: string;
  admin_email: string;
  action: string;
  type_ressource: string;
  ressource_id: string;
  date: string;
  resume: Record<string, unknown>;
}

const TYPES = ["client", "vendeur", "produit", "commande", "avis", "categorie", "tag", "promotion", "configuration"];

/** Journal d'audit : qui a fait quoi, quand. Les secrets (mots de passe, jetons) n'y sont jamais enregistrés. */
export function AuditLog() {
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [deplie, setDeplie] = useState<string | null>(null);
  const liste = useApi<EntreeAudit[]>(`/admin/audit-logs${buildQuery({ type_ressource: type, page, limit: 30 })}`);

  return (
    <div>
      <AdminHeader titre="Journal d'audit" description={liste.pagination ? `${formatNombre(liste.pagination.total)} action(s) administrateur enregistrée(s). Aucun mot de passe ni jeton n'est journalisé.` : undefined} />
      <Toolbar>
        <FilterSelect libelle="Type de ressource" value={type} onChange={(v) => { setType(v); setPage(1); }} options={TYPES.map((t) => ({ value: t, label: t }))} />
      </Toolbar>
      {liste.error ? <ErrorState className="mt-4" message={liste.error} onRetry={liste.reload} /> : liste.loading && !liste.data ? <LoadingState /> : (
        <Table entetes={["Date", "Administrateur", "Action", "Ressource", "Détail"]} vide={(liste.data ?? []).length === 0}>
          {(liste.data ?? []).map((e) => (
            <tr key={e._id} className="align-top">
              <td className="whitespace-nowrap px-4 py-2.5 text-xs text-navy-600">{formatDateHeure(e.date)}</td>
              <td className="px-4 py-2.5 text-xs">{e.admin_email}</td>
              <td className="px-4 py-2.5"><Badge ton="info">{e.action}</Badge></td>
              <td className="px-4 py-2.5 text-xs">{e.type_ressource} · <span className="font-mono">{e.ressource_id}</span></td>
              <td className="px-4 py-2.5 text-xs">
                <button type="button" className="font-semibold text-terracotta-600 hover:underline" onClick={() => setDeplie(deplie === e._id ? null : e._id)}>{deplie === e._id ? "Masquer" : "Voir"}</button>
                {deplie === e._id && <pre className="mt-2 max-w-md overflow-x-auto whitespace-pre-wrap rounded-lg bg-sand p-2 text-[10px] text-navy-700">{JSON.stringify(e.resume, null, 2)}</pre>}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {liste.pagination && <Pagination className="pt-4" page={liste.pagination.page} totalPages={liste.pagination.totalPages} onChange={setPage} />}
    </div>
  );
}
