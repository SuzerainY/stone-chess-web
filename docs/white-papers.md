# White paper conventions

What a Stone Chess paper must be: how it is written, what evidence it needs and how it looks. The steps for adding, printing and publishing one are in the [README](../README.md#publishing-work). The model to copy is [label-depth-by-position.ts](../src/content/papers/label-depth-by-position.ts), at `/archive/label-depth-by-position`.

Rules marked **(tested)** fail `npm test` when broken. The rest are for the writer and the reviewer to check.

## What earns a paper

- It gives another engine builder something they can use.
- It follows one line from hypothesis to test to result, and says what Stone changed because of it. "Nothing" is an acceptable answer.
- It reports every test whose rule was fixed in advance, whichever way the result went.

## Who does what

- The project owner approves the text and the publication, and is the named accountable person.
- The website team writes the paper, designs the page and brings it to the owner.
- Whoever ran the experiments supplies the evidence and checks every claim against it.

## Status and dates

| Status | Meaning | Date shown |
|---|---|---|
| `draft` | Preliminary and public, with the draft notice on the page, PDF and evidence | First drafted |
| `in-progress` | Published, with more results to come | First published |
| `complete` | Published, with no pending results **(tested)**. The badge says "Published" | First published |

- A published paper has a `revisions` entry on its publication date **(tested)**, and that date never changes.
- A result that is still to come is a pending block, with the rule it will be judged by and the date that rule was fixed.
- "Revision" is the word for a paper's text: each `revisions` entry is one, and the page shows its number. "Version" is only for the thing a paper describes, such as position types 2.0.0.

## Editions

A paper that describes a versioned list, such as the position types, is an edition of it: one paper for each version of the list, each at its own address. The model is [position-types-2.0.0.ts](../src/content/papers/position-types-2.0.0.ts).

- The paper sets `edition` to the list and its version. Its slug is the two joined, such as `position-types-2.0.0` **(tested)**, and a paper that shows position types must be an edition **(tested)**.
- The page and its title, the Archive card, the feed, the share image and the citation name the edition, such as "Position types 2.0.0". The names of each list are in `editionNames` in [archive.ts](../src/content/archive.ts).
- The current edition is the newest published one **(tested)**. A draft is current only while no edition is published, so a draft never replaces a published edition.
- All editions of a list share one Archive card. It shows the current edition and links every other one **(tested)**. The grouping comes from `edition` alone, in [works.ts](../src/archive/works.ts).
- An edition's page says so when a newer one is published, and links to it **(tested)**. Drafts do not count.
- An edition's PDF gives the address of the newest edition under its own **(tested)**.
- `/archive/<list>` leads to the current edition. It is a permanent address, but what it shows changes, so **citations never use it**: cite the edition's own address. Add a route like [position-types/route.ts](../src/app/archive/position-types/route.ts) for a new list.
- Every version of the list gets its own edition. Earlier editions stay as they are, so a paper that cites one still points at the right rules. The steps are in the [README](../README.md#publish-a-new-edition).
- A change to the list's wording alone waits for its next larger version. If the wording misleads readers meanwhile, correct the current edition with a dated `revisions` entry, which is a revision of the text and not a new edition. Fix any other mistake in an edition the same way.

## Title and abstract

- The title says what was measured, like a research paper: "Measuring how the impact of search depth varies by position type". It is not a question or a slogan.
- The abstract runs in this order:
  1. why the question matters, and the question;
  2. what we did, with the size of the data;
  3. numbered findings, each opening with a bold one-sentence claim, then its figures, interval and conditions;
  4. one closing sentence on what we test next, standing alone.
- The abstract explains every special term the first time it is used, because many readers stop there.
- It has no citations or references to other sections in its opening passage, because feeds and link previews show that text alone **(tested)**.

## Sections

In this order, leaving out what does not apply:

1. **Question:** the problem, and the claims to test, from weakest to strongest.
2. **Setup:** engine version, data, exclusions and the measure of error or strength.
3. **Results:** one section for each claim, with what it shows and what it does not.
4. **Next Steps**
5. **Limits** **(tested)**
6. **Earlier work**
7. **Reproducibility:** commits, hashes, and every look at the data before and after a result, with its time.
8. **What didn't work** **(tested)**

Contributions, references, appendices, revision history and the citation follow. Long rules, such as how examples were drawn, go in an appendix. So does **How it came about**: a few short paragraphs on what we were looking into, the question it raised and what the first look found. It says plainly when an idea came after seeing data, and leaves the times to Reproducibility.

## Claims

- Say only what was measured, and give the conditions beside it: engine version, node limit, data set and sample size.
- Give an interval with a measured result, and say how it was computed. If there is none, say so.
- Keep measures apart. A label closer to the game's result is not a stronger net, and strength at fixed nodes is not a rating.
- Fix the rule before the run, and give its date. Say plainly when a rule or a choice came later.
- If a signal tied or the choice was ours, say that. Do not call it a winner.
- Make no claim of being first. Cite the earlier work instead.
- Do not quote results from a sample too small to support them, or from an unfrozen definition.
- Results by position type name the list's version and fingerprint, the data set and the sample. Draft lists are not quoted for results.
- Claim no rating for a version of Stone that has not been released and measured.

## Evidence

- Every figure comes from a file in the paper's `evidence/` folder. Numbers in tables and charts, and those quoted with `quoting(...)`, must appear in that file **(tested)**. A number typed as plain text is not checked, so quote every result.
- Each evidence set has a `provenance.json` with its commits, command, inputs, programs, outputs and SHA-256 hashes **(tested)**.
- Evidence files are published exactly as they were made. They hold no machine paths **(tested)** and no personal details.
- A figure worked out from others shows its working, with a derived cell **(tested)**.
- Commits, pull requests and releases link to GitHub. Never delete a branch that holds a commit a paper links to.

## Chess boards

Show a board wherever the text discusses a position and seeing it would help. Leave it out where it would only decorate.

- **Say what it is.** A position made to explain an idea is captioned as an illustration, not from our data.
- **Draw real positions by a rule,** fixed before anyone sees them, with the rule in an appendix. Do not swap a dull one for a prettier one. Publish the whole draw as evidence.
- **Give scores from White's view,** in centipawns with White's win chance, and name the node limit of each search. Engine scores change sides every move, so two plies are unreadable without this.
- **Highlight the last move** when the board follows a move. The page adds whose turn it is.
- **One example shows what something looks like.** It does not prove it, and the text says so.
- **Explain a score's change only from the record.** Do not guess at a tactic.
- **Name no position type as important** until its gain has been measured.
- Every board is a legal position, and its last move fits it **(tested)**. Scores on a board need a test that ties them to that position's own record, as in [label-depth-by-position.test.ts](../src/content/papers/label-depth-by-position.test.ts).

Layout follows from the number of boards in a block: one sits beside its text, two fill the width, four sit in a row, and any other number sits three across.

### The board component

Every paper board goes through one component, [PaperBoard](../src/components/archive/paper-board.tsx). It puts the title and whose turn it is above the board, the files and ranks outside it, never on its squares, and the key and caption below. A paper passes plain data ([BoardData](../src/archive/board.ts)), and a `boards` block takes the same fields on each board:

- `fen`, the position, and an optional `lastMove`;
- `orientation`, White's side unless it says `"black"`;
- `marks` on squares, each an `outline`, `corner` triangle, `hatch` or `dot`, and `arrows` from one square to another;
- `key`, one label for each kind of mark the board draws.

Marks say what is drawn, not what it means: the key says what it means. Every kind of mark drawn needs a key label, and the key has no label for a mark not drawn **(tested)**, as does a square that does not exist.

```ts
{
  name: "An outpost",
  fen: "6k1/5ppp/3p4/2pN4/2P1P3/8/5PPP/6K1 b - - 0 1",
  marks: [
    { square: "d5", shape: "outline" },
    { square: "c4", shape: "corner" },
    { square: "e4", shape: "corner" },
  ],
  key: [
    { mark: "outline", label: "knight" },
    { mark: "corner", label: "pawns defending it" },
  ],
  text: ["No black pawn can drive the knight away."],
}
```

## Tables and figures

- Captions go above tables, charts and boards, and say what the reader should see.
- A chart shows its intervals when they exist. Reference lines and series, such as a ceiling or random picks, are dashed.
- Each table and chart links to its data, code and hashes.

## Writing

- American spelling: labeled, color, center.
- No em dashes. Use a comma, parentheses, a colon or two sentences.
- Plain words and short sentences. Define a term in parentheses at first use, as in "held-out games (set aside to check the signals, and not used to choose them)".
- Write out numbers with commas: 48,985,510. Use the same unit for the same thing throughout.
- Times give their time zone. Dates are `2026-12-28` in data and "28 December 2026" in prose.
- Keep the story to what a reader needs. Internal timing and process belong in Reproducibility or nowhere.

## Authors and credit

- The author is "Stone Chess". The contribution statement names the accountable person, by name and role only.
- AI agents are named with their role and model, and the statement says what each did and that they are AI. Never imply that a human expert checked something when none did.
- When an agent proposed an idea, the text credits it. When the owner did, the text says that.
- Credits are grouped by working session. Each group lists its agents once, and credits each agent or set of agents once **(tested)**. A task given to a model directly, not to an agent, is listed as a single task with its model.

## Licences

| Part | Licence |
|---|---|
| Paper text | CC BY 4.0 |
| Data | CC0 1.0 |
| Programs | MIT |

## Page and PDF

- The page has the site header, a contents list with a way back to the Archive, and a Share menu. The list is on the left from 1024 px. On narrower screens it opens from a bar under the header, which names the current section.
- Prose is justified. Files and outside links open in a new tab.
- The PDF is US Letter with half-inch margins, and is printed again after every change **(tested once published)**. Boards and charts print as shapes, not pictures, and each stays on one page with its caption.
- Headings, and labels that lead into a list or a strip, stay on the page of what follows them. Headings do this through `globals.css`. Give a label of your own `print:break-after-avoid`.
- The Archive card shows the title, the edition and links to the other editions if there are any, status, dates, an expandable abstract and Share.

## Before asking the owner to approve

- [ ] Every claim was checked by whoever ran the experiment.
- [ ] Limits and What didn't work are complete and honest.
- [ ] Each board says whether it is real or an illustration.
- [ ] No em dashes, British spellings or undefined terms.
- [ ] `npm test`, `npm run lint` and `npm run build` pass.
- [ ] The page was read in light and dark, and at phone width.
- [ ] The PDF was printed again and read page by page.
