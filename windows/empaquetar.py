#!/usr/bin/env python3
"""
Crea Casino-Windows.zip: Casino.exe, el juego y un Java incluido, para jugar sin instalar nada.
Funciona en Windows, Mac y Linux. Necesita Python 3.9+ y un JDK 17 o más nuevo:

    python windows/empaquetar.py

La primera vez descarga, del repositorio de paquetes de Python, ziglang (compila el .exe) y jdk4py (el Java para Windows).
El resultado queda en target/windows/.
"""
import os, shutil, subprocess, sys, zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
AQUI, OBRA = RAIZ / "windows", RAIZ / "target" / "windows"
JAVA_WINDOWS = "jdk4py==21.0.13.1"
ZIG = "ziglang==0.17.1"
JDK = Path(os.environ["JAVA_HOME"]) / "bin" if os.environ.get("JAVA_HOME") else None


def ejecutar(*orden, **mas):
    subprocess.run([str(x) for x in orden], check=True, **mas)


def java(nombre):
    return shutil.which(nombre, path=str(JDK)) if JDK and shutil.which(nombre, path=str(JDK)) else nombre


def paquete(nombre, *mas):
    destino = OBRA / "descargas" / nombre.split("==")[0]
    if not destino.exists():
        bajada = OBRA / "descargas" / "ruedas"
        ejecutar(sys.executable, "-m", "pip", "download", nombre, "--no-deps", "--only-binary=:all:", "-q", "-d", bajada, *mas)
        rueda = next(bajada.glob(nombre.split("==")[0] + "-*.whl"))
        with zipfile.ZipFile(rueda) as z:
            z.extractall(destino)
    return destino


def main():
    casino = OBRA / "Casino"
    shutil.rmtree(casino, ignore_errors=True)
    clases = OBRA / "clases"
    shutil.rmtree(clases, ignore_errors=True)
    (casino / "app").mkdir(parents=True)

    print("1/4  Compilando el juego...")
    ejecutar(java("javac"), "-encoding", "UTF-8", "--release", "17", "-d", clases, *sorted((RAIZ / "src/main/java").rglob("*.java")))
    ejecutar(java("jar"), "--create", "--file", casino / "app" / "casino.jar", "--main-class", "com.casino.web.Aplicacion", "-C", clases, ".")
    shutil.copytree(RAIZ / "frontend", casino / "app" / "frontend")

    print("2/4  Añadiendo Java para Windows...")
    shutil.copytree(paquete(JAVA_WINDOWS, "--platform", "win_amd64") / "jdk4py" / "java-runtime", casino / "java")
    for exe in (casino / "java" / "bin").glob("*.exe"):
        if exe.name not in ("java.exe", "javaw.exe"):
            exe.unlink()

    print("3/4  Creando Casino.exe...")
    zig = paquete(ZIG) / "ziglang" / ("zig.exe" if os.name == "nt" else "zig")
    if os.name != "nt":
        zig.chmod(0o755)
    ejecutar(zig, "cc", "-target", "x86_64-windows-gnu", "-O2", "-s", "-municode", "-Wl,--subsystem,windows",
             "lanzador.c", "casino.rc", "-o", casino / "Casino.exe", cwd=AQUI)
    for sobra in casino.glob("*.pdb"):
        sobra.unlink()
    (casino / "LEEME.txt").write_text((AQUI / "LEEME.txt").read_text(encoding="utf-8"), encoding="utf-8-sig", newline="\r\n")

    print("4/4  Comprimiendo...")
    destino = OBRA / "Casino-Windows.zip"
    destino.unlink(missing_ok=True)
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(casino.rglob("*")):
            if f.is_file():
                z.write(f, Path("Casino") / f.relative_to(casino))
    print(f"Listo: {destino} ({destino.stat().st_size // 1_000_000} MB)")


if __name__ == "__main__":
    main()
