import { DetailField } from "@/components/admin/detail-field"
import { BoutonAppel } from "@/components/admin/telephonie/bouton-appel"
import { clientFullName, phoneLines, type ClientRecord } from "@/lib/admin/crm-types"
import { TELEPHONIE_ACTIVE } from "@/lib/admin/permissions"

// Numéros du client, une ligne par numéro avec son étiquette (portable, fixe, autre) :
// on lit tout de suite lequel appeler, sans deviner.
export function ClientPhoneFields({ client }: { client: ClientRecord | null | undefined }) {
  const lines = phoneLines(client)
  if (lines.length === 0) return <DetailField label="Téléphone" value="—" />
  return (
    <>
      {lines.map((l) => (
        <DetailField
          key={`${l.label}-${l.value}`}
          label={l.label}
          value={
            <span className="flex flex-wrap items-center gap-2">
              {l.value}
              {TELEPHONIE_ACTIVE ? <BoutonAppel numero={l.value} nom={clientFullName(client)} /> : null}
            </span>
          }
        />
      ))}
      {TELEPHONIE_ACTIVE && client?.statutRelation === "PROSPECT" ? (
        <p className="col-span-2 text-xs text-muted-foreground">
          Prospect : un appel commercial demande son accord préalable, sauf s&apos;il a demandé à être rappelé.
        </p>
      ) : null}
    </>
  )
}
