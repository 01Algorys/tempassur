"use client"

import { useRef, type KeyboardEvent, type PointerEvent } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { proxiedFileUrl } from "@/lib/admin/crm-types"
import type { Cadre } from "./types"

const PAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

const borner = (v: number, max: number) => Math.round(Math.min(Math.max(v, 0), max) * 10) / 10
const deplacer = (c: Cadre, x: number, y: number): Cadre => ({ ...c, x: borner(x, 100 - c.l), y: borner(y, 100 - c.h) })

// Contour de la page, à ses vraies proportions, avec un cadre à déplacer par signataire. Le contenu du PDF
// n'est pas dessiné dessous : il s'affiche à côté, dans le lecteur du navigateur.
export function Placement({
  url,
  pages,
  noms,
  cadres,
  onChange,
}: {
  url: string
  pages: { largeur: number; hauteur: number }[]
  noms: string[]
  cadres: Cadre[]
  onChange: (cadres: Cadre[]) => void
}) {
  const changer = (i: number, c: Cadre) => onChange(cadres.map((v, j) => (j === i ? c : v)))
  const affichees = [...new Set(cadres.map((c) => c.page))].sort((a, b) => a - b)
  const nom = (i: number) => noms[i]?.trim() || `Signataire ${i + 1}`

  return (
    <div className="space-y-4">
      {cadres.map((c, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <Label htmlFor={`page-signature-${i}`} className="font-normal">
            {cadres.length > 1 ? `${nom(i)} signe page` : "Signature page"}
          </Label>
          <Input
            id={`page-signature-${i}`}
            type="number"
            min={1}
            max={pages.length}
            className="w-20"
            value={c.page || ""}
            onChange={(e) => changer(i, { ...c, page: Math.min(Math.max(Math.trunc(Number(e.target.value)) || 0, 0), pages.length) })}
            onBlur={() => c.page || changer(i, { ...c, page: pages.length })}
          />
          <span className="text-sm text-muted-foreground">sur {pages.length}</span>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        Déplacez le cadre avec la souris, le doigt ou les flèches du clavier. Comparez avec le document :{" "}
        <a href={proxiedFileUrl(url)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          ouvrir le PDF
        </a>
        .
      </p>
      {affichees.filter((p) => p > 0).map((p) => (
        <div key={p} className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">Emplacement, page {p}</p>
            <div
              data-page={p}
              className="relative w-full rounded-sm border border-border bg-white"
              style={{ aspectRatio: `${pages[p - 1].largeur} / ${pages[p - 1].hauteur}` }}
            >
              {cadres.map((c, i) => (c.page === p ? <CadreMobile key={i} nom={nom(i)} cadre={c} onChange={(v) => changer(i, v)} /> : null))}
            </div>
          </div>
          <div className="hidden flex-col md:flex">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Document</p>
            <iframe title={`Document, page ${p}`} src={`${proxiedFileUrl(url)}#page=${p}&toolbar=0&view=Fit`} className="w-full flex-1 rounded-sm border border-border" />
          </div>
        </div>
      ))}
    </div>
  )
}

function CadreMobile({ nom, cadre, onChange }: { nom: string; cadre: Cadre; onChange: (c: Cadre) => void }) {
  const prise = useRef<{ x: number; y: number; cadre: Cadre } | null>(null)

  function bouger(e: PointerEvent<HTMLButtonElement>) {
    const page = e.currentTarget.parentElement?.getBoundingClientRect()
    if (!prise.current || !page) return
    const { x, y, cadre: depart } = prise.current
    onChange(deplacer(depart, depart.x + ((e.clientX - x) / page.width) * 100, depart.y + ((e.clientY - y) / page.height) * 100))
  }

  function clavier(e: KeyboardEvent) {
    const pas = PAS[e.key]
    if (!pas) return
    e.preventDefault()
    const force = e.shiftKey ? 5 : 1
    onChange(deplacer(cadre, cadre.x + pas[0] * force, cadre.y + pas[1] * force))
  }

  return (
    <button
      type="button"
      aria-label={`Signature de ${nom}, à ${Math.round(cadre.x)} % du bord gauche et ${Math.round(cadre.y)} % du haut. Flèches pour déplacer.`}
      className="absolute flex cursor-move touch-none flex-col justify-center overflow-hidden rounded-sm border-2 border-dashed border-blue-700 bg-blue-100/80 px-1 text-left text-[11px] leading-tight text-blue-900 outline-none focus-visible:ring-3 focus-visible:ring-blue-400"
      style={{ left: `${cadre.x}%`, top: `${cadre.y}%`, width: `${cadre.l}%`, height: `${cadre.h}%` }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        prise.current = { x: e.clientX, y: e.clientY, cadre }
      }}
      onPointerMove={bouger}
      onPointerUp={() => (prise.current = null)}
      onPointerCancel={() => (prise.current = null)}
      onKeyDown={clavier}
    >
      <span className="truncate font-medium">{nom}</span>
    </button>
  )
}
