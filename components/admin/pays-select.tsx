"use client"

import { useEffect, useId, useState } from "react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { PAYS, paysLabel, texteSimple } from "@/lib/admin/pays"

/**
 * Liste de pays avec recherche à la saisie, France en tête, sans texte libre. Une ancienne valeur qui
 * n'est pas dans la liste reste affichée et enregistrée tant qu'un pays n'est pas choisi à la place.
 */
export function PaysSelect({ id, value, onChange }: { id?: string; value: string; onChange: (code: string) => void }) {
  const listeId = useId()
  const [ouvert, setOuvert] = useState(false)
  // Texte en cours de saisie ; null : le champ affiche le pays enregistré.
  const [saisie, setSaisie] = useState<string | null>(null)
  // Option que la touche Entrée choisit ; -1 : aucune.
  const [actif, setActif] = useState(-1)

  const recherche = texteSimple(saisie ?? "")
  const options = PAYS.filter((p) => p.recherche.includes(recherche))

  useEffect(() => {
    if (ouvert) document.getElementById(`${listeId}-${actif}`)?.scrollIntoView({ block: "nearest" })
  }, [ouvert, actif, listeId])

  function ouvrir() {
    if (ouvert) return
    setOuvert(true)
    setActif(PAYS.findIndex((p) => p.code === value))
  }
  function fermer() {
    setOuvert(false)
    setSaisie(null)
  }
  function choisir(code: string) {
    onChange(code)
    fermer()
  }
  // Sans choix dans la liste. Champ vidé : pays effacé. Nom tapé en entier : il compte comme un choix. Sinon, rien ne change.
  function quitter() {
    // Le nom seulement : « al » est aussi le code de l'Albanie, pas le début d'Allemagne.
    const tape = PAYS.find((p) => texteSimple(p.label) === recherche)
    if (saisie !== null && !saisie.trim()) onChange("")
    else if (tape) onChange(tape.code)
    fermer()
  }

  return (
    <div className="relative">
      <Input
        id={id}
        role="combobox"
        aria-expanded={ouvert}
        aria-controls={listeId}
        aria-autocomplete="list"
        aria-activedescendant={ouvert && options[actif] ? `${listeId}-${actif}` : undefined}
        autoComplete="off"
        placeholder="Rechercher un pays"
        value={saisie ?? paysLabel(value)}
        onClick={(e) => {
          e.currentTarget.select()
          ouvrir()
        }}
        onChange={(e) => {
          setSaisie(e.target.value)
          // « Russie » tapé en entier passe avant « Biélorussie », qui le contient.
          const s = texteSimple(e.target.value)
          setActif(s ? Math.max(0, PAYS.filter((p) => p.recherche.includes(s)).findIndex((p) => texteSimple(p.label) === s)) : -1)
          setOuvert(true)
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            if (!ouvert) ouvrir()
            else setActif((i) => Math.min(Math.max(i + (e.key === "ArrowDown" ? 1 : -1), 0), options.length - 1))
          } else if (e.key === "Enter" && ouvert) {
            e.preventDefault()
            if (options[actif]) choisir(options[actif].code)
            else quitter()
          } else if (e.key === "Escape") {
            fermer()
          }
        }}
        onBlur={quitter}
      />
      {ouvert ? (
        <ul
          id={listeId}
          role="listbox"
          aria-label="Pays"
          className="absolute top-full z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
        >
          {options.length === 0 ? <li className="px-2 py-1.5 text-muted-foreground">Aucun pays trouvé.</li> : null}
          {options.map((p, i) => (
            <li
              key={p.code}
              id={`${listeId}-${i}`}
              role="option"
              aria-selected={i === actif}
              className={cn("cursor-pointer rounded-md px-2 py-1.5", i === actif ? "bg-muted" : "hover:bg-muted/60")}
              // Garde le focus dans le champ : sinon il se ferme avant le clic.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choisir(p.code)}
            >
              {p.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
