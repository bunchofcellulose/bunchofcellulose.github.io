/**
 * Structured data (schema.org JSON-LD) for search engines.
 *
 * The person is described once, from the same content files the page prints
 * (profile.yaml, honors.yaml), so what a search engine is told can never drift
 * from what a reader sees. Every page links to that person by `@id`; the
 * homepage is their `ProfilePage`, essays are `BlogPosting`s by them, and
 * sub-pages carry a breadcrumb.
 */
import { getEntry } from "astro:content";
import { getImage } from "astro:assets";
import { siteConfig } from "../config";

/** Profiles elsewhere that are the same person (`sameAs`), beyond the contacts. */
const ELSEWHERE = [
  "https://www.aoguide.app/olympiads/ioaa/results/in/akshat-srivastava",
  "https://www.aoguide.app/olympiads/usaaao/results/students/akshat-srivastava",
  "https://lichess.org/@/Alumin112",
];

export const personId = (site: URL) => new URL("/#person", site).href;
export const websiteId = (site: URL) => new URL("/#website", site).href;

export async function person(site: URL) {
  const profile = (await getEntry("profile", "profile"))?.data;
  const honors = (await getEntry("honors", "honors"))?.data;
  const portrait = profile?.portrait
    ? new URL((await getImage({ src: profile.portrait, width: 800, format: "jpg" })).src, site).href
    : undefined;

  const sameAs = [
    ...(profile?.contacts ?? []).map((c) => c.href ?? "").filter((h) => /^https?:/.test(h)),
    ...ELSEWHERE,
  ];

  return {
    "@type": "Person",
    "@id": personId(site),
    name: siteConfig.name,
    givenName: siteConfig.name.split(" ")[0],
    familyName: siteConfig.name.split(" ").slice(1).join(" "),
    alternateName: "bunchofcellulose",
    url: new URL("/", site).href,
    image: portrait,
    description: siteConfig.description,
    jobTitle: "Undergraduate student in Physics and Mathematical Sciences",
    affiliation: {
      "@type": "CollegeOrUniversity",
      name: "Nanyang Technological University",
      sameAs: "https://www.ntu.edu.sg",
    },
    nationality: { "@type": "Country", name: "India" },
    memberOf: {
      "@type": "Organization",
      name: "CN Yang Scholars Programme",
      parentOrganization: { "@type": "CollegeOrUniversity", name: "Nanyang Technological University" },
    },
    // AO Guide is an organisation they founded, not another profile of them.
    worksFor: { "@type": "EducationalOrganization", name: "AO Guide", url: "https://www.aoguide.app/" },
    knowsAbout: [
      ...(profile?.keywords ?? []),
      "Astrophysics",
      "Astronomy olympiads",
      "Physics olympiads",
    ],
    // "Gold Medal, IOAA 2026": the year from the date column, which may also
    // name the awarding body ("IOAA, Oct 2026").
    award: (honors?.featured ?? []).map((h) => `${h.title} ${(h.date ?? "").match(/\d{4}/)?.[0] ?? ""}`.trim()),
    sameAs: [...new Set(sameAs)],
  };
}

export function website(site: URL) {
  return {
    "@type": "WebSite",
    "@id": websiteId(site),
    name: siteConfig.name,
    url: new URL("/", site).href,
    inLanguage: "en",
    author: { "@id": personId(site) },
    publisher: { "@id": personId(site) },
  };
}

/** Home › Section › Page, from the path, with the page's own title last. */
export function breadcrumbs(site: URL, path: string, title: string, parents: Record<string, string>) {
  const parts = path.split("/").filter(Boolean);
  const items = [{ name: siteConfig.name, url: new URL("/", site).href }];
  parts.forEach((_, i) => {
    // Trailing slash, matching the canonical URLs the build emits.
    const href = "/" + parts.slice(0, i + 1).join("/") + "/";
    const last = i === parts.length - 1;
    items.push({ name: last ? title : (parents[href.slice(0, -1)] ?? parts[i]), url: new URL(href, site).href });
  });
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
