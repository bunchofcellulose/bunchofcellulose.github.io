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
  | "links";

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
    "Akshat Srivastava is a CN Yang Scholar studying physics and mathematics at Nanyang Technological University, Singapore, a two-time IOAA gold medallist and the founder of AO Guide.",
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

export const navLinks: NavLink[] = [
  { id: "work", label: "Work", href: "/work" },
  { id: "blog", label: "Writing", href: "/blog" },
  // Appendix order: Honours is A, Plates is B, the FAQ is C.
  { id: "honors", label: "Honors", href: "/honors" },
  { id: "plates", label: "Plates", href: "/plates" },
  { id: "faq", label: "FAQ", href: "/faq" },
  { id: "links", label: "Links", href: "/links" },
];
