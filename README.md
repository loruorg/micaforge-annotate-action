# Micaforge annotation

A GitHub Action that marks a deploy or a release on your [Micaforge](https://micaforge.com) traffic chart. When visitors or AI crawler fetches change, you see which release came before.

Micaforge is open source web analytics that counts people without cookies and AI crawlers such as GPTBot and ClaudeBot.

## Use it

1. In Micaforge, open **Account > API keys** and create a key with the scope `manage:write`.
2. In the repository, open **Settings > Secrets and variables > Actions** and save the key as `MICAFORGE_API_KEY`.
3. Add a step after your deploy:

```yaml
- uses: loruorg/micaforge-annotate-action@v1
  with:
    api-key: ${{ secrets.MICAFORGE_API_KEY }}
    site: 1
```

`site` is the number in **Settings > Tracking setup** in Micaforge.

Or mark each release:

```yaml
name: Mark the release
on:
  release:
    types: [published]
permissions: {}
jobs:
  annotate:
    runs-on: ubuntu-latest
    steps:
      - uses: loruorg/micaforge-annotate-action@v1
        with:
          api-key: ${{ secrets.MICAFORGE_API_KEY }}
          site: 1
          color: green
```

## Inputs

| Input | Default | Value |
| --- | --- | --- |
| `api-key` | required | A Micaforge API key with the scope `manage:write` |
| `site` | required | The site ID |
| `text` | the release name, or the commit | The note, up to 280 characters |
| `category` | `release` | A word for the kind of event, up to 40 characters |
| `color` | `neutral` | `neutral`, `green` or `red` |
| `host` | `https://api.micaforge.com` | The address of your own Micaforge server |

The output `id` is the ID of the annotation. The step fails when Micaforge refuses the request. To let the deploy pass in that case, add `continue-on-error: true`.

## Privacy

The action sends the note, its time, category and color to your Micaforge server, and nothing to another address. It has no dependencies.

## Star History

<a href="https://gitdebt.com/loruorg/micaforge-annotate-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/loruorg/micaforge-annotate-action/chart.svg?theme=dark&animate=1" />
    <img alt="Cumulative GitHub stars for loruorg/micaforge-annotate-action over time" src="https://api.gitdebt.com/api/repos/loruorg/micaforge-annotate-action/chart.svg?theme=light&animate=1" />
  </picture>
</a>

## Contributors

<a href="https://gitdebt.com/loruorg/micaforge-annotate-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/loruorg/micaforge-annotate-action/stats/contributors.svg?theme=dark&animate=1" />
    <img alt="Everyone who has landed commits in loruorg/micaforge-annotate-action, ranked by commit count" src="https://api.gitdebt.com/api/repos/loruorg/micaforge-annotate-action/stats/contributors.svg?theme=light&animate=1" />
  </picture>
</a>

## License

[MIT](LICENSE). This project has no connection with GitHub.
