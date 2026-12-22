"use client"

import { useState } from "react"
import { useFieldArray, type UseFormReturn } from "react-hook-form"
import { Info, Minus, Plus } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PhoneInput } from "@/components/ui/phone-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getCountryLabel, getCountryOptions, getRegistrationCase } from "@/lib/countries"
import { LECTURE_DOCUMENTS_ACTIVE } from "@/lib/lecture-document"
import { CIVILITE_OPTIONS, type SubscriptionFormValues } from "@/lib/validations/subscription-schema"

import { yearsAgo } from "../date-bounds"
import { DocumentScan, LignePrerempli, type ChampPrerempli, type ChampsPreremplis } from "../document-scan"
import { EuDateInput } from "../eu-date-input"

const fieldClass = "h-11 rounded-lg"
const triggerClass = "h-11 w-full rounded-lg"

interface DriverStepProps {
  form: UseFormReturn<SubscriptionFormValues>
  // Champs préremplis depuis le permis déposé en haut du formulaire (étape 1).
  permisPreremplis?: ChampPrerempli[]
  onRemplis?: (emplacement: keyof ChampsPreremplis, champs: ChampPrerempli[]) => void
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="sm:col-span-2">
      <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={onClick}>
        <Plus data-icon="inline-start" />
        {label}
      </Button>
    </div>
  )
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 rounded-lg" onClick={onClick} aria-label={label}>
      <Minus />
    </Button>
  )
}

export function DriverStep({ form, permisPreremplis = [], onRemplis }: DriverStepProps) {
  const t = useTranslations("wizard.driver")
  const tCommon = useTranslations("common")
  const tCivilite = useTranslations("pricingLabels.civilite")
  const locale = useLocale()
  const countryOptions = getCountryOptions(locale)

  const phones = useFieldArray({ control: form.control, name: "telephonesSupplementaires" })
  const emails = useFieldArray({ control: form.control, name: "emailsSupplementaires" })

  const paysImmatriculation = form.watch("paysImmatriculation")
  const paysObtentionPermis = form.watch("paysObtentionPermis")
  // Permis déjà déposé à l'ouverture de cette étape (en haut du formulaire) : on ne le redemande pas.
  const [permisDejaDepose] = useState(() => Boolean(form.getValues("permisRecto")))

  const registrationCase = getRegistrationCase(paysImmatriculation)
  const showProofOfDomicileNotice =
    registrationCase === "restricted" && paysObtentionPermis !== "" && paysObtentionPermis !== "FR"

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        <h3 className="text-lg font-bold text-navy">{t("heading")}</h3>

        <div className="flex items-start gap-2 rounded-xl bg-secondary px-4 py-3 text-sm text-navy">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
          {t("whoCanSubscribeNotice")}
        </div>

        {LECTURE_DOCUMENTS_ACTIVE ? (
          permisDejaDepose ? (
            <LignePrerempli champs={permisPreremplis} />
          ) : (
            <DocumentScan form={form} emplacement="permis_recto" onRemplis={onRemplis} />
          )
        ) : null}

        <div className="flex flex-col gap-4">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("identity")}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="civilite"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>{t("civilite")}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className={triggerClass}>
                        <SelectValue placeholder={t("civilitePlaceholder")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CIVILITE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {tCivilite(option.translationKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="prenom"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("prenom")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("prenomPlaceholder")} className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nom"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nom")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("nomPlaceholder")} className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div>
              <FormField
                control={form.control}
                name="dateNaissance"
                render={({ field }) => (
                  <FormItem >
                    <FormLabel>{t("dateNaissance")}</FormLabel>
                    <FormControl>
                      <EuDateInput className={fieldClass} minDate={new Date(1920, 0, 1)} maxDate={yearsAgo(21)} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="paysNaissance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("paysNaissance")}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className={triggerClass}>
                        <SelectValue placeholder={t("paysNaissancePlaceholder")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {countryOptions.map((country) => (
                        <SelectItem key={country.code} value={country.code}>
                          {getCountryLabel(country.code, locale, tCommon("otherCountry"))}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("coordonnees")}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="telephoneMobile"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("mobile")}</FormLabel>
                  <FormControl>
                    <PhoneInput
                      placeholder={t("mobilePlaceholder")}
                      className={fieldClass}
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? "")}
                      onBlur={field.onBlur}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="telephoneFixe"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("fixe")}</FormLabel>
                  <FormControl>
                    <PhoneInput
                      placeholder={t("fixePlaceholder")}
                      className={fieldClass}
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? "")}
                      onBlur={field.onBlur}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {phones.fields.map((item, index) => (
              <FormField
                key={item.id}
                control={form.control}
                name={`telephonesSupplementaires.${index}.value`}
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{t("extraPhone")}</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <PhoneInput
                          className={`${fieldClass} flex-1`}
                          value={field.value}
                          onChange={(value) => field.onChange(value ?? "")}
                          onBlur={field.onBlur}
                        />
                      </FormControl>
                      <RemoveButton label={t("remove")} onClick={() => phones.remove(index)} />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            <AddButton label={t("addPhone")} onClick={() => phones.append({ value: "" })} />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>{t("email")}</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder={t("emailPlaceholder")} className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {emails.fields.map((item, index) => (
              <FormField
                key={item.id}
                control={form.control}
                name={`emailsSupplementaires.${index}.value`}
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{t("extraEmail")}</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input type="email" placeholder={t("emailPlaceholder")} className={fieldClass} {...field} />
                      </FormControl>
                      <RemoveButton label={t("remove")} onClick={() => emails.remove(index)} />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            <AddButton label={t("addEmail")} onClick={() => emails.append({ value: "" })} />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("adresseHeading")}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="adresse"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>{t("adresse")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("adressePlaceholder")} className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="codePostal"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("codePostal")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("codePostalPlaceholder")} className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="ville"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("ville")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("villePlaceholder")} className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <h3 className="text-lg font-bold text-navy">{t("permisHeading")}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="numeroPermis"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("numeroPermis")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("numeroPermisPlaceholder")} className={fieldClass} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="dateObtentionPermis"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("dateObtention")}</FormLabel>
                <FormControl>
                  <EuDateInput className={fieldClass} minDate={new Date(1940, 0, 1)} maxDate={yearsAgo(2)} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="paysObtentionPermis"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("paysObtention")}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className={triggerClass}>
                      <SelectValue placeholder={t("paysNaissancePlaceholder")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {countryOptions.map((country) => (
                      <SelectItem key={country.code} value={country.code}>
                        {getCountryLabel(country.code, locale, tCommon("otherCountry"))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {showProofOfDomicileNotice ? (
          <div className="flex items-start gap-2 rounded-xl bg-secondary px-4 py-3 text-sm text-navy">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            {t("proofOfDomicileNotice")}
          </div>
        ) : null}
      </div>
    </div>
  )
}
