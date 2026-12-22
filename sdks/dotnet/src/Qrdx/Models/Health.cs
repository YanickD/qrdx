namespace Qrdx;

/// <summary>The workspace's live codes that won't work for someone scanning them (<c>GET /health</c>): what the dashboard's Health page shows.</summary>
public sealed record HealthReport
{
    /// <summary>When the report was made.</summary>
    public required DateTimeOffset GeneratedAt { get; init; }

    /// <summary>The workspace's codes and issues, counted.</summary>
    public required HealthSummary Summary { get; init; }

    /// <summary>Issues matching <see cref="HealthOptions.Type"/> and <see cref="HealthOptions.Severity"/>, before <see cref="HealthOptions.Limit"/>.</summary>
    public required int Total { get; init; }

    /// <summary>The issues, the worst first, then the most scanned in 30 days.</summary>
    public required IReadOnlyList<HealthIssue> Issues { get; init; }

    /// <summary>Codes paused by their owner: listed, never counted as issues.</summary>
    public required IReadOnlyList<PausedCode> Paused { get; init; }

    /// <summary>The workspace's Health page.</summary>
    public required string Url { get; init; }
}

/// <summary>The counts at the top of a <see cref="HealthReport"/>.</summary>
public sealed record HealthSummary
{
    /// <summary>Live codes, paused ones left out.</summary>
    public required int Codes { get; init; }

    /// <summary>Of those, codes without any issue.</summary>
    public required int Healthy { get; init; }

    /// <summary><see cref="Healthy"/> / <see cref="Codes"/>, 1 when there are none.</summary>
    public required double HealthyShare { get; init; }

    /// <summary>Issues by severity, before any filter.</summary>
    public required HealthIssueCounts Issues { get; init; }

    /// <summary>Codes paused by their owner.</summary>
    public required int Paused { get; init; }

    /// <summary>How far QRdx's destination checks have got.</summary>
    public required HealthDestinations Destinations { get; init; }
}

/// <summary>Issues by severity.</summary>
public sealed record HealthIssueCounts
{
    /// <summary>Scanners get an error or the fallback now.</summary>
    public required int Critical { get; init; }

    /// <summary>Will break soon, or may be broken.</summary>
    public required int Warning { get; init; }

    /// <summary>Worth a look; may be on purpose.</summary>
    public required int Review { get; init; }
}

/// <summary>How far QRdx's destination checks have got.</summary>
public sealed record HealthDestinations
{
    /// <summary><see langword="false"/> on a server whose database doesn't have destination checks yet.</summary>
    public required bool Available { get; init; }

    /// <summary>Distinct destinations with a stored check.</summary>
    public required int Checked { get; init; }

    /// <summary>Destinations waiting for a first check.</summary>
    public required int Unchecked { get; init; }

    /// <summary>The last check; <see langword="null"/> before the first.</summary>
    public required DateTimeOffset? LastCheckedAt { get; init; }
}

/// <summary>One reason a code won't work for someone scanning it.</summary>
public sealed record HealthIssue
{
    /// <summary>The code's id.</summary>
    public required string CodeId { get; init; }

    /// <summary>The code's title, or <see langword="null"/>.</summary>
    public required string? Title { get; init; }

    /// <summary>The link the printed code holds.</summary>
    public required string ShortLink { get; init; }

    /// <summary>What the issue is about.</summary>
    public required HealthIssueType Type { get; init; }

    /// <summary>The exact reason; <see cref="Message"/> says it in a sentence.</summary>
    public required HealthReason Reason { get; init; }

    /// <summary>How bad it is.</summary>
    public required HealthSeverity Severity { get; init; }

    /// <summary>The reason in one English sentence.</summary>
    public required string Message { get; init; }

    /// <summary>The facts behind the reason; which ones are set depends on it.</summary>
    public required HealthIssueDetail Detail { get; init; }

    /// <summary>Scans in the last 30 days; <see langword="null"/> while the code is frozen over Free's limit (its scans are recorded, seeing them needs an upgrade).</summary>
    public required long? Scans30d { get; init; }

    /// <summary>Where it's fixed in the QRdx dashboard.</summary>
    public required HealthFix Fix { get; init; }
}

/// <summary>The facts behind a health issue's reason; which ones are set depends on it.</summary>
public sealed record HealthIssueDetail
{
    /// <summary>The HTTP status the destination answered.</summary>
    public int? Status { get; init; }

    /// <summary>The host the destination's redirects ended on.</summary>
    public string? Host { get; init; }

    /// <summary>The custom domain the code's link uses.</summary>
    public string? Domain { get; init; }

    /// <summary>When the destination or domain was last checked.</summary>
    public DateTimeOffset? CheckedAt { get; init; }

    /// <summary>Failed checks in a row.</summary>
    public int? Failures { get; init; }

    /// <summary>The schedule's start or end.</summary>
    public DateTimeOffset? At { get; init; }

    /// <summary>Scans so far.</summary>
    public long? Used { get; init; }

    /// <summary>The code's scan limit.</summary>
    public long? Limit { get; init; }

    /// <summary>Scans in the 4 weeks before the last 7 days.</summary>
    public long? Before { get; init; }
}

/// <summary>Where a health issue is fixed in the QRdx dashboard.</summary>
public sealed record HealthFix
{
    /// <summary>What the fix does.</summary>
    public required HealthFixAction Action { get; init; }

    /// <summary>What the dashboard's button says.</summary>
    public required string Label { get; init; }

    /// <summary>The dashboard link that fixes it.</summary>
    public required string Url { get; init; }
}

/// <summary>A code its owner paused, in <see cref="HealthReport.Paused"/>.</summary>
public sealed record PausedCode
{
    /// <summary>The code's id.</summary>
    public required string CodeId { get; init; }

    /// <summary>The code's title, or <see langword="null"/>.</summary>
    public required string? Title { get; init; }

    /// <summary>The link the printed code holds.</summary>
    public required string ShortLink { get; init; }

    /// <summary>Scans in the last 30 days; <see langword="null"/> while the code is frozen over Free's limit.</summary>
    public required long? Scans30d { get; init; }
}

/// <summary>What <see cref="CodesService.HealthAsync"/> asks for.</summary>
public sealed record HealthOptions
{
    /// <summary>Only issues of this type.</summary>
    public HealthIssueType? Type { get; init; }

    /// <summary>Only issues of this severity.</summary>
    public HealthSeverity? Severity { get; init; }

    /// <summary>The most issues to return, 1 to 500 (100 by default).</summary>
    public int? Limit { get; init; }
}
