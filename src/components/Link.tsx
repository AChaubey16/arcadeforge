/**
 * A plain link that loads the next page in full.
 *
 * Do not swap this for next/link. Its in-page navigation fetches files such as
 * `__next.play.$d$slug.__PAGE__.txt`, and Cloudflare's static file server answers names with a `$`
 * with an endless redirect, which leaves a blank page. Every page here is a complete static file,
 * and the speculation rules in the root layout fetch it as soon as a link is hovered or touched.
 */
export default function Link(props: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...props} />;
}
