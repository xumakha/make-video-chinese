using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: AssemblyTitle("Hanzi Studio")]
[assembly: AssemblyProduct("Hanzi Studio")]
[assembly: AssemblyVersion("2.0.4.0")]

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

    static Process Launch() {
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
        return Process.Start(start);
    }

    sealed class Splash : Form {
        readonly Stopwatch clock = Stopwatch.StartNew();
        readonly System.Windows.Forms.Timer animation = new System.Windows.Forms.Timer();

        public Splash(Image artwork) {
            Text = "Hanzi Studio";
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.None;
            ClientSize = new Size(560, 350);
            BackgroundImage = artwork;
            BackgroundImageLayout = ImageLayout.Stretch;
            DoubleBuffered = true;
            ShowInTaskbar = false;
            UseWaitCursor = true;
            animation.Interval = 32;
            animation.Tick += delegate { Invalidate(new Rectangle(200, 320, 160, 4)); };
        }

        protected override void OnPaint(PaintEventArgs e) {
            base.OnPaint(e);
            using (var track = new SolidBrush(Color.FromArgb(65, 255, 255, 255)))
                e.Graphics.FillRectangle(track, 200, 320, 160, 3);
            int x = 200 + (int)(60 * (1 - Math.Cos(clock.Elapsed.TotalSeconds * 3.2)));
            using (var accent = new SolidBrush(Color.FromArgb(255, 173, 117)))
                e.Graphics.FillRectangle(accent, x, 320, 40, 3);
        }

        protected override async void OnShown(EventArgs e) {
            base.OnShown(e);
            animation.Start();
            try {
                // Unpack off the UI thread so the splash animates even on first launch.
                using (var child = await Task.Run(() => Hanzi.Launch())) {
                    var waiting = Stopwatch.StartNew();
                    while (waiting.Elapsed.TotalSeconds < 90) {
                        child.Refresh();
                        if (child.HasExited || child.MainWindowHandle != IntPtr.Zero) break;
                        await Task.Delay(80);
                    }
                }
            } catch (Exception error) {
                Hide();
                MessageBox.Show(error.Message, "Hanzi Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
            } finally {
                Close();
            }
        }

        protected override void Dispose(bool disposing) {
            if (disposing) animation.Dispose();
            base.Dispose(disposing);
        }
    }

    [STAThread]
    static void Main() {
        try {
            Application.EnableVisualStyles();
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("splash.png"))
            using (var image = Image.FromStream(stream))
            using (var splash = new Splash(image))
                Application.Run(splash);
        } catch (Exception e) {
            MessageBox.Show(e.Message, "Hanzi Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
