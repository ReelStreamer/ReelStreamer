using NZBstreamer.Server;

namespace NZBstreamer.Tests;

public sealed class MeilisearchTests
{
    [Test]
    public void DocumentIdsAreStableSafeAndPreserveMessageIdSeparately()
    {
        const string messageId = "<release@example.invalid>";

        var id = MeilisearchZoeker.MaakDocumentId(messageId);

        Assert.That(id, Does.Match("^[a-f0-9]{64}$"));
        Assert.That(MeilisearchZoeker.MaakDocumentId(messageId), Is.EqualTo(id));
        Assert.That(MeilisearchZoeker.MaakDocumentId("<other@example.invalid>"), Is.Not.EqualTo(id));
        Assert.That(id, Does.Not.Contain("@"));
    }
}
