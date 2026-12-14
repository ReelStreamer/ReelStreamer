using Microsoft.AspNetCore.Http;
using ReelStreamer.PluginSdk;

namespace ReelStreamer.Tests;

public class PluginFoutmeldingTests
{
    [Test]
    public async Task Fout_in_een_plugin_wordt_een_melding_zonder_de_fouttekst()
    {
        var ctx = new DefaultHttpContext();
        ctx.Response.Body = new MemoryStream();
        await Plugin.FoutmeldingAsync(ctx, _ => throw new IOException("geheim-pad"));
        Assert.That(ctx.Response.StatusCode, Is.EqualTo(500));
        var tekst = System.Text.Encoding.UTF8.GetString(((MemoryStream)ctx.Response.Body).ToArray());
        Assert.That(tekst, Does.Contain("niet bereikbaar").And.Not.Contain("geheim"));
    }
}
