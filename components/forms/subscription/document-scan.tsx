"use client"

import { useRef, useState } from "react"
import type { UseFormReturn } from "react-hook-form"
import { CheckCircle2, Info, Loader2, ScanLine } from "lucide-react"
import { useTranslations } from "next-intl"

import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form"
import { lireDocument, type ChampsLus, type EmplacementLecture } from "@/lib/lecture-document"
import type { SubscriptionFormValues } from "@/lib/validations/subscription-schema"

import { FileUploadField } from "./file-upload-field"

export type ChampPrerempli = "immatriculation" | "nom" | "dateNaissance" | "paysObtentionPermis"

/** Champs préremplis par document déposé, pour le rappeler à l'étape où ils apparaissent. */
export type ChampsPreremplis = Partial<Record<EmplacementLecture, ChampPrerempli[]>>

// Champ lu -> champ du formulaire. Le pays du permis n'est proposé que pour un permis français.
const CORRESPONDANCES: { lu: keyof ChampsLus; champ: ChampPrerempli; valeur: (v: string) => string }[] = [
  { lu: "immatriculation", champ: "immatriculation", valeur: (v) => v },
  { lu: "nom", champ: "nom", valeur: (v) => v },
  { lu: "date_naissance", champ: "dateNaissance", valeur: (v) => v },
  { lu: "pays_permis", champ: "paysObtentionPermis", valeur: (v) => (v === "France" ? "FR" : "") },
]

type Form = UseFormReturn<SubscriptionFormValues>
type SurRemplis = (emplacement: EmplacementLecture, champs: ChampPrerempli[]) => void

/**
 * Zone de dépôt d'un document, lu pour préremplir les champs encore vides. Le fichier sert aussi
 * de pièce justificative (même champ que l'étape « Documents ») : le client ne le dépose qu'une fois.
 */
function DepotLu({
  form,
  emplacement,
  id,
  label,
  onRemplis,
}: {
  form: Form
  emplacement: EmplacementLecture
  id: string
  label: string
  onRemplis?: SurRemplis
}) {
  const t = useTranslations("wizard.scan")
  const [etat, setEtat] = useState<"repos" | "lecture" | "rempli" | "rien">("repos")
  const [remplis, setRemplis] = useState<ChampPrerempli[]>([])
  const lectureEnCours = useRef(0)
  const champFichier = emplacement === "carte_grise" ? "carteGrise" : "permisRecto"

  async function surFichier(fichier: File | undefined, enregistrer: (f: File | undefined) => void) {
    enregistrer(fichier)
    const numero = ++lectureEnCours.current
    setRemplis([])
    onRemplis?.(emplacement, [])
    if (!fichier) {
      setEtat("repos")
      return
    }
    setEtat("lecture")
    const lus = await lireDocument(fichier, emplacement)
    if (numero !== lectureEnCours.current) return // un autre fichier a été choisi entre-temps

    const faits: ChampPrerempli[] = []
    for (const { lu, champ, valeur } of CORRESPONDANCES) {
      const brut = lus[lu]
      const propose = brut ? valeur(brut) : ""
      // On ne remplace jamais ce que le client a déjà saisi.
      if (!propose || form.getValues(champ)) continue
      form.setValue(champ, propose, { shouldValidate: true, shouldDirty: true, shouldTouch: true })
      faits.push(champ)
    }
    setRemplis(faits)
    onRemplis?.(emplacement, faits)
    setEtat(faits.length > 0 ? "rempli" : "rien")
  }

  return (
    // Dans la grille à deux colonnes, un nom de fichier long doit être tronqué, pas déborder :
    // la colonne doit pouvoir rétrécir sous la largeur naturelle du nom (minmax(0, 1fr)).
    <div className="flex min-w-0 flex-col gap-2">
      <FormField
        control={form.control}
        name={champFichier}
        render={({ field }) => (
          <FormItem className="min-w-0 grid-cols-[minmax(0,1fr)]">
            <FormControl>
              <FileUploadField
                id={id}
                label={label}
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
        {etat === "rempli" ? <LignePrerempli champs={remplis} /> : null}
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

/** « Prérempli depuis votre document : … » — aussi rappelé à l'étape où les champs apparaissent. */
export function LignePrerempli({ champs }: { champs: ChampPrerempli[] }) {
  const t = useTranslations("wizard.scan")
  if (champs.length === 0) return null
  return (
    <p className="flex items-start gap-2 text-sm text-navy">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
      {t("filled", { fields: champs.map((champ) => t(`fields.${champ}`)).join(", ") })}
    </p>
  )
}

/**
 * Tout en haut du formulaire : le client voit d'emblée qu'il peut déposer sa carte grise et son
 * permis pour ne pas tout saisir. Sans cela il remplit tout à la main puis dépose ses documents à
 * la fin, et la lecture ne lui sert plus à rien.
 */
export function DocumentsScanIntro({ form, onRemplis }: { form: Form; onRemplis?: SurRemplis }) {
  const t = useTranslations("wizard.scan")
  return (
    <div className="flex flex-col gap-4 rounded-2xl border-2 border-primary/30 bg-primary/5 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <ScanLine className="size-6" />
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-base font-bold text-navy">{t("intro.title")}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("intro.text")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <DepotLu form={form} emplacement="carte_grise" id="scan-carteGrise" label={t("intro.carteGrise")} onRemplis={onRemplis} />
        <DepotLu form={form} emplacement="permis_recto" id="scan-permisRecto" label={t("intro.permis")} onRemplis={onRemplis} />
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">{t("intro.manual")}</p>
    </div>
  )
}

/** Rappel à l'étape conducteur, pour le client qui n'a pas déposé son permis en haut du formulaire. */
export function DocumentScan({ form, emplacement, onRemplis }: { form: Form; emplacement: EmplacementLecture; onRemplis?: SurRemplis }) {
  const t = useTranslations("wizard.scan")
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ScanLine className="size-5" />
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-bold text-navy">{t("driver.title")}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("driver.text")}</p>
        </div>
      </div>
      <DepotLu form={form} emplacement={emplacement} id="scan-permisRecto-etape2" label={t("driver.fileLabel")} onRemplis={onRemplis} />
    </div>
  )
}
