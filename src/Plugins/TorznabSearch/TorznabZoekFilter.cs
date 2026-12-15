using System.Text.Json;

static class TorznabZoekFilter
{
    public static int Minimum(Dictionary<string, JsonElement> instellingen)
        => instellingen.TryGetValue("minimaleSeeders", out var waarde) && waarde.TryGetInt32(out var minimum)
            ? Math.Clamp(minimum, 0, 1000)
            : 0;

    public static bool Voldoet(int? seeders, int minimum)
        => minimum <= 0 || seeders.GetValueOrDefault(-1) >= minimum;
}
