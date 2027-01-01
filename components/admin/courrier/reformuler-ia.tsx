"use client"

import { useState } from "react"
import { Sparkles } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import type { GenreDossier } from "@/components/admin/courrier/conversation-equipe"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/** « Reformuler avec l'IA » : propose une autre version du message, à côté de l'original. Rien n'est envoyé au client. */
export function ReformulerIA({
  genre,
  id,
  texte,
  disabled,
  onRemplacer,
}: {
  genre: GenreDossier
  id: string
  texte: string
  // Pendant l'envoi du message : il ne change plus.
  disabled: boolean
  onRemplacer: (texte: string) => void
}) {
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [proposition, setProposition] = useState<{ original: string; texte: string; aVerifier: string | null; modifiable: boolean } | null>(null)
  const original = texte.trim()

  async function demander(mode: "corriger" | "ameliorer") {
    setAttente(true)
    setErreur(null)
    setProposition(null)
    try {
      const res = await fetch("/api/admin/crm/assistant/reformuler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, texte: original, genre, id }),
      })
      await ensureOk(res, "La reformulation n'a pas abouti. Votre message n'a pas changé.")
      const { proposition: texte, aVerifier } = await res.json()
      setProposition({ original, texte, aVerifier: aVerifier ?? null, modifiable: false })
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "La reformulation n'a pas abouti. Votre message n'a pas changé.")
    } finally {
      setAttente(false)
    }
  }

  // Le message a été repris entre-temps : la proposition ne lui correspond plus.
  const p = proposition?.original === original ? proposition : null

  return (
    <div className="space-y-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" disabled={disabled || !original || attente}>
            <Sparkles /> {attente ? "Reformulation en cours..." : "Reformuler avec l'IA"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuItem className="flex-col items-start gap-0" onSelect={() => demander("corriger")}>
            <span>Corriger</span>
            <span className="text-xs text-muted-foreground">Orthographe, grammaire et ponctuation</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="flex-col items-start gap-0" onSelect={() => demander("ameliorer")}>
            <span>Améliorer</span>
            <span className="text-xs text-muted-foreground">Plus clair et plus professionnel, même contenu</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {p ? (
        <div role="status" className="space-y-3 rounded-lg border border-border p-3">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Votre message</p>
              <p className="break-words whitespace-pre-line">{p.original}</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`proposition-${id}`} className="text-xs text-muted-foreground">Proposition</Label>
              {p.modifiable ? (
                <Textarea id={`proposition-${id}`} rows={6} maxLength={2000} autoFocus value={p.texte} onChange={(e) => setProposition({ ...p, texte: e.target.value })} />
              ) : (
                <p id={`proposition-${id}`} className="break-words whitespace-pre-line">{p.texte}</p>
              )}
            </div>
          </div>
          {p.aVerifier ? <p className="text-sm text-amber-700 dark:text-amber-400">{p.aVerifier}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={disabled || !p.texte.trim()}
              onClick={() => {
                onRemplacer(p.texte)
                setProposition(null)
              }}
            >
              Remplacer
            </Button>
            {p.modifiable ? null : (
              <Button size="sm" variant="outline" onClick={() => setProposition({ ...p, modifiable: true })}>Modifier</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setProposition(null)}>Annuler</Button>
          </div>
        </div>
      ) : null}
      {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
    </div>
  )
}
