import { RichText } from "@/components/rich-text";
import { site } from "@/content/site";

export function About() {
  return (
    <section aria-labelledby="about" className="mx-auto grid max-w-5xl gap-x-12 gap-y-6 px-6 py-12 lg:grid-cols-[3fr_2fr]">
      <div>
        <h2 id="about" className="text-2xl font-semibold tracking-tight">
          {site.about.heading}
        </h2>
        <div className="mt-6 space-y-4 leading-7 text-muted-foreground">
          {site.about.paragraphs.map((paragraph, index) => (
            <p key={index}>
              <RichText content={paragraph} />
            </p>
          ))}
        </div>
      </div>
      <aside aria-labelledby="status" className="self-start rounded-xl border bg-muted/40 p-6">
        <h2 id="status" className="font-semibold tracking-tight">
          {site.status.heading}
        </h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          <RichText content={site.status.body} />
        </p>
      </aside>
    </section>
  );
}
