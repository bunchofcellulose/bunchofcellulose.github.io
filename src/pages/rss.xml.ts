import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { siteConfig } from "../config";
import { byPostRecency } from "../lib/order";

/** Feed for the essays. Served at /rss.xml. */
export async function GET(context: APIContext) {
  const posts = (await getCollection("blog")).sort(byPostRecency);

  return rss({
    title: `${siteConfig.name} — Writing`,
    description: siteConfig.description,
    // `site` comes from astro.config.mjs.
    site: context.site!,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.publishDate,
      link: `/blog/${post.id}/`,
      categories: post.data.tags,
    })),
    customData: "<language>en</language>",
  });
}
