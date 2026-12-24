/**
 * Windows ネイティブコンソール用デバッグ実行ファイル (release/CogniGravity-Debug-12000T.exe) 生成スクリプト
 *
 * Windows 標準の C# コンパイラ (csc.exe) を用いて、ダブルクリックまたはCLI引数付きで
 * release/debug-runner.cjs を即座に実行する軽量コンソール .exe を出力する。
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const releaseDir = path.resolve('release');
fs.mkdirSync(releaseDir, { recursive: true });

const csSourcePath = path.join(releaseDir, '_DebugLauncher.cs');
const exeOutputPath = path.join(releaseDir, 'CogniGravity-Debug-12000T.exe');

const csLines = [
  'using System;',
  'using System.Diagnostics;',
  'using System.IO;',
  'using System.Text;',
  '',
  'class Program {',
  '    static string Quote(string s) {',
  '        return "\\"" + s.Replace("\\"", "\\\\\\"") + "\\"";',
  '    }',
  '    static int Main(string[] args) {',
  '        Console.OutputEncoding = Encoding.UTF8;',
  '        Console.Title = "CogniGravity Simulator v3.6 — Debug Runner (default: until the 3rd civilization ends)";',
  '',
  '        string exeDir = AppDomain.CurrentDomain.BaseDirectory;',
  '        string scriptPath = Path.Combine(exeDir, "debug-runner.cjs");',
  '        if (!File.Exists(scriptPath)) {',
  '            Console.Error.WriteLine("エラー: debug-runner.cjs が見つかりません: " + scriptPath);',
  '            Console.WriteLine("Enterキーで終了します...");',
  '            Console.ReadLine();',
  '            return 1;',
  '        }',
  '',
  '        string argList = Quote(scriptPath);',
  '        if (args.Length == 0) {',
  '            argList += " --interactive";',
  '        } else {',
  '            foreach (string a in args) {',
  '                argList += " " + Quote(a);',
  '            }',
  '        }',
  '',
  '        ProcessStartInfo psi = new ProcessStartInfo();',
  '        psi.FileName = "node";',
  '        psi.Arguments = argList;',
  '        psi.WorkingDirectory = Path.GetFullPath(Path.Combine(exeDir, ".."));',
  '        psi.UseShellExecute = false;',
  '',
  '        try {',
  '            using (Process p = Process.Start(psi)) {',
  '                p.WaitForExit();',
  '                return p.ExitCode;',
  '            }',
  '        } catch (Exception ex) {',
  '            Console.Error.WriteLine("Node.js 実行エラー: " + ex.Message);',
  '            Console.WriteLine("Enterキーで終了します...");',
  '            Console.ReadLine();',
  '            return 1;',
  '        }',
  '    }',
  '}',
];

fs.writeFileSync(csSourcePath, '\uFEFF' + csLines.join('\r\n'), 'utf8');
try {
  execFileSync(cscPath, ['/nologo', '/target:exe', `/out:${exeOutputPath}`, csSourcePath], {
    stdio: 'inherit',
  });
  console.log(`[OK] デバッグ用コンソール実行ファイルを生成しました: ${exeOutputPath}`);
} finally {
  if (fs.existsSync(csSourcePath)) {
    fs.unlinkSync(csSourcePath);
  }
}
