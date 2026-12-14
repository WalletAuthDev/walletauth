{{ with hugo.Data.release }}
{{ if eq .status "verified" }}
## Verified release {{ .version }}

The matching CLI and Skill are published. Verify the installed versions and the tarball digest before credential-bearing operations.

- [Official Skill snapshot]({{ .skill }})
- [GitHub CLI release and verification evidence]({{ .github }})
- [npm package version]({{ .npm }})
- [Exact CLI tarball]({{ .tarball }})

SHA-256: `{{ .sha256 }}`.
{{ else }}
## Release availability

{{ .message }}
{{ end }}
{{ end }}
