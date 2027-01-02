/*
  Casino.exe: arranca el casino con el Java que va en la misma carpeta y termina.
  Lo demás (la ventana, apagarse al cerrarla, dónde se guarda) está en Aplicacion.java.
*/
#include <windows.h>
#include <wchar.h>

#define LARGO 32768

static void avisar(const wchar_t *texto) {
    MessageBoxW(NULL, texto, L"Casino Virtual", MB_OK | MB_ICONINFORMATION);
}

/* Java no arranca si en su ruta hay letras que no son del idioma de Windows */
static BOOL java_la_entiende(const wchar_t *ruta) {
    BOOL falta = FALSE;
    return WideCharToMultiByte(CP_ACP, GetACP() == CP_UTF8 ? 0 : WC_NO_BEST_FIT_CHARS, ruta, -1, NULL, 0, NULL, GetACP() == CP_UTF8 ? NULL : &falta) > 0 && !falta;
}

int WINAPI wWinMain(HINSTANCE h, HINSTANCE antes, PWSTR args, int mostrar) {
    static wchar_t carpeta[LARGO], java[LARGO], orden[LARGO];
    (void) h; (void) antes; (void) args; (void) mostrar;

    DWORD n = GetModuleFileNameW(NULL, carpeta, LARGO);
    if (n == 0 || n >= LARGO) return 1;
    wchar_t *barra = wcsrchr(carpeta, L'\\');
    if (barra) *barra = 0;

    if (!java_la_entiende(carpeta)) {
        avisar(L"La carpeta del casino está en una ruta con letras que Java no reconoce.\n\nMuévela a otro sitio, por ejemplo C:\\Casino, y ábrelo desde ahí.");
        return 1;
    }
    if (_snwprintf(java, LARGO, L"%ls\\java\\bin\\javaw.exe", carpeta) < 0 || GetFileAttributesW(java) == INVALID_FILE_ATTRIBUTES) {
        avisar(L"Faltan archivos del casino.\n\nSi abriste el programa desde dentro del .zip, primero extrae toda la carpeta "
               L"(clic derecho en el .zip, \"Extraer todo\") y abre Casino.exe desde ahí.");
        return 1;
    }
    /* rutas relativas a la carpeta del casino: así funciona aunque su ruta tenga cualquier letra */
    wcscpy(orden, L"javaw.exe -Xmx256m -XX:+UseSerialGC -cp app\\casino.jar com.casino.web.Aplicacion");

    STARTUPINFOW inicio = { .cb = sizeof inicio };
    PROCESS_INFORMATION proceso;
    if (!CreateProcessW(java, orden, NULL, NULL, FALSE, 0, NULL, carpeta, &inicio, &proceso)) {
        avisar(L"Windows no dejó arrancar el casino. Si tu antivirus lo bloqueó, permite la carpeta del casino y vuelve a intentarlo.");
        return 1;
    }
    AllowSetForegroundWindow(proceso.dwProcessId);      /* para que la ventana del juego salga delante */
    CloseHandle(proceso.hThread);
    CloseHandle(proceso.hProcess);
    return 0;
}
