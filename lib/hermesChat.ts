import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export async function hermesChat(message: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync(
      '/root/SergiuM.Prop/scripts/hermes-wrapper.sh',
      [message],
      {
        encoding: 'utf-8',
        timeout: 120000,
        cwd: '/root/SergiuM.Prop',
        env: { ...process.env, PATH: '/usr/local/bin:/usr/bin:/bin:/root/.local/bin' },
      }
    );

    // Extract response between "☤ Hermes" and the separator
    // Extract response between "☤ Hermes" and "────────────────"
    const match = stdout.match(/☤ Hermes\n([\s\S]*?)\n─{10,}/);
    if (match) {
      let response = match[1].trim();
      // Remove any trailing session info
      response = response.replace(/\n─+[\s\S]*$/, '').trim();
      return response;
    }

    // Fallback: get text between ☤ Hermes and first "────"
    const lines = stdout.split('\n');
    const hermesIdx = lines.findIndex(l => l.includes('☤ Hermes'));
    if (hermesIdx >= 0) {
      const responseLines = [];
      for (let i = hermesIdx + 1; i < lines.length; i++) {
        if (lines[i].startsWith('─')) break;
        responseLines.push(lines[i]);
      }
      return responseLines.join('\n').trim();
    }

    return stdout.trim().slice(-1500);
  } catch (err: any) {
    const msg = err.message || String(err);
    if (msg.includes('timeout')) {
      return '⏳ Hermes încă procesează (peste 120s). Încearcă din nou.';
    }
    // Return stderr if available
    const stderr = err.stderr || '';
    return `⚠️ Hermes error: ${stderr.slice(0, 300) || msg.slice(0, 300)}`;
  }
}
