/**
 * Site configuration.
 *
 * Content (profile, research, albums, honors, links) lives in `src/content/`.
 * This file holds only the things that are structural: identity, navigation,
 * and which homepage sections are switched on.
 */

export type PageId =
  | "home"
  | "work"
  | "blog"
  | "plates"
  | "honors"
  | "faq"
  | "links"
  | "academics";

export interface NavLink {
  id: PageId;
  label: string;
  href: string;
}

export interface SiteConfig {
  /** Full name, used in the masthead and footer. */
  name: string;
  /** Default <title> for the homepage. */
  title: string;
  /** Default meta description. */
  description: string;
  /**
   * Homepage sections that can be switched off. The title block, abstract and
   * introduction are always shown.
   */
  sections: {
    research: boolean;
    experience: boolean;
    projects: boolean;
    writing: boolean;
    honors: boolean;
    plates: boolean;
  };
  /** How many entries each homepage index section shows. */
  previewCount: number;
  /** How many albums are laid out in the front-page collage. */
  collageCount: number;
}

export const siteConfig: SiteConfig = {
  name: "Akshat Srivastava",
  title: "Akshat Srivastava · Physics and Mathematics, NTU Singapore",
  description:
    "Akshat Srivastava studies physics and mathematics at NTU Singapore as a CN Yang Scholar. Gold medals at IOAA 2025 and 2026; founder of AO Guide.",
  sections: {
    research: true,
    experience: true,
    projects: true,
    writing: true,
    honors: true,
    plates: true,
  },
  previewCount: 3,
  collageCount: 4,
};

/** The header: the sections a visitor browses. */
export const navLinks: NavLink[] = [
  { id: "work", label: "Work", href: "/work" },
  { id: "academics", label: "Academics", href: "/academics" },
  { id: "blog", label: "Writing", href: "/blog" },
  { id: "honors", label: "Honors", href: "/honors" },
  { id: "plates", label: "Plates", href: "/plates" },
];

/**
 * The footer: reference pages that are linked to more than browsed. They left
 * the header when Academics arrived and seven links crowded it.
 */
export const footLinks: NavLink[] = [
  { id: "faq", label: "FAQ", href: "/faq" },
  { id: "links", label: "Links", href: "/links" },
];
