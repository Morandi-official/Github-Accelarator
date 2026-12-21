"""Run the release DASH implementation on a JVM with synthetic BT slots."""
from pathlib import Path
import subprocess
import tempfile


def main():
    project = Path(__file__).resolve().parents[1]
    source = (project / 'tools/bt/CinemaApplication.java').read_text()
    imports = [line for line in source.splitlines() if line.startswith('import java.')]
    dash = source[source.index('final class LoopbackDash {'):]
    root = project / 'lab'
    root.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=root) as folder:
        java = Path(folder) / 'LoopbackDash.java'
        java.write_text('\n'.join(['package cn.twoplay.arcade;', *imports, dash]))
        subprocess.run(['java', '-jar', project / 'tools/ecj.jar', '-17', '-proc:none',
                        '-warn:-unusedImport', '-encoding', 'UTF-8', '-d', folder,
                        java, project / 'tests/CheckDash.java'], check=True)
        subprocess.run(['java', '-cp', folder, 'cn.twoplay.arcade.CheckDash'],
                       check=True, timeout=45)


if __name__ == '__main__':
    main()
