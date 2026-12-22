"""Lädt dist/ per SFTP auf den Webspace von vorkurs.nitbw.de (manitu).

    python tools/lade-hoch.py --pruefen    # nur Anmeldung und Zielverzeichnis prüfen
    python tools/lade-hoch.py              # prüfen, dann hochladen (vorher: npm run dist)

Läuft im Workflow .github/workflows/vorkurs.yml, geht aber auch von Hand. Braucht paramiko (pip install paramiko) und
die Umgebungsvariablen FTP_BENUTZER und FTP_PASSWORT. manitu bietet SFTP für FTP-Benutzer auf Port 23 an.

Auf demselben Webspace liegen weitere Seiten (py.nitbw.de). Deshalb wird nur hochgeladen, wenn der Zugang wirklich im
Verzeichnis von vorkurs.nitbw.de landet. Gelöscht werden nur Dateien, die dieses Skript selbst hochgeladen hat (Liste
mit Prüfsummen in .hochgeladen.json auf dem Server). Übertragen wird nur, was sich geändert hat.
"""
import hashlib
import json
import os
import pathlib
import re
import sys
import time

import paramiko

WURZEL = pathlib.Path(__file__).resolve().parent.parent
DIST = WURZEL / "dist"
SERVER = os.environ.get("SFTP_SERVER", "ngcobalt368.manitu.net")
PORT = int(os.environ.get("SFTP_PORT", "23"))
SCHLUESSEL = os.environ.get("SFTP_SCHLUESSEL", str(WURZEL / "tools" / "manitu_known_hosts"))
LISTE = ".hochgeladen.json"
# Startseite des Kurses oder Platzhalter, den manitu beim Anlegen der Subdomain ablegt
RICHTIG = re.compile(r"<title>(Lernumgebung MicroPython|Herzlich willkommen auf vorkurs\.nitbw\.de)</title>")
ZULETZT = ("index.html", "version.json")   # erst, wenn alles andere da ist


def abbruch(text):
    sys.exit(f"::error::{text}" if os.environ.get("GITHUB_ACTIONS") else text)


def verbinde():
    benutzer, passwort = os.environ.get("FTP_BENUTZER"), os.environ.get("FTP_PASSWORT")
    if not benutzer or not passwort:
        abbruch("FTP_BENUTZER oder FTP_PASSWORT fehlt.")
    for versuch in (1, 2, 3):
        ssh = paramiko.SSHClient()
        ssh.load_host_keys(SCHLUESSEL)
        ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
        try:
            ssh.connect(SERVER, PORT, benutzer.strip(), passwort, timeout=20, banner_timeout=20, auth_timeout=20,
                        look_for_keys=False, allow_agent=False)
            return ssh
        except paramiko.AuthenticationException:
            abbruch("Anmeldung abgelehnt: FTP_BENUTZER oder FTP_PASSWORT stimmt nicht.")
        except paramiko.BadHostKeyException:
            abbruch("Der Schlüssel des Servers ist ein anderer als in tools/manitu_known_hosts. Nichts hochgeladen.")
        except (OSError, EOFError, paramiko.SSHException) as fehler:
            ssh.close()
            print(f"Versuch {versuch}: keine Verbindung zu {SERVER}:{PORT} ({fehler})", flush=True)
            time.sleep(3)
    abbruch(f"Keine Verbindung zum SFTP-Server {SERVER}:{PORT}. Nichts hochgeladen.")


def pruefe_ziel(sftp):
    try:
        with sftp.open("index.html") as datei:
            richtig = RICHTIG.search(datei.read(100_000).decode("utf-8", "replace"))
    except FileNotFoundError:   # keine Startseite: nur in Ordnung, wenn das Verzeichnis leer ist
        richtig = not [name for name in sftp.listdir() if not name.startswith(".")]
    if not richtig:
        abbruch("Der FTP-Benutzer landet nicht im Verzeichnis von vorkurs.nitbw.de. Nichts hochgeladen.")
    print("Zielverzeichnis in Ordnung.", flush=True)


def lade_hoch(sftp):
    neu = {pfad.relative_to(DIST).as_posix(): hashlib.sha256(pfad.read_bytes()).hexdigest()
           for pfad in DIST.rglob("*") if pfad.is_file()}
    try:
        with sftp.open(LISTE) as datei:
            alt = json.loads(datei.read())
    except FileNotFoundError:
        alt = {}

    ordner = {elternteil.as_posix() for name in neu for elternteil in pathlib.PurePosixPath(name).parents} - {"."}
    for name in sorted(ordner):
        try:
            sftp.stat(name)
        except FileNotFoundError:
            sftp.mkdir(name, 0o755)

    geaendert = sorted((name for name in neu if alt.get(name) != neu[name]), key=lambda name: (name in ZULETZT, name))
    for name in geaendert:
        try:
            sftp.put(str(DIST / name), name)
        except PermissionError:
            abbruch(f"Keine Schreibrechte für {name}. Im Kunden-Menü von manitu unter „Datei-Berechtigungen“ dem "
                    "FTP-Benutzer das Verzeichnis (mit Unterverzeichnissen) zuweisen, dann neu starten.")
        try:
            sftp.chmod(name, 0o644)   # der Webserver braucht Leserechte
        except OSError:
            pass   # fremder Besitzer: Rechte bleiben, wie sie sind
    veraltet = sorted(set(alt) - set(neu))
    for name in veraltet:
        try:
            sftp.remove(name)
        except FileNotFoundError:
            pass
    with sftp.open(LISTE, "w") as datei:
        datei.write(json.dumps(neu, indent=1, sort_keys=True))
    print(f"{len(geaendert)} von {len(neu)} Dateien hochgeladen, {len(veraltet)} veraltete gelöscht.")


def main():
    nur_pruefen = "--pruefen" in sys.argv[1:]
    if not nur_pruefen and not (DIST / "index.html").is_file():
        abbruch("dist/ fehlt – zuerst „npm run dist“ ausführen.")
    ssh = verbinde()
    try:
        with ssh.open_sftp() as sftp:
            pruefe_ziel(sftp)
            if not nur_pruefen:
                lade_hoch(sftp)
    finally:
        ssh.close()


if __name__ == "__main__":
    main()
