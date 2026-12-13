// Kotoba offline speech bridge. Build with scripts/build-speech.ps1.
using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;

internal static class SpeechHost
{
    [DllImport("jtalk.dll", CallingConvention = CallingConvention.StdCall, CharSet = CharSet.Unicode)]
    private static extern IntPtr openjtalk_initializeU16(string voice, string dictionary, string voiceDirectory);
    [DllImport("jtalk.dll", CallingConvention = CallingConvention.StdCall)]
    private static extern void openjtalk_clear(IntPtr handle);
    [DllImport("jtalk.dll", CallingConvention = CallingConvention.StdCall)]
    private static extern void openjtalk_setSpeed(IntPtr handle, double speed);
    [DllImport("jtalk.dll", CallingConvention = CallingConvention.StdCall, CharSet = CharSet.Unicode)]
    [return: MarshalAs(UnmanagedType.I1)]
    private static extern bool openjtalk_speakToFileU16(IntPtr handle, string text, string output);

    private static int Main()
    {
        IntPtr handle = IntPtr.Zero;
        var originalDirectory = Environment.CurrentDirectory;
        var temporaryDirectory = Environment.GetEnvironmentVariable("KOTOBA_SPEECH_TMP") ?? Path.Combine(Path.GetTempPath(), "kotoba-speech-" + Guid.NewGuid().ToString("N"));
        try
        {
            var text = new StreamReader(Console.OpenStandardInput(), Encoding.UTF8).ReadToEnd().Trim();
            if (text.Length == 0 || text.Length > 300) throw new Exception("Invalid speech text");
            var assets = AppDomain.CurrentDomain.BaseDirectory;
            handle = openjtalk_initializeU16(Path.Combine(assets, "mei_normal.htsvoice"), Path.Combine(assets, "open_jtalk_dic_utf_8-1.11"), assets);
            if (handle == IntPtr.Zero) throw new Exception("Cannot initialize Japanese speech");
            openjtalk_setSpeed(handle, 0.85);
            Directory.CreateDirectory(temporaryDirectory);
            // Use an ASCII relative output name even on a Chinese Windows account.
            Environment.CurrentDirectory = temporaryDirectory;
            if (!openjtalk_speakToFileU16(handle, text, "speech.wav")) throw new Exception("Cannot synthesize Japanese speech");
            using (var file = File.OpenRead("speech.wav"))
            using (var output = Console.OpenStandardOutput()) file.CopyTo(output);
            return 0;
        }
        catch (Exception error) { Console.Error.WriteLine(error.Message); return 1; }
        finally
        {
            if (handle != IntPtr.Zero) openjtalk_clear(handle);
            Environment.CurrentDirectory = originalDirectory;
            try { if (Directory.Exists(temporaryDirectory)) Directory.Delete(temporaryDirectory, true); } catch { }
        }
    }
}
