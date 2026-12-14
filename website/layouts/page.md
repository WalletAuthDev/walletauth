# {{ .Title }}

[Preferred HTML]({{ (.OutputFormats.Get "HTML").Permalink }})

{{ .RawContent }}
{{ if .Params.release }}
{{ partial "release.md" . }}
{{ end }}
