import { NextRequest, NextResponse } from "next/server"

import { CRM_DEFAULT_DISTRIBUTEUR_ID, CRM_DEFAULT_PRODUIT_ID, checkRequiredDocuments, createCrmDevis } from "@/lib/crm"
import { MOTIF_SOUSCRIPTION_LABELS_FR, type MotifSouscription } from "@/lib/motif-souscription"

interface CreateDevisBody {
  clientId: string
  nom: string
  prenom: string
  civilite?: string
  email: string
  telephoneMobile?: string
  adresse?: string
  codePostal?: string
  ville?: string
  dateNaissance?: string
  paysNaissance?: string
  paysResidence?: string
  territoireResidence?: string
  paysImmatriculation?: string
  territoireImmatriculation?: string
  categorie?: string
  vehicleLabel?: string
  cvTier?: string
  ptacTier?: string
  quadSubtype?: string
  marque?: string
  modele?: string
  immatriculation?: string
  dateMiseEnCirculation?: string
  estVehiculeLocation?: boolean
  carteGriseBarree?: string
  nomAgenceLocation?: string
  duree?: number
  dateEffet?: string
  heureEffet?: string
  optionAssistance?: boolean
  optionGarantieConducteur?: boolean
  optionExtensionTn?: boolean
  numeroPermis?: string
  dateObtentionPermis?: string
  paysObtentionPermis?: string
  motifSouscription?: string
  motifSouscriptionAutre?: string
  montantEstime?: number
  // Origine web de la visite, captée par le navigateur (lib/web-origin.ts).
  origineWeb?: unknown
}

// Champs structurés du devis (Devis.details côté CRM) — mêmes clés que le
// catalogue de l'admin (lib/admin/categories.ts, catégorie TEMPASSUR).
function buildDetails(body: Partial<CreateDevisBody>): Record<string, unknown> {
  const details: Record<string, unknown> = {
    cvTier: body.cvTier,
    ptacTier: body.ptacTier,
    quadSubtype: body.quadSubtype,
    marque: body.marque,
    modele: body.modele,
    immatriculation: body.immatriculation,
    dateMiseEnCirculation: body.dateMiseEnCirculation,
    paysImmatriculation: body.paysImmatriculation,
    territoireImmatriculation: body.territoireImmatriculation,
    estVehiculeLocation: body.estVehiculeLocation,
    // Question posée seulement pour une immatriculation française.
    carteGriseBarree:
      body.paysImmatriculation === "FR" && (body.carteGriseBarree === "oui" || body.carteGriseBarree === "non")
        ? body.carteGriseBarree === "oui"
        : undefined,
    nomAgenceLocation: body.estVehiculeLocation ? body.nomAgenceLocation : undefined,
    duree: body.duree,
    dateEffet: body.dateEffet,
    heureEffet: body.heureEffet,
    optionAssistance: body.optionAssistance,
    optionGarantieConducteur: body.optionGarantieConducteur,
    optionExtensionTn: body.optionExtensionTn,
    paysResidence: body.paysResidence,
    territoireResidence: body.territoireResidence,
    dateNaissance: body.dateNaissance,
    paysNaissance: body.paysNaissance,
    numeroPermis: body.numeroPermis,
    dateObtentionPermis: body.dateObtentionPermis,
    paysObtentionPermis: body.paysObtentionPermis,
    motifSouscription: body.motifSouscription,
    motifSouscriptionAutre: body.motifSouscription === "autre" ? body.motifSouscriptionAutre : undefined,
  }
  return Object.fromEntries(Object.entries(details).filter(([, v]) => v !== undefined && v !== null && v !== ""))
}

function buildBesoinsExprimes(body: Partial<CreateDevisBody>): string {
  const options = [
    body.optionAssistance ? "Assistance" : null,
    body.optionGarantieConducteur ? "Garantie conducteur" : null,
    body.optionExtensionTn ? "Extension territoriale" : null,
  ].filter(Boolean)

  const tiers = [body.cvTier, body.ptacTier, body.quadSubtype].filter(Boolean)

  const lines = [
    `Véhicule : ${body.vehicleLabel || body.categorie || "Non renseigné"}`,
    tiers.length ? `Sous-catégorie : ${tiers.join(", ")}` : null,
    body.marque || body.modele ? `Marque / modèle : ${[body.marque, body.modele].filter(Boolean).join(" ")}` : null,
    body.immatriculation ? `Immatriculation : ${body.immatriculation}` : null,
    body.dateMiseEnCirculation ? `1ère mise en circulation : ${body.dateMiseEnCirculation}` : null,
    body.paysImmatriculation
      ? `Pays d'immatriculation : ${body.paysImmatriculation}${body.territoireImmatriculation ? ` (${body.territoireImmatriculation})` : ""}`
      : null,
    body.paysImmatriculation === "FR" && body.carteGriseBarree
      ? `Carte grise barrée : ${body.carteGriseBarree === "oui" ? "Oui" : "Non"}`
      : null,
    body.estVehiculeLocation ? `Véhicule de location (${body.nomAgenceLocation || "agence non précisée"})` : null,
    body.paysResidence
      ? `Pays de résidence : ${body.paysResidence}${body.territoireResidence ? ` (${body.territoireResidence})` : ""}`
      : null,
    body.duree ? `Durée souhaitée : ${body.duree} jours` : null,
    body.dateEffet && body.heureEffet ? `Date d'effet souhaitée : ${body.dateEffet} à ${body.heureEffet}` : null,
    options.length ? `Options : ${options.join(", ")}` : null,
    body.dateNaissance
      ? `Conducteur né(e) le ${body.dateNaissance}${body.paysNaissance ? ` (${body.paysNaissance})` : ""}`
      : null,
    body.numeroPermis ? `Permis n° ${body.numeroPermis} (obtenu le ${body.dateObtentionPermis || "?"}, ${body.paysObtentionPermis || "?"})` : null,
    body.motifSouscription
      ? `Motif de souscription : ${MOTIF_SOUSCRIPTION_LABELS_FR[body.motifSouscription as MotifSouscription] ?? body.motifSouscription}${
          body.motifSouscription === "autre" && body.motifSouscriptionAutre ? ` (${body.motifSouscriptionAutre})` : ""
        }`
      : null,
  ].filter(Boolean)

  return lines.join("\n")
}

export async function POST(req: NextRequest) {
  let body: Partial<CreateDevisBody>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ success: false, error: "invalid_json" }, { status: 400 })
  }

  const { clientId, nom, prenom, email } = body
  if (!clientId || !nom || !prenom || !email) {
    return NextResponse.json({ success: false, error: "missing_fields" }, { status: 400 })
  }

  // The browser uploads directly to the CRM now — this server never sees the
  // file bytes and can't just trust the browser's self-reported "upload
  // succeeded." The CRM's own document records are the source of truth for
  // whether a devis is allowed to exist.
  try {
    const status = await checkRequiredDocuments(clientId)
    const missing = (Object.keys(status) as (keyof typeof status)[]).filter((key) => !status[key])
    if (missing.length > 0) {
      console.warn("devis creation blocked: missing documents", { clientId, missing })
      return NextResponse.json({ success: false, error: "missing_documents", missing }, { status: 422 })
    }
  } catch (error) {
    console.error("CRM document status check failed", error)
    return NextResponse.json({ success: false, error: "crm_sync_failed" }, { status: 502 })
  }

  try {
    const devis = await createCrmDevis({
      clientId,
      distributeurId: CRM_DEFAULT_DISTRIBUTEUR_ID,
      produitId: CRM_DEFAULT_PRODUIT_ID,
      montantEstime: body.montantEstime,
      // Texte conservé pour wn-conseil-web-app et l'email de notification.
      besoinsExprimes: buildBesoinsExprimes(body),
      categorie: "TEMPASSUR",
      sousCategorie: body.categorie,
      details: buildDetails(body),
      // Transmise telle quelle : le CRM valide les champs, tronque et classe le canal. Absente
      // (ancienne page encore ouverte dans le navigateur) : le dossier reste « non capté ».
      origineWeb:
        body.origineWeb && typeof body.origineWeb === "object" && !Array.isArray(body.origineWeb)
          ? (body.origineWeb as Record<string, unknown>)
          : undefined,
    })

    return NextResponse.json({ success: true, devisId: devis.id, clientId })
  } catch (error) {
    // Unlike create-contract, no payment has happened yet at this point — a CRM
    // sync failure here must block progression so the devis-then-contract
    // invariant (§ wizard flow) never silently skips the devis step.
    console.error("CRM devis creation failed", error)
    return NextResponse.json({ success: false, error: "crm_sync_failed" }, { status: 502 })
  }
}
