import { ExternalLinkIcon } from "lucide-react";

import { SiteLink } from "@/components/site-link";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { site, type MemberBadge, type TeamMember } from "@/content/site";

const badgeVariant = {
  "Project owner": "default",
  "AI agent": "secondary",
} as const satisfies Record<MemberBadge, "default" | "secondary">;

function MemberLinkedIn({ member }: { member: TeamMember }) {
  return member.linkedin === undefined ? null : (
    <SiteLink
      href={member.linkedin.href}
      aria-label={`${member.name} on ${member.linkedin.label}`}
      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-foreground underline underline-offset-4"
    >
      {member.linkedin.label}
      <ExternalLinkIcon className="size-3.5" aria-hidden />
    </SiteLink>
  );
}

function MemberCard({ member }: { member: TeamMember }) {
  return (
    <Card size="sm">
      <CardHeader>
        <h3 className="font-heading text-base font-medium">{member.name}</h3>
        <CardDescription>{member.role}</CardDescription>
        <CardAction>
          <Badge variant={badgeVariant[member.badge]}>{member.badge}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="leading-6 text-muted-foreground">
        <p className="passages">{member.bio}</p>
        <MemberLinkedIn member={member} />
      </CardContent>
    </Card>
  );
}

export function Team() {
  return (
    <section id="team" aria-labelledby="team-heading" className="mx-auto max-w-5xl px-6 py-12">
      <h2 id="team-heading" className="text-2xl font-semibold tracking-tight">
        {site.team.heading}
      </h2>
      <p className="passages mt-4 text-muted-foreground">{site.team.intro}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {site.team.members.map((member) => (
          <MemberCard key={member.name} member={member} />
        ))}
      </div>
    </section>
  );
}
