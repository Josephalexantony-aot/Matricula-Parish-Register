namespace Matricula.Api.Modules;

/// <summary>
/// Entries of one register (or members) that are copies of each other.
/// <para><c>exact</c>: identical in every field. <c>sameExceptNumber</c>: identical except the registration number.</para>
/// </summary>
/// <param name="Keep">The copy that stays: the one a certificate or attachment depends on, else the oldest.</param>
/// <param name="Remove">The other copies that may be removed.</param>
/// <param name="Blocked">Other copies that must stay because a certificate was issued from them or they carry attachments.</param>
public sealed record CloneGroup(
    string ModuleKey, string ModuleTitle, string Tier, string Key, int Total, Guid Keep, List<Guid> Remove, List<Guid> Blocked,
    string Title, List<KeyValuePair<string, string>> Summary);
