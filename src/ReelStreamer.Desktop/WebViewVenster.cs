using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

namespace ReelStreamer.Desktop;

internal sealed class WebViewVenster : Form
{
    private readonly WebView2 webview = new() { Dock = DockStyle.Fill };

    public WebViewVenster(Uri adres)
    {
        Text = "ReelStreamer";
        Width = 1280;
        Height = 800;
        StartPosition = FormStartPosition.CenterScreen;
        Controls.Add(webview);
        FormClosing += (_, e) => { if (e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); } };
        _ = InitialiseerAsync(adres);
    }

    private async Task InitialiseerAsync(Uri adres)
    {
        try
        {
            var gebruikersdataMap = Path.Combine(Path.GetTempPath(), "ReelStreamer", "webview2");
            await webview.EnsureCoreWebView2Async(await Microsoft.Web.WebView2.Core.CoreWebView2Environment.CreateAsync(userDataFolder: gebruikersdataMap));
            webview.Source = adres;
        }
        catch (Exception e) when (e is COMException or FileNotFoundException or InvalidOperationException)
        {
            Hide();
            try { Process.Start(new ProcessStartInfo(adres.ToString()) { UseShellExecute = true }); } catch (System.ComponentModel.Win32Exception) { }
            MessageBox.Show(
                "De ingebouwde weergave (WebView2) kon niet worden gestart, waarschijnlijk omdat de WebView2-runtime ontbreekt. " +
                "ReelStreamer is in plaats daarvan in de standaardbrowser geopend.\n\nFout: " + e.Message,
                "ReelStreamer", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }
}
