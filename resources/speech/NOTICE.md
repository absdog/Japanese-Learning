# Bundled offline Japanese speech

Kotoba bundles this directory with the Windows application via Electron `extraResources`. No runtime download, external API, system speech voice, Python, or standalone service is used.

- **Open JTalk / HTS Engine / MeCab**: notices in `LICENSE` and `open_jtalk_dic_utf_8-1.11/COPYING`. Dictionary source: https://github.com/r9y9/open_jtalk/releases/tag/v1.11.1 .
- **jtalkDLL v0.0.63**, Copyright (c) takayan, MIT. Source/binary: https://github.com/rosmarinus/jtalkdll/releases/tag/v0.0.63 . See `LICENSE-jtalkdll.txt`. Its Open JTalk/HTS Engine implementation supports the bundled UTF-8 dictionary.
- **PortAudio**, Ross Bencina and Phil Burk, MIT. Statically linked in jtalkDLL. See `LICENSE-portaudio.txt`.
- **HTS Voice Mei (normal)**, Copyright (c) 2009–2013 Nagoya Institute of Technology, Department of Computer Science, released by MMDAgent Project Team. **Creative Commons Attribution 3.0**, https://creativecommons.org/licenses/by/3.0/ . See `LICENSE-mei.txt`. Unmodified model: https://github.com/r9y9/pyopenjtalk/tree/master/pyopenjtalk/htsvoice . No endorsement is implied.
- **Microsoft Visual C++ 2015–2022 Redistributable x64, 14.44.35211**: three unmodified application-local DLLs from the Microsoft-signed https://aka.ms/vs/17/release/vc_redist.x64.exe . Terms in `LICENSE-microsoft-vc.rtf`. They are shipped beside the speech host and do not install system components.
- **KotobaSpeech.exe**: built from this repository's `native/SpeechHost.cs` using Windows .NET Framework's C# compiler. It communicates through UTF-8 stdin and WAV stdout. Runtime requirement: Windows 10/11 x64 with .NET Framework 4.x (no Japanese language pack required).

Mei is a statistical synthesized voice. Reading and pitch are automatically predicted; proper names and isolated ambiguous kanji may require reading hints. Speed is set to 0.85× for learning.
