# Profile cards

The generated README and SVGs can be viewed without a build. Edit `profile/config.json` for the biography, timeline, tool labels, projects and public links. The short descriptions appear on phones. The seven-character labels in the timeline are hashes of those messages, not real Git revisions. The footer only draws a command.

## Local use

From the repository root with Node 22.22.1 or later, run `npm ci`, then `npm run preview`. The server only exposes the rendered README and SVG cards at [localhost](http://127.0.0.1:4173/). Select Light mode or Mobile in the toolbar. The browser's reduced-motion setting selects the finished state.

To rebuild with fresh public numbers, run these commands in order.

```sh
npm run fetch -- --public
npm run render
npm test
npm run check:browser
```

The browser check needs the preview running and a local Chrome installation. It saves screenshots in the ignored data directory. Without a cached snapshot, rendering shows **Unavailable**. Running the fetcher without a token or the explicit public flag leaves the cache alone.

The renderer uses only the 40 × 40 cell values in `profile/portrait.json`. To regenerate them, run `npm run portrait -- /absolute/path/to/photo.jpeg` with a photo outside the repository. The mirrored crop, hand-tuned facial features, background cutoff and seven levels in `profile/portrait.mjs` are specific to the original portrait.

## Public data

The red calendar uses the daily counts that GitHub displays to signed-out visitors. This includes anonymized private activity only when GitHub makes it visible. Change **Contribution settings → Private contributions** above the GitHub graph to control that visibility. The graph covers GitHub’s displayed weeks, which may include a few days before the 365-day stats window. The commit tower uses a separate 365-day search. No repository names or commit messages are used for the graph.

The graph reader sends no credentials. It checks the dates, range and total before accepting the data. Public snapshots in Git history remain visible if you later hide private contributions.

- Anonymous [commit search](https://docs.github.com/en/rest/search/search#search-commits) counts public results by author date on indexed default branches. The fallback graph and streaks cover these commits only. They can differ from the profile contribution graph. PRs and issues are public items opened by the account over the same 365 UTC dates.
- Stars and [language bytes](https://docs.github.com/en/rest/repos/repos#list-repository-languages) cover owned public non-forks. The language grid groups small shares as Other and distributes rounding remainders to fill 100 squares. Followers are the public account count.
- A streak is a run of consecutive active dates in the displayed window. Current ends on its final date. The first longest run wins ties.
- The [built-in token](https://docs.github.com/en/actions/concepts/security/github_token) is scoped to the workflow repository. The job also checks the [GraphQL calendar](https://docs.github.com/en/graphql/reference/users#contributionscollection) and rejects restricted activity or incomplete results. It falls back to anonymous public REST. No personal access token is needed. Incomplete refreshes stop before publication. Only aggregate data is cached.

## Combined commit tower

Run `node profile/commit-total.mjs` on the account owner's computer to refresh the local snapshot. The signed-in GitHub CLI checks [indexed commits](https://docs.github.com/en/search-github/searching-on-github/searching-commits) on default branches by author and date. The combined search must agree with the public and private searches. The script stops if it cannot verify private coverage, including a zero private result. The CLI filters responses to counts. No repository list, commit text or credentials enter the rendering data.

With `--publish`, the script writes just the combined number and UTC date to the `PROFILE_COMMIT_TOTAL` Actions variable. The rendering job reads this value and shows its own date. Other metrics remain public. If the local refresh misses a day, the last verified snapshot stays dated. Removing the variable returns the workflow to public-only stats. Delete the ignored local snapshot to get the same fallback locally.

## Optional refresh

The job is gated by the repository variable `PROFILE_CARDS_ENABLED` set to `true` and requires a public repository on its default branch. If enabled it runs at 04:17 UTC daily, on manual dispatch and on changes to the generator or package files. It can commit and push only changed README and SVG output using the built-in token. Repository rules can block writes. The older snake workflow is independent.

The cards embed subsets of JetBrains Mono under the included SIL Open Font License. Logos come from Simple Icons with custom line icons for missing marks.
