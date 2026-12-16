using System;
using System.Diagnostics;

using System.IO;
using System.IO.Compression;

using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Hanzi Studio")]
[assembly: AssemblyProduct("Hanzi Studio")]
[assembly: AssemblyVersion("2.0.0.0")]

internal static class Hanzi {
    static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Hanzi Studio");

    static string Install() {
        Directory.CreateDirectory(Home);
        var assembly = Assembly.GetExecutingAssembly();
        string app = Path.Combine(Home, "app-" + assembly.ManifestModule.ModuleVersionId.ToString("N"));
        if (!Directory.Exists(app)) {
            string tmp = app + "-" + Guid.NewGuid().ToString("N");
            try {
                using (var payload = assembly.GetManifestResourceStream("payload.zip"))
                using (var archive = new ZipArchive(payload, ZipArchiveMode.Read))
                    archive.ExtractToDirectory(tmp);
                string desktopZip = Path.Combine(tmp, "runtime", "desktop.zip");
                ZipFile.ExtractToDirectory(desktopZip, Path.Combine(tmp, "desktop"));
                File.Delete(desktopZip);
                Directory.Move(tmp, app);
            } finally {
                if (Directory.Exists(tmp)) Directory.Delete(tmp, true);
            }
        }
        return app;
    }

    [STAThread]
    static void Main() {
        try {
            string app;
            using (var gate = new Mutex(false, @"Local\HanziStudio-Install")) {
                try { gate.WaitOne(); } catch (AbandonedMutexException) {}
                try { app = Install(); } finally { gate.ReleaseMutex(); }
            }
            var start = new ProcessStartInfo(Path.Combine(app, "desktop", "electron.exe"), "desktop.cjs");
            start.WorkingDirectory = app;
            start.UseShellExecute = false;
            start.EnvironmentVariables["PATH"] = Path.Combine(app,"runtime") + ";" + Environment.GetEnvironmentVariable("PATH");
            start.EnvironmentVariables["HANZI_DATA"] = Home;
            Process.Start(start);
        } catch (Exception e) {
            MessageBox.Show(e.Message, "Hanzi Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
