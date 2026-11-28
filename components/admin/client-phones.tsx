import { DetailField } from "@/components/admin/detail-field"
import { phoneLines, type ClientRecord } from "@/lib/admin/crm-types"

// Numéros du client, une ligne par numéro avec son étiquette (portable, fixe, autre) :
// on lit tout de suite lequel appeler, sans deviner.
export function ClientPhoneFields({ client }: { client: ClientRecord | null | undefined }) {
  const lines = phoneLines(client)
  if (lines.length === 0) return <DetailField label="Téléphone" value="—" />
  return (
    <>
      {lines.map((l) => (
        <DetailField key={`${l.label}-${l.value}`} label={l.label} value={l.value} />
      ))}
    </>
  )
}
