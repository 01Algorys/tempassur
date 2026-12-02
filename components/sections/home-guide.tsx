import { Link } from "@/i18n/navigation"
import { SectionHeading } from "@/components/shared/section-heading"
import { HOME_GUIDE, type HomeGuideLink } from "@/lib/home-guide-content"

function GuideLinks({ links }: { links: HomeGuideLink[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className="text-sm font-semibold text-primary hover:underline">
            {link.label} →
          </Link>
        </li>
      ))}
    </ul>
  )
}

const paragraph = "mt-3 leading-relaxed text-muted-foreground"
const heading = "text-xl font-bold text-navy"

// Guide de la page d'accueil, affiché en français uniquement (voir app/[locale]/page.tsx).
export function HomeGuide() {
  const { definition, prices, eligibility, situations, countries, versus } = HOME_GUIDE

  return (
    <section className="section-y bg-white">
      <div className="mx-auto max-w-3xl container-px">
        <SectionHeading eyebrow={HOME_GUIDE.eyebrow} title={HOME_GUIDE.title} description={HOME_GUIDE.description} />

        <div className="mt-12 flex flex-col gap-10">
          <div>
            <h3 className={heading}>{definition.heading}</h3>
            {definition.paragraphs.map((text) => (
              <p key={text} className={paragraph}>
                {text}
              </p>
            ))}
            <GuideLinks links={definition.links} />
            <p className="mt-4 text-xs text-muted-foreground">
              Sources :{" "}
              {definition.sources.map((source, index) => (
                <span key={source.href}>
                  {index > 0 ? " · " : ""}
                  <a href={source.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
                    {source.label}
                  </a>
                </span>
              ))}
            </p>
          </div>

          <div>
            <h3 className={heading}>{prices.heading}</h3>
            <p className={paragraph}>{prices.paragraph}</p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-surface text-navy">
                  <tr>
                    {prices.columns.map((column, index) => (
                      <th
                        key={column}
                        scope="col"
                        className={`px-3 py-3 align-bottom leading-snug font-semibold sm:px-4 ${index === 0 ? "text-start" : "text-end"}`}
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {prices.rows.map((row) => (
                    <tr key={row.href}>
                      <th scope="row" className="px-3 py-2.5 text-start font-medium whitespace-nowrap sm:px-4">
                        <Link href={row.href} className="text-primary hover:underline">
                          Assurance auto {row.label}
                        </Link>
                      </th>
                      <td className="px-3 py-2.5 text-end whitespace-nowrap text-foreground/80 tabular-nums sm:px-4">
                        {row.price}
                      </td>
                      <td className="px-3 py-2.5 text-end whitespace-nowrap text-foreground/80 tabular-nums sm:px-4">
                        {row.perDay}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{prices.note}</p>
            <GuideLinks links={prices.links} />
          </div>

          <div>
            <h3 className={heading}>{eligibility.heading}</h3>
            {eligibility.paragraphs.map((text) => (
              <p key={text} className={paragraph}>
                {text}
              </p>
            ))}
          </div>

          <div>
            <h3 className={heading}>{situations.heading}</h3>
            <p className={paragraph}>{situations.paragraph}</p>
            <ul className="mt-4 flex flex-col gap-2">
              {situations.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm font-medium text-primary hover:underline">
                    {item.label} →
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className={heading}>{countries.heading}</h3>
            <p className={paragraph}>{countries.paragraph}</p>
            <GuideLinks links={countries.links} />
          </div>

          <div>
            <h3 className={heading}>{versus.heading}</h3>
            <p className={paragraph}>{versus.paragraph}</p>
            <GuideLinks links={versus.links} />
          </div>
        </div>
      </div>
    </section>
  )
}
