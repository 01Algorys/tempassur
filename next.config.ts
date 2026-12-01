import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Redirections 301 (dossier §8) : anciennes URLs WordPress + ancien schéma de routing
// dynamique /assurance/[slug] de cette même refonte, vers les nouvelles pages produit.
const nextConfig: NextConfig = {
  // Next 15 streams <title>, meta description, canonical and Open Graph tags at the END
  // of <body> for every user agent outside its "HTML-limited bots" list, and that list
  // does not include Googlebot. Google only honours rel=canonical inside <head>, so we
  // match every user agent here: metadata is always rendered in <head>.
  htmlLimitedBots: /.*/,
  // Adresse du CRM : en-tête noindex sur toutes les réponses (pages, API, fichiers), en plus du robots.txt.
  async headers() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: process.env.CRM_HOST ?? "gestion.wnconseil.com" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      },
    ]
  },
  async redirects() {
    return [
      // Ancien schéma /assurance/[slug] (préproduction) -> nouvelles URLs dédiées.
      { source: "/assurance/automobiles", destination: "/assurance-temporaire-automobile", permanent: true },
      { source: "/assurance/poids-lourds", destination: "/assurance-temporaire-poids-lourd", permanent: true },
      { source: "/assurance/camping-cars", destination: "/assurance-temporaire-camping-car", permanent: true },
      { source: "/assurance/quadricycles", destination: "/assurance-temporaire-quadricycle", permanent: true },
      { source: "/assurance/bus-autocars", destination: "/assurance-temporaire-bus-autocar", permanent: true },
      {
        source: "/assurance/tracteurs-agricoles",
        destination: "/assurance-temporaire-tracteur-agricole",
        permanent: true,
      },
      { source: "/assurance/remorques", destination: "/assurance-temporaire-remorque", permanent: true },
      { source: "/assurance/assurance-frontiere", destination: "/assurance-frontiere", permanent: true },

      // Ancienne page CGV de cette refonte -> nouvelle URL courte /cgv.
      { source: "/conditions-generales-de-vente", destination: "/cgv", permanent: true },

      // Fusion des 2 articles doublons sur la plaque WW (dossier §9.1).
      {
        source: "/assurance-temporaire-certificat-provisoire-ww",
        destination: "/blog/souscrire-assurance-temporaire-plaque-ww",
        permanent: true,
      },

      // Anciennes URLs WordPress (tempassur.com), dossier §8.
      { source: "/souscription/", destination: "/souscription", permanent: true },
      { source: "/qui-sommes-nous/", destination: "/qui-sommes-nous", permanent: true },
      { source: "/contactez-nous", destination: "/contact", permanent: true },
      { source: "/nos-garanties", destination: "/assurance-temporaire-automobile", permanent: true },

      // Anciens articles WordPress, publiés à la racine : même adresse, désormais sous /blog.
      ...[
        "assurance-temporaire-pour-tracteur-agricole",
        "assurance-temporaire-caravane-remorque-semi",
        "assurance-temporaire-vs-annuelle",
        "assurance-automobile-temporaire",
        "souscrire-assurance-temporaire-plaque-ww",
        "assurance-temporaire-auto-maghreb-turquie",
        "suppression-vignette-assurance-temporaire",
        "assurance-frontiere-temporaire-auto",
        "garanties-assurance-auto-provisoire",
        "assurance-provisoire-automobile",
      ].map((slug) => ({ source: `/${slug}`, destination: `/blog/${slug}`, permanent: true })),

      // Anciennes pages WordPress -> page équivalente de la refonte. Sans ces redirections,
      // ces adresses (connues de Google et des sites qui les citent) répondaient 404.
      { source: "/assurance-voiture-temporaire-en-ligne", destination: "/assurance-temporaire-automobile", permanent: true },
      { source: "/assurance-temporaire-voiture-export", destination: "/assurance-temporaire-automobile", permanent: true },
      { source: "/assurance-temporaire-poids-lourds", destination: "/assurance-temporaire-poids-lourd", permanent: true },
      { source: "/assurance-remorques-temporaire", destination: "/assurance-temporaire-remorque", permanent: true },
      { source: "/assurance", destination: "/", permanent: true },
      { source: "/faqassurance-auto-temporaire", destination: "/faq", permanent: true },
      { source: "/conditions-generales-de-vente-cgv", destination: "/cgv", permanent: true },
      {
        source: "/politique-de-confidentialite-et-de-cookies",
        destination: "/politique-de-confidentialite",
        permanent: true,
      },
    ]
  },
};

export default withNextIntl(nextConfig);
