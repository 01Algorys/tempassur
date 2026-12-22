"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useRouter } from "@/i18n/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, ArrowLeft, ArrowRight, Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useLocale, useTranslations } from "next-intl"

import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { PaymentHelp } from "@/components/shared/payment-help"
import { VEHICLE_TYPES } from "@/lib/constants"
import { createContract } from "@/lib/contract"
import { createClient, createDevis } from "@/lib/devis"
import { uploadSubscriptionDocuments } from "@/lib/documents"
import { LECTURE_DOCUMENTS_ACTIVE } from "@/lib/lecture-document"
import { routing } from "@/i18n/routing"
import {
  calculatePrice,
  getPricingConfig,
  isDomTomTerritory,
  type FormulaSelection,
} from "@/lib/pricing"
import { CV_TIER_OPTIONS, PTAC_TIER_OPTIONS, QUAD_SUBTYPE_OPTIONS } from "@/lib/pricing-data"
import { isFrontierRedirectRequired, isResidenceRequirementViolated } from "@/lib/countries"
import {
  createSubscriptionSchema,
  getStepOneIssues,
  type SubscriptionFormValues,
} from "@/lib/validations/subscription-schema"
import type { VehicleSlug } from "@/types"

import { StepIndicator } from "./step-indicator"
import { BillingSummary } from "./billing-summary"
import { DeclarationsDialog } from "./declarations-dialog"
import { DocumentsScanIntro, type ChampPrerempli, type ChampsPreremplis } from "./document-scan"
import { LocalisationStep } from "./steps/localisation-step"
import { VehicleStep } from "./steps/vehicle-step"
import { DurationStep } from "./steps/duration-step"
import { DriverStep } from "./steps/driver-step"
import { MotifStep } from "./steps/motif-step"
import { EffectDateStep } from "./steps/effect-date-step"
import { OptionsStep } from "./steps/options-step"
import { DocumentsConsentsStep } from "./steps/documents-consents-step"
import { PaymentStep, type PaymentStepHandle } from "./steps/payment-step"

interface SubscriptionWizardProps {
  initialCategory?: VehicleSlug
}

type StepId = "duration" | "details" | "payment"

const STEP_FIELDS: Record<StepId, (keyof SubscriptionFormValues)[]> = {
  duration: [
    "duree",
    "dateEffet",
    "heureEffet",
    "categorie",
    "marque",
    "cvTier",
    "ptacTier",
    "quadSubtype",
    "immatriculation",
    "modele",
    "dateMiseEnCirculation",
    "estVehiculeLocation",
    "nomAgenceLocation",
    "paysImmatriculation",
    "territoireImmatriculation",
    "carteGriseBarree",
    "paysResidence",
    "territoireResidence",
  ],
  details: [
    "motifSouscription",
    "motifSouscriptionAutre",
    "telephonesSupplementaires",
    "emailsSupplementaires",
    "civilite",
    "nom",
    "prenom",
    "dateNaissance",
    "paysNaissance",
    "telephoneMobile",
    "email",
    "adresse",
    "codePostal",
    "ville",
    "numeroPermis",
    "dateObtentionPermis",
    "paysObtentionPermis",
    "optionAssistance",
    "optionGarantieConducteur",
    "optionExtensionTn",
    "permisRecto",
    "permisVerso",
    "carteGrise",
    "consentCgv",
    "consentIpid",
    "consentContrat",
  ],
  payment: [],
}

export function SubscriptionWizard({ initialCategory = "automobiles" }: SubscriptionWizardProps) {
  const router = useRouter()
  const locale = useLocale()
  const searchParams = useSearchParams()
  const t = useTranslations("wizard")
  const tVehicles = useTranslations("vehicleTypes")
  const tCvTier = useTranslations("pricingLabels.cvTier")
  const tPtacTier = useTranslations("pricingLabels.ptacTier")
  const tQuadSubtype = useTranslations("pricingLabels.quadSubtype")
  const tValidation = useTranslations("validation")
  const [stepIndex, setStepIndex] = useState(0)
  const [status, setStatus] = useState<"idle" | "error" | "cancelled">("idle")
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const [declarationsOpen, setDeclarationsOpen] = useState(false)
  const [isPaying, setIsPaying] = useState(false)
  const [isSavingDevis, setIsSavingDevis] = useState(false)
  const [devisError, setDevisError] = useState<string | undefined>(undefined)
  const [devisId, setDevisId] = useState<string | null>(null)
  const [devisClientId, setDevisClientId] = useState<string | null>(null)
  const [uploadCredentials, setUploadCredentials] = useState<{ token: string; url: string } | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedDocumentKeys, setUploadedDocumentKeys] = useState<Set<string>>(new Set())
  const [isCreatingContract, setIsCreatingContract] = useState(false)
  const [paymentReady, setPaymentReady] = useState(false)
  // Champs préremplis par la lecture des documents, rappelés à l'étape où ils apparaissent.
  const [champsPreremplis, setChampsPreremplis] = useState<ChampsPreremplis>({})
  const noterPreremplis = (emplacement: keyof ChampsPreremplis, champs: ChampPrerempli[]) =>
    setChampsPreremplis((actuel) => ({ ...actuel, [emplacement]: champs }))
  const containerRef = useRef<HTMLDivElement>(null)
  const paymentStepRef = useRef<PaymentStepHandle>(null)

  const merciPath = locale === routing.defaultLocale ? "/merci" : `/${locale}/merci`
  const returnUrl = typeof window !== "undefined" ? `${window.location.origin}${merciPath}` : ""

  const STEPS: { id: StepId; title: string }[] = [
    { id: "duration", title: t("steps.duration") },
    { id: "details", title: t("steps.details") },
    { id: "payment", title: t("steps.payment") },
  ]

  useEffect(() => {
    if (searchParams.get("paiement")) {
      setStatus("cancelled")
      setStepIndex(STEPS.length - 1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const subscriptionSchema = useMemo(() => createSubscriptionSchema(tValidation), [tValidation])

  const form = useForm<SubscriptionFormValues>({
    resolver: zodResolver(subscriptionSchema),
    mode: "onTouched",
    defaultValues: {
      paysImmatriculation: "",
      territoireImmatriculation: "",
      carteGriseBarree: "",
      paysResidence: "",
      territoireResidence: "",
      categorie: initialCategory,
      // ?duree= est transmis par le tarificateur de l'accueil.
      duree: Number(searchParams.get("duree")) || 1,
      cvTier: getPricingConfig(initialCategory).needsCvTier ? "moins-16cv" : undefined,
      ptacTier: getPricingConfig(initialCategory).needsPtacTier ? "moins-3500kg" : undefined,
      quadSubtype: getPricingConfig(initialCategory).needsQuadSubtype ? "voiturette-sans-permis" : undefined,
      immatriculation: "",
      marque: "",
      modele: "",
      dateMiseEnCirculation: "",
      estVehiculeLocation: false,
      nomAgenceLocation: "",
      dateEffet: "",
      heureEffet: "",
      optionAssistance: false,
      optionGarantieConducteur: false,
      optionExtensionTn: false,
      civilite: "",
      nom: "",
      prenom: "",
      dateNaissance: "",
      paysNaissance: "",
      telephoneFixe: "",
      telephoneMobile: "",
      email: "",
      telephonesSupplementaires: [],
      emailsSupplementaires: [],
      motifSouscriptionAutre: "",
      adresse: "",
      codePostal: "",
      ville: "",
      numeroPermis: "",
      dateObtentionPermis: "",
      paysObtentionPermis: "",
      consentCgv: false,
      consentIpid: false,
      consentContrat: false,
      consentDeclarations: false,
      declarationsAcceptedAt: "",
      autresDocuments: [],
    },
  })

  const values = form.watch()
  const pricingConfig = useMemo(() => getPricingConfig(values.categorie), [values.categorie])
  const vehicle = VEHICLE_TYPES.find((v) => v.slug === values.categorie)
  const vehicleLabel = vehicle ? tVehicles(`${vehicle.slug}.label`) : ""

  const isDomTom =
    isDomTomTerritory(values.paysImmatriculation, values.territoireImmatriculation) ||
    isDomTomTerritory(values.paysResidence, values.territoireResidence)

  const isRegistrationBlocked =
    isFrontierRedirectRequired(values.paysImmatriculation, values.categorie) ||
    isResidenceRequirementViolated(values.paysImmatriculation, values.paysResidence)

  const selection: FormulaSelection = {
    duree: values.duree || null,
    cvTier: values.cvTier,
    ptacTier: values.ptacTier,
    quadSubtype: values.quadSubtype,
    optionAssistance: values.optionAssistance,
    optionGarantieConducteur: values.optionGarantieConducteur,
    optionExtensionTn: values.optionExtensionTn,
    isDomTom,
  }

  const breakdown = calculatePrice(values.categorie, selection)

  let tierLabel: string | undefined
  if (pricingConfig.needsCvTier) {
    const tier = CV_TIER_OPTIONS.find((o) => o.value === values.cvTier)
    tierLabel = tier ? tCvTier(tier.value) : undefined
  } else if (pricingConfig.needsPtacTier) {
    const tier = PTAC_TIER_OPTIONS.find((o) => o.value === values.ptacTier)
    tierLabel = tier ? tPtacTier(tier.value) : undefined
  } else if (pricingConfig.needsQuadSubtype) {
    const tier = QUAD_SUBTYPE_OPTIONS.find((o) => o.value === values.quadSubtype)
    tierLabel = tier ? tQuadSubtype(tier.value) : undefined
  }

  const currentStep = STEPS[stepIndex]
  const isLastStep = stepIndex === STEPS.length - 1

  function scrollToTop() {
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  // Centered rather than aligned to the top so the fixed header and the mobile action
  // bar never cover the field. The short delay lets the error messages render first.
  function scrollToFirstError() {
    window.setTimeout(() => {
      const messages = containerRef.current?.querySelectorAll<HTMLElement>('[data-slot="form-message"]') ?? []
      const highest = Array.from(messages)
        .filter((message) => message.offsetParent !== null)
        .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0]
      const target = highest?.closest('[data-slot="form-item"]') ?? highest
      target?.scrollIntoView({ behavior: "smooth", block: "center" })
    }, 50)
  }

  async function goNext() {
    const isValid = await form.trigger(STEP_FIELDS[currentStep.id])
    // Rechecked on step 2 too: the effect time can pass while the customer fills it in.
    const stepOneIssues = getStepOneIssues(form.getValues(), tValidation)
    if (stepOneIssues.length > 0) {
      setStepIndex(0)
      stepOneIssues.forEach((issue) => form.setError(issue.path, { message: issue.message }))
      scrollToFirstError()
      return
    }
    if (!isValid) {
      scrollToFirstError()
      return
    }
    if (currentStep.id === "duration" && isRegistrationBlocked) return
    if (currentStep.id === "details") {
      setDevisError(undefined)
      setDeclarationsOpen(true)
      return
    }
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1))
    scrollToTop()
  }

  // Leaving the payment step to edit anything must force the full create+upload
  // flow to re-run on the next confirm, since a devis/uploaded-keys already set makes
  // handleDeclarationsConfirm skip devis creation entirely (see comment there) and the
  // edited values would never reach the devis.
  function resetDocumentsUploadState() {
    setDevisId(null)
    setUploadedDocumentKeys(new Set())
  }

  function goBack() {
    setStepIndex((i) => {
      const next = Math.max(i - 1, 0)
      if (STEPS[next].id === "details") resetDocumentsUploadState()
      return next
    })
    scrollToTop()
  }

  function goToStep(index: number) {
    const next = Math.max(0, Math.min(index, STEPS.length - 1))
    if (STEPS[next].id !== "payment") resetDocumentsUploadState()
    setStepIndex(next)
    scrollToTop()
  }

  async function onSubmit() {
    setStatus("idle")
    setErrorMessage(undefined)
    setIsPaying(true)
    try {
      if (!devisId) {
        // Shouldn't happen: the payment step is only reachable after handleDeclarationsConfirm
        // has saved a devis. Defensive guard rather than a silent fallback.
        setErrorMessage(t("devisSaveError"))
        setStatus("error")
        return
      }

      const result = await paymentStepRef.current?.confirmPayment()
      // Payment must be confirmed successful — with a real paymentIntentId — before any
      // contract creation is attempted. Nothing below this point runs otherwise.
      if (!result?.success || !result.paymentIntentId) {
        setErrorMessage(result?.errorMessage)
        setStatus("error")
        setDeclarationsOpen(false)
        return
      }

      setIsPaying(false)
      setIsCreatingContract(true)
      // Retries internally (up to 3 attempts, stopping at the first success) and never
      // throws — the loading screen stays up for the whole attempt so the customer only
      // ever sees the thank-you page once contract creation has actually been resolved.
      const contractResult = await createContract({
        paymentIntentId: result.paymentIntentId,
        devisId,
        values: form.getValues(),
      })

      if (!contractResult.success) {
        // The payment is already captured, so the customer must still reach the
        // confirmation page — but this must not vanish silently: log loudly with every
        // id needed to reconcile manually so it doesn't depend on the customer reporting
        // a missing contract.
        console.error("[contract] creation failed after 3 attempts, payment already captured", {
          paymentIntentId: result.paymentIntentId,
          devisId,
        })
      }

      const query = new URLSearchParams({ payment_intent: result.paymentIntentId })
      if (contractResult.numero) query.set("numero", contractResult.numero)
      router.push(`/merci?${query.toString()}`)
    } finally {
      setIsPaying(false)
    }
  }

  async function handleDeclarationsConfirm() {
    setIsSavingDevis(true)
    setDevisError(undefined)
    try {
      // A prior attempt may have already created the CRM client and only failed
      // on document upload or devis creation (e.g. oversized file, network blip)
      // — reuse that clientId instead of creating a duplicate client on retry.
      let clientId = devisClientId
      let credentials = uploadCredentials
      if (!clientId) {
        const clientResult = await createClient({ values: form.getValues() })
        if (!clientResult.success || !clientResult.clientId || !clientResult.uploadToken || !clientResult.uploadUrl) {
          setDevisError(t("devisSaveError"))
          return
        }
        clientId = clientResult.clientId
        credentials = { token: clientResult.uploadToken, url: clientResult.uploadUrl }
        setDevisClientId(clientId)
        setUploadCredentials(credentials)
      }

      // Documents must be confirmed uploaded before the devis is created — a
      // devis should never exist without its supporting documents attached.
      if (!devisId) {
        // A stale duree (still valid per required-field validation but no longer
        // matching a tariff row for the current tier — DurationStep clears it when
        // that happens) would otherwise save a devis with montantEstime: null.
        if (!breakdown) {
          setDevisError(t("priceUnavailableError"))
          return
        }
        if (!credentials) {
          setDevisError(t("documentsUploadError"))
          return
        }

        const { permisRecto, permisVerso, carteGrise, autresDocuments } = form.getValues()
        setUploadProgress(0)
        const uploadResult = await uploadSubscriptionDocuments({
          clientId,
          uploadToken: credentials.token,
          uploadUrl: credentials.url,
          permisRecto,
          permisVerso,
          carteGrise,
          autresDocuments,
          // On a retry after a partial failure, skip whatever already
          // succeeded — the CRM has no upload idempotency, so re-sending a
          // field that already landed would create a duplicate document.
          alreadyUploadedKeys: uploadedDocumentKeys,
          onProgress: setUploadProgress,
        })
        setUploadedDocumentKeys(new Set(uploadResult.uploadedKeys))
        if (!uploadResult.success) {
          setDevisError(t("documentsUploadError"))
          return
        }

        const devisResult = await createDevis({
          clientId,
          values: form.getValues(),
          vehicleLabel,
          montantEstime: breakdown.total,
        })
        if (!devisResult.success || !devisResult.devisId) {
          setDevisError(devisResult.error === "missing_documents" ? t("documentsUploadError") : t("devisSaveError"))
          return
        }
        setDevisId(devisResult.devisId)
      }

      form.setValue("consentDeclarations", true)
      form.setValue("declarationsAcceptedAt", new Date().toISOString())
      setDeclarationsOpen(false)
      setStepIndex((i) => Math.min(i + 1, STEPS.length - 1))
      scrollToTop()
    } finally {
      setIsSavingDevis(false)
      setUploadProgress(0)
    }
  }

  return (
    <div ref={containerRef} className="grid grid-cols-1 gap-8 pb-32 lg:grid-cols-[1fr_360px] lg:items-start lg:pb-0">
      <div className="rounded-3xl border border-border bg-white p-6 shadow-xl shadow-slate-900/10 sm:p-8">
        {isCreatingContract ? (
          <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
            <Loader2 className="size-10 animate-spin text-primary" />
            <p className="text-lg font-bold text-navy">{t("finalizing.heading")}</p>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{t("finalizing.body")}</p>
          </div>
        ) : (
          <>
            <StepIndicator steps={STEPS} currentStep={stepIndex} />

            <Form {...form}>
              <form
                className="mt-8 flex flex-col gap-6"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault()
                  if (isLastStep) {
                    void onSubmit()
                  } else {
                    void goNext()
                  }
                }}
              >
                {currentStep.id === "duration" ? (
                  <div className="flex flex-col gap-8">
                    {LECTURE_DOCUMENTS_ACTIVE ? <DocumentsScanIntro form={form} onRemplis={noterPreremplis} /> : null}
                    <DurationStep form={form} />
                    <EffectDateStep form={form} />
                    <VehicleStep form={form} />
                    <LocalisationStep form={form} />
                    <OptionsStep form={form} />
                  </div>
                ) : null}
                {currentStep.id === "details" ? (
                  <div className="flex flex-col gap-8">
                    <MotifStep form={form} />
                    <DriverStep form={form} permisPreremplis={champsPreremplis.permis_recto} onRemplis={noterPreremplis} />
                    <DocumentsConsentsStep form={form} />
                  </div>
                ) : null}
                {currentStep.id === "payment" ? (
                  <PaymentStep
                    ref={paymentStepRef}
                    form={form}
                    vehicleLabel={vehicleLabel}
                    breakdown={breakdown}
                    devisId={devisId ?? ""}
                    onEdit={goToStep}
                    onReadyChange={setPaymentReady}
                    returnUrl={returnUrl}
                  />
                ) : null}

                <AnimatePresence>
                  {status === "error" || status === "cancelled" ? (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0" />
                      {status === "cancelled" ? t("paymentCancelled") : errorMessage || t("paymentError")}
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                <div className="hidden items-center justify-between gap-3 pt-2 lg:flex">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full"
                    onClick={goBack}
                    disabled={stepIndex === 0}
                  >
                    <ArrowLeft data-icon="inline-start" />
                    {t("buttons.previous")}
                  </Button>
                  <Button
                    type="submit"
                    variant="cta"
                    className="rounded-full"
                    disabled={
                      isPaying ||
                      (isLastStep && !paymentReady) ||
                      (currentStep.id === "duration" && isRegistrationBlocked)
                    }
                  >
                    {isPaying ? (
                      <>
                        <Loader2 className="size-4 animate-spin" data-icon="inline-start" />
                        {t("buttons.sending")}
                      </>
                    ) : isLastStep ? (
                      t("buttons.payLabel", { amount: breakdown ? breakdown.total.toFixed(2) : "—" })
                    ) : (
                      <>
                        {t("buttons.continueLabel")}
                        <ArrowRight data-icon="inline-end" />
                      </>
                    )}
                  </Button>
                </div>

                {/* Mobile-only: pinned to the bottom of the viewport (like the home
                    tarificateur's CTA) so navigation stays reachable without scrolling
                    past long steps (documents, consents). The total price is shown above
                    the buttons so the user always sees it before continuing or going back. */}
                <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t border-border bg-white p-3 pr-20 shadow-[0_-8px_24px_-6px_rgba(0,0,0,0.15)] lg:hidden">
                  {!isLastStep ? (
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-navy">{t("billingSummary.totalToPay")}</span>
                      <span className="text-lg font-extrabold tracking-tight text-orange">
                        {breakdown ? `${breakdown.total.toFixed(2)} €` : "— €"}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      onClick={goBack}
                      disabled={stepIndex === 0}
                    >
                      <ArrowLeft data-icon="inline-start" />
                      {t("buttons.previous")}
                    </Button>
                    <Button
                      type="submit"
                      variant="cta"
                      className="rounded-full"
                      disabled={
                        isPaying ||
                        (isLastStep && !paymentReady) ||
                        (currentStep.id === "duration" && isRegistrationBlocked)
                      }
                    >
                      {isPaying ? (
                        <>
                          <Loader2 className="size-4 animate-spin" data-icon="inline-start" />
                          {t("buttons.sending")}
                        </>
                      ) : isLastStep ? (
                        t("buttons.payLabel", { amount: breakdown ? breakdown.total.toFixed(2) : "—" })
                      ) : (
                        <>
                          {t("buttons.continueLabel")}
                          <ArrowRight data-icon="inline-end" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {isLastStep ? <PaymentHelp variant="tunnel" className="border-t border-border pt-4" /> : null}
              </form>
            </Form>
          </>
        )}
      </div>

      <BillingSummary
        vehicleLabel={vehicleLabel}
        icon={vehicle?.icon}
        duree={values.duree || null}
        tierLabel={tierLabel}
        isDomTom={isDomTom}
        breakdown={breakdown}
      />

      <DeclarationsDialog
        open={declarationsOpen}
        onOpenChange={setDeclarationsOpen}
        onConfirm={handleDeclarationsConfirm}
        isSubmitting={isSavingDevis}
        uploadProgress={uploadProgress}
        errorMessage={devisError}
      />
    </div>
  )
}
