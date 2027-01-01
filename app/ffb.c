// Force feedback helper: opens the first force feedback wheel through DirectInput and applies the forces it reads, one "force damping" pair per line.
// Build: x86_64-w64-mingw32-gcc -O2 -s -static -mwindows ffb.c -o ffb.exe -ldinput8 -ldxguid -lole32 -luser32
#define DIRECTINPUT_VERSION 0x0800
#include <windows.h>
#include <dinput.h>
#include <stdio.h>
static IDirectInput8A *di; static IDirectInputDevice8A *dev; static IDirectInputEffect *push, *damp; static char name[MAX_PATH]; static GUID pick; static int rank;
static HANDLE out; static void say(const char *s) { DWORD n; WriteFile(out, s, lstrlenA(s), &n, NULL); }
static BOOL CALLBACK found(const DIDEVICEINSTANCEA *d, void *p) { int r = GET_DIDEVICE_TYPE(d->dwDevType) == DI8DEVTYPE_DRIVING ? 2 : 1; (void)p; if (r > rank) { rank = r; pick = d->guidInstance; lstrcpynA(name, d->tszProductName, MAX_PATH); } return DIENUM_CONTINUE; }
static DWORD axis = DIJOFS_X; static int axes; static BOOL CALLBACK axisFound(const DIDEVICEOBJECTINSTANCEA *o, void *p) { (void)p; if ((o->dwFlags & DIDOI_FFACTUATOR) && !axes++) axis = o->dwOfs; return DIENUM_CONTINUE; }
static DICONSTANTFORCE cf; static DICONDITION cd; static LONG dir = 0;
static IDirectInputEffect *make(const GUID *g, void *v, DWORD n) { DIEFFECT e; IDirectInputEffect *f = NULL; ZeroMemory(&e, sizeof e); e.dwSize = sizeof e; e.dwFlags = DIEFF_CARTESIAN | DIEFF_OBJECTOFFSETS; e.dwDuration = INFINITE; e.dwGain = DI_FFNOMINALMAX; e.dwTriggerButton = DIEB_NOTRIGGER; e.cAxes = 1; e.rgdwAxes = &axis; e.rglDirection = &dir; e.cbTypeSpecificParams = n; e.lpvTypeSpecificParams = v; if (FAILED(IDirectInputDevice8_CreateEffect(dev, g, &e, &f, NULL))) return NULL; IDirectInputEffect_Start(f, 1, 0); return f; }
static void put(IDirectInputEffect *f, void *v, DWORD n) { DIEFFECT e; HRESULT h; if (!f) return; ZeroMemory(&e, sizeof e); e.dwSize = sizeof e; e.cbTypeSpecificParams = n; e.lpvTypeSpecificParams = v; h = IDirectInputEffect_SetParameters(f, &e, DIEP_TYPESPECIFICPARAMS | DIEP_START); if (h == DIERR_INPUTLOST || h == DIERR_NOTEXCLUSIVEACQUIRED || h == DIERR_NOTACQUIRED) { if (SUCCEEDED(IDirectInputDevice8_Acquire(dev))) { IDirectInputEffect_Download(f); IDirectInputEffect_Start(f, 1, 0); } } }
static int clampi(int v, int a, int b) { return v < a ? a : v > b ? b : v; }
int WINAPI WinMain(HINSTANCE in, HINSTANCE p, LPSTR c, int s) {
  HWND w; HANDLE inp = GetStdHandle(STD_INPUT_HANDLE); char buf[256], line[64], msg[MAX_PATH + 8]; DWORD n, k = 0, i; DIPROPDWORD pr; (void)p; (void)c; (void)s; out = GetStdHandle(STD_OUTPUT_HANDLE); CoInitialize(NULL);
  w = CreateWindowA("STATIC", "ffb", WS_POPUP, 0, 0, 1, 1, NULL, NULL, in, NULL);
  if (!w || FAILED(DirectInput8Create(in, DIRECTINPUT_VERSION, &IID_IDirectInput8A, (void **)&di, NULL))) { say("none\n"); return 1; }
  IDirectInput8_EnumDevices(di, DI8DEVCLASS_GAMECTRL, found, NULL, DIEDFL_ATTACHEDONLY | DIEDFL_FORCEFEEDBACK);
  if (!rank || FAILED(IDirectInput8_CreateDevice(di, &pick, &dev, NULL)) || FAILED(IDirectInputDevice8_SetDataFormat(dev, &c_dfDIJoystick2)) || FAILED(IDirectInputDevice8_SetCooperativeLevel(dev, w, DISCL_EXCLUSIVE | DISCL_BACKGROUND))) { say("none\n"); return 1; }
  ZeroMemory(&pr, sizeof pr); pr.diph.dwSize = sizeof pr; pr.diph.dwHeaderSize = sizeof(DIPROPHEADER); pr.diph.dwHow = DIPH_DEVICE; pr.dwData = DIPROPAUTOCENTER_OFF; IDirectInputDevice8_SetProperty(dev, DIPROP_AUTOCENTER, &pr.diph);
  IDirectInputDevice8_EnumObjects(dev, axisFound, NULL, DIDFT_AXIS); if (FAILED(IDirectInputDevice8_Acquire(dev))) { say("none\n"); return 1; }
  IDirectInputDevice8_SendForceFeedbackCommand(dev, DISFFC_RESET); IDirectInputDevice8_SendForceFeedbackCommand(dev, DISFFC_SETACTUATORSON);
  push = make(&GUID_ConstantForce, &cf, sizeof cf); cd.dwPositiveSaturation = cd.dwNegativeSaturation = DI_FFNOMINALMAX; damp = make(&GUID_Damper, &cd, sizeof cd); if (!push) { say("none\n"); return 1; }
  lstrcpyA(msg, "ok "); lstrcatA(msg, name); lstrcatA(msg, "\n"); say(msg);
  while (ReadFile(inp, buf, sizeof buf, &n, NULL) && n) for (i = 0; i < n; i++) { int f, d; if (buf[i] != '\n') { if (k < sizeof line - 1) line[k++] = buf[i]; continue; } line[k] = 0; k = 0; if (sscanf(line, "%d %d", &f, &d) != 2) continue; f = clampi(f, -10000, 10000); d = clampi(d, 0, 10000); if (f != cf.lMagnitude) { cf.lMagnitude = f; put(push, &cf, sizeof cf); } if (d != cd.lPositiveCoefficient) { cd.lPositiveCoefficient = cd.lNegativeCoefficient = d; put(damp, &cd, sizeof cd); } }
  IDirectInputEffect_Stop(push); if (damp) IDirectInputEffect_Stop(damp); IDirectInputDevice8_SendForceFeedbackCommand(dev, DISFFC_RESET); IDirectInputDevice8_Unacquire(dev); return 0;
}
