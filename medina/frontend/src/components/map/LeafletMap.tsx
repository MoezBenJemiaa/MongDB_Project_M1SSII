"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { BadgeCheck, MapPin, Package } from "lucide-react";
import { BoutiqueMap } from "@/lib/types";

/**
 * Carte Leaflet / OpenStreetMap des boutiques MEDINA.
 * Composant navigateur uniquement (chargé via next/dynamic, ssr: false).
 * Les marqueurs sont des divIcon : pas d'image externe à charger.
 */
const icone = (certifie: boolean, actif: boolean) =>
  L.divIcon({
    className: "medina-marker",
    html: `<span class="medina-pin ${certifie ? "medina-pin--certifie" : ""} ${actif ? "medina-pin--actif" : ""}"><span></span></span>`,
    iconSize: [30, 40],
    iconAnchor: [15, 38],
    popupAnchor: [0, -34]
  });

const CENTRE_TUNISIE: [number, number] = [34.2, 9.6];

function Recentrer({ points, selection }: { points: [number, number][]; selection: BoutiqueMap | null }) {
  const map = useMap();
  const clef = points.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (selection?.localisation) {
      map.flyTo([selection.localisation.latitude, selection.localisation.longitude], Math.max(map.getZoom(), 13), { duration: 0.8 });
      return;
    }
    if (points.length === 1) map.setView(points[0], 13);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 12 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clef, selection?._id]);
  return null;
}

export default function LeafletMap({
  boutiques,
  selectionId,
  onSelect,
  hauteur = "100%",
  zoomInitial = 6,
  interactionScroll = true
}: {
  boutiques: BoutiqueMap[];
  selectionId?: string | null;
  onSelect?: (id: string) => void;
  hauteur?: string;
  zoomInitial?: number;
  interactionScroll?: boolean;
}) {
  const localisees = useMemo(() => boutiques.filter((b) => b.localisation), [boutiques]);
  const points = useMemo(() => localisees.map((b) => [b.localisation!.latitude, b.localisation!.longitude] as [number, number]), [localisees]);
  const selection = localisees.find((b) => b._id === selectionId) ?? null;
  const marqueurs = useRef<Record<string, L.Marker | null>>({});

  useEffect(() => {
    if (selectionId) marqueurs.current[selectionId]?.openPopup();
  }, [selectionId]);

  return (
    <MapContainer
      center={CENTRE_TUNISIE}
      zoom={zoomInitial}
      scrollWheelZoom={interactionScroll}
      style={{ height: hauteur, width: "100%" }}
      className="z-0 rounded-[inherit]"
      aria-label="Carte des boutiques"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <Recentrer points={points} selection={selection} />
      {localisees.map((b) => (
        <Marker
          key={b._id}
          position={[b.localisation!.latitude, b.localisation!.longitude]}
          icon={icone(b.certifie, b._id === selectionId)}
          ref={(m) => {
            marqueurs.current[b._id] = m;
          }}
          eventHandlers={{ click: () => onSelect?.(b._id) }}
          title={b.nom_boutique}
        >
          <Popup>
            <div className="min-w-[210px] font-sans">
              <p className="flex items-center gap-1.5 font-display text-lg font-semibold leading-tight text-navy-900">
                {b.nom_boutique}
                {b.certifie && <BadgeCheck className="h-4 w-4 text-gold-600" aria-label="Boutique certifiée" />}
              </p>
              <p className="mt-1 flex items-start gap-1 text-xs text-navy-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {b.adresse.rue}, {b.adresse.code_postal} {b.adresse.ville}
                </span>
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-navy-500">
                <Package className="h-3.5 w-3.5" /> {b.nombre_produits} produit(s) · {b.categories.join(", ")}
              </p>
              <Link href={`/sellers/${b._id}`} className="mt-2 inline-block text-xs font-semibold text-terracotta-600 hover:underline">
                Voir la boutique →
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
