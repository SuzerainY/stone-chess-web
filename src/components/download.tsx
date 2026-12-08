import { RichText } from "@/components/rich-text";
import { site } from "@/content/site";

export function Download() {
  return (
    <section id="download" aria-labelledby="download-heading" className="mx-auto max-w-5xl px-6 py-20">
      <h2 id="download-heading" className="text-2xl font-semibold tracking-tight">
        {site.download.heading}
      </h2>
      <ol className="mt-8 max-w-3xl space-y-4">
        {site.download.steps.map((step, index) => (
          <li key={index} className="grid grid-cols-[2rem_1fr] items-start gap-x-4">
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-full border font-mono text-sm font-medium"
            >
              {index + 1}
            </span>
            <p className="pt-0.5 leading-7 text-pretty">
              <RichText content={step} />
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-8 max-w-3xl space-y-3 text-sm leading-6 text-pretty text-muted-foreground">
        <p>
          <RichText content={site.download.note} />
        </p>
        <p>
          <RichText content={site.download.caveat} />
        </p>
      </div>
    </section>
  );
}
