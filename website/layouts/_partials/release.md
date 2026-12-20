{{ with hugo.Data.release }}
{{ if eq .status "verified" }}
## Verified release {{ .version }}

The matching CLI and Skill are published. Verify the installed versions and the tarball digest before credential-bearing operations.

- [Official Skill catalog snapshot]({{ .skill }})
- [Pinned Skill entry](/skills/walletauth/{{ .version }}/SKILL.md)
- [Pinned Skill license](/skills/walletauth/{{ .version }}/LICENSE)
- [Pinned Skill workflow reference](/skills/walletauth/{{ .version }}/references/workflow.md)
- [Current Skill entry](/skills/walletauth/SKILL.md)
- [GitHub CLI release and verification evidence]({{ .github }})
- [npm package version]({{ .npm }})
- [Exact CLI tarball]({{ .tarball }})

```sh
walletauth doctor --skill-version {{ .version }}
```

SHA-256: `{{ .sha256 }}`.
{{ else }}
## Release availability

{{ .message }}
{{ end }}
{{ end }}
