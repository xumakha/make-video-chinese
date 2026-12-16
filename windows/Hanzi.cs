using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Hanzi Studio")]
[assembly: AssemblyProduct("Hanzi Studio")]
[assembly: AssemblyVersion("1.0.0.0")]

internal static class Hanzi {
    const string Url = "http://127.0.0.1:3765/";
    static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Hanzi Studio");

    static bool Ready() {
        try {
            var request = (HttpWebRequest)WebRequest.Create(Url + "hanzi-ready");
            request.Proxy = null;
            request.Timeout = 500;
            request.AllowAutoRedirect = false;
            using (var response = request.GetResponse())
            using (var reader = new StreamReader(response.GetResponseStream()))
                return reader.ReadToEnd() == "Hanzi Studio";
        } catch (WebException) { return false; }
    }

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
                Directory.Move(tmp, app);
            } finally {
                if (Directory.Exists(tmp)) Directory.Delete(tmp, true);
            }
        }
        return app;
    }

    static void Open() { Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true }); }

    static void Run() {
        if (Ready()) { Open(); return; }
        var app = Install();
        var runtime = Path.Combine(app, "runtime");
        var start = new ProcessStartInfo(Path.Combine(runtime, "node.exe"), "server.cjs");
        start.WorkingDirectory = app;
        start.UseShellExecute = false;
        start.CreateNoWindow = true;
        start.EnvironmentVariables["PATH"] = runtime + ";" + Environment.GetEnvironmentVariable("PATH");
        start.EnvironmentVariables["HANZI_DATA"] = Home;
        using (var server = Process.Start(start)) {
            try {
                for (int i=0; i<150 && !server.HasExited && !Ready(); ++i) Thread.Sleep(200);
                if (!Ready()) throw new Exception("Không mở được Hanzi Studio. Hãy đóng phiên cũ và kiểm tra cổng 3765.");
                using (var tray = new NotifyIcon())
                using (var menu = new ContextMenuStrip())
                using (var timer = new System.Windows.Forms.Timer()) {
                    menu.Items.Add("Mở Hanzi Studio", null, delegate { Open(); });
                    menu.Items.Add("Thư mục video", null, delegate { Process.Start("explorer.exe", "\"" + Path.Combine(Home,"output") + "\""); });
                    menu.Items.Add("Thoát", null, delegate { Application.ExitThread(); });
                    tray.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                    tray.Text = "Hanzi Studio";
                    tray.ContextMenuStrip = menu;
                    tray.DoubleClick += delegate { Open(); };
                    tray.Visible = true;
                    timer.Interval = 1500;
                    timer.Tick += delegate { if (server.HasExited) Application.ExitThread(); };
                    timer.Start();
                    Open();
                    Application.Run();
                    tray.Visible = false;
                }
            } finally {
                if (!server.HasExited) server.Kill();
            }
        }
    }

    [STAThread]
    static void Main() {
        try {
            Application.EnableVisualStyles();
            using (var gate = new Mutex(false, @"Local\HanziStudio-3765")) {
                try {
                    if (!gate.WaitOne(0)) {
                        for (int i=0; i<150; ++i) {
                            if (Ready()) { Open(); return; }
                            Thread.Sleep(200);
                        }
                        throw new Exception("Hanzi Studio đang khởi động. Hãy thử lại.");
                    }
                } catch (AbandonedMutexException) {}
                try { Run(); } finally { gate.ReleaseMutex(); }
            }
        } catch (Exception e) {
            MessageBox.Show(e.Message, "Hanzi Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
