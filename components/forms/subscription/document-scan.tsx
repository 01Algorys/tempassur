"use client"

import { useRef, useState } from "react"
import type { UseFormReturn } from "react-hook-form"
import { CheckCircle2, Info, Loader2, ScanLine } from "lucide-react"
import { useTranslations } from "next-intl"

import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form"
import { lireDocument, type ChampsLus, type EmplacementLecture } from "@/lib/lecture-document"
import type { SubscriptionFormValues } from "@/lib/validations/subscription-schema"

import { FileUploadField } from "./file-upload-field"

type ChampFormulaire = "immatriculation" | "nom" | "dateNaissance" | "paysObtentionPermis"

// Champ lu -> champ du formulaire. Le pays du permis n'est proposé que pour un permis français.
const CORRESPONDANCES: { lu: keyof ChampsLus; champ: ChampFormulaire; valeur: (v: string) => string }[] = [
  { lu: "immatriculation", champ: "immatriculation", valeur: (v) => v },
  { lu: "nom", champ: "nom", valeur: (v) => v },
  { lu: "date_naissance", champ: "dateNaissance", valeur: (v) => v },
  { lu: "pays_permis", champ: "paysObtentionPermis", valeur: (v) => (v === "France" ? "FR" : "") },
]

interface DocumentScanProps {
  form: UseFormReturn<SubscriptionFormValues>
  emplacement: EmplacementLecture
}

/**
 * Dépôt anticipé d'un document (carte grise à l'étape véhicule, permis recto à l'étape conducteur) :
 * le fichier est lu pour préremplir les champs encore vides, et il sert aussi de pièce justificative
 * (même champ que l'étape « Documents »), si bien que le client ne le dépose qu'une fois.
 */
export function DocumentScan({ form, emplacement }: DocumentScanProps) {
  const t = useTranslations("wizard.scan")
  const [etat, setEtat] = useState<"repos" | "lecture" | "rempli" | "rien">("repos")
  const [remplis, setRemplis] = useState<ChampFormulaire[]>([])
  const lectureEnCours = useRef(0)

  const champFichier = emplacement === "carte_grise" ? "carteGrise" : "permisRecto"
  const textes = emplacement === "carte_grise" ? "vehicle" : "driver"

  async function surFichier(fichier: File | undefined, enregistrer: (f: File | undefined) => void) {
    enregistrer(fichier)
    const numero = ++lectureEnCours.current
    setRemplis([])
    if (!fichier) {
      setEtat("repos")
      return
    }
    setEtat("lecture")
    const lus = await lireDocument(fichier, emplacement)
    if (numero !== lectureEnCours.current) return // un autre fichier a été choisi entre-temps

    const faits: ChampFormulaire[] = []
    for (const { lu, champ, valeur } of CORRESPONDANCES) {
      const brut = lus[lu]
      const propose = brut ? valeur(brut) : ""
      // On ne remplace jamais ce que le client a déjà saisi.
      if (!propose || form.getValues(champ)) continue
      form.setValue(champ, propose, { shouldValidate: true, shouldDirty: true, shouldTouch: true })
      faits.push(champ)
    }
    setRemplis(faits)
    setEtat(faits.length > 0 ? "rempli" : "rien")
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ScanLine className="size-5" />
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-bold text-navy">{t(`${textes}.title`)}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{t(`${textes}.text`)}</p>
        </div>
      </div>

      <FormField
        control={form.control}
        name={champFichier}
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <FileUploadField
                id={`scan-${champFichier}`}
                label={t(`${textes}.fileLabel`)}
                value={field.value}
                onChange={(fichier) => void surFichier(fichier, field.onChange)}
                accept="image/*,.pdf"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div aria-live="polite">
        {etat === "lecture" ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            {t("reading")}
          </p>
        ) : null}
        {etat === "rempli" ? (
          <p className="flex items-start gap-2 text-sm text-navy">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            {t("filled", { fields: remplis.map((champ) => t(`fields.${champ}`)).join(", ") })}
          </p>
        ) : null}
        {etat === "rien" ? (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" />
            {t("nothing")}
          </p>
        ) : null}
      </div>
    </div>
  )
}
