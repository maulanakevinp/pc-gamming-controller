"""
Server penerima input dengan dukungan VIRTUAL GAMEPAD (Xbox 360)
serta pengendali Mouse & Keyboard (Windows & Linux).

Prasyarat di Windows:
  1. Install driver ViGEmBus:
     https://github.com/nefarius/ViGEmBus/releases
  2. pip install websockets vgamepad

Prasyarat di Linux:
  1. Pastikan /dev/uinput bisa diakses (mis. sudo chmod 0666 /dev/uinput
     atau buat udev rule: KERNEL=="uinput", TAG+="uaccess")
  2. Buat venv lalu install:
     python3 -m venv .venv
     .venv/bin/pip install websockets vgamepad

Cara pakai:
  Windows: python vgamepad_server.py
  Linux  : .venv/bin/python vgamepad_server.py

Setelah itu game akan mendeteksi "Xbox 360 Controller" baru.
Di aplikasi HP, isi alamat ws://<IP-PC>:9001
"""

import asyncio
import ctypes
import json
import shutil
import socket
import subprocess
import sys

try:
    import vgamepad as vg
except ImportError:
    vg = None

try:
    import libevdev
except ImportError:
    libevdev = None

try:
    import websockets
except ImportError:
    websockets = None

PORT = 9001

# Mapping nama tombol dari aplikasi -> tombol Xbox
BUTTON_MAP = {
    # Gamepad standar
    "A": "XUSB_GAMEPAD_A",
    "B": "XUSB_GAMEPAD_B",
    "X": "XUSB_GAMEPAD_X",
    "Y": "XUSB_GAMEPAD_Y",
    "LB": "XUSB_GAMEPAD_LEFT_SHOULDER",
    "RB": "XUSB_GAMEPAD_RIGHT_SHOULDER",
    "L3": "XUSB_GAMEPAD_LEFT_THUMB",
    "R3": "XUSB_GAMEPAD_RIGHT_THUMB",
    "start": "XUSB_GAMEPAD_START",
    "back": "XUSB_GAMEPAD_BACK",
    # Racing / Truck
    "gearUp": "XUSB_GAMEPAD_RIGHT_SHOULDER",   # Tombol 6 (RB)
    "gearDown": "XUSB_GAMEPAD_LEFT_SHOULDER",  # Tombol 5 (LB)
    "handbrake": "XUSB_GAMEPAD_B",             # Tombol 2 (B)
    "signalLeft": "XUSB_GAMEPAD_X",            # Tombol 3 (X) — Sein kiri
    "signalRight": "XUSB_GAMEPAD_A",           # Tombol 1 (A) — Sein kanan
    "horn": "XUSB_GAMEPAD_LEFT_THUMB",         # Tombol 9 (L3) — Klakson
    "highBeam": "XUSB_GAMEPAD_Y",              # Tombol 4 (Y) — High beam
    # Shooter / FPS
    "fire": "XUSB_GAMEPAD_RIGHT_SHOULDER",     # Tombol 6 (RB)
    "aim": "XUSB_GAMEPAD_LEFT_SHOULDER",       # Tombol 5 (LB)
    "jump": "XUSB_GAMEPAD_A",                  # Tombol 1 (A)
    "crouch": "XUSB_GAMEPAD_B",                # Tombol 2 (B)
    "reload": "XUSB_GAMEPAD_X",                # Tombol 3 (X)
    # Flight
    "arm": "XUSB_GAMEPAD_A",                   # Tombol 1 (A)
    "gear": "XUSB_GAMEPAD_B",                  # Tombol 2 (B)
    "flapUp": "XUSB_GAMEPAD_RIGHT_SHOULDER",   # Tombol 6 (RB)
    "flapDown": "XUSB_GAMEPAD_LEFT_SHOULDER",  # Tombol 5 (LB)
    "trim": "XUSB_GAMEPAD_X",                  # Tombol 3 (X)
    "cam": "XUSB_GAMEPAD_Y",                   # Tombol 4 (Y)
}

ALL_XUSB_BUTTONS = tuple(dict.fromkeys(BUTTON_MAP.values()))


def local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def clamp(v, lo=-1.0, hi=1.0):
    return max(lo, min(hi, float(v)))


class Pad:
    def __init__(self):
        if vg is None:
            self.pad = None
            return
        try:
            self.pad = vg.VX360Gamepad()
        except PermissionError:
            print(
                "[!] Gagal membuat virtual gamepad: tidak ada izin akses /dev/uinput.\n"
                "    Jalankan: sudo chmod 0666 /dev/uinput"
            )
            self.pad = None
        except Exception as e:
            print(f"[!] Gagal membuat virtual gamepad: {e}")
            self.pad = None

    def close(self):
        if self.pad is not None:
            release = getattr(self.pad, "_release_devices", None)
            if callable(release):
                try:
                    release()
                except Exception:
                    pass
            self.pad = None

    def apply(self, msg):
        if self.pad is None:
            return
        ax = msg.get("axes", {})
        btn = msg.get("buttons", {})
        dpad = msg.get("dpad", {})

        # Analog stick kiri (y dibalik karena gamepad Y ke atas = +1)
        self.pad.left_joystick_float(
            x_value_float=clamp(ax.get("lx", 0)),
            y_value_float=clamp(-ax.get("ly", 0)),
        )
        self.pad.right_joystick_float(
            x_value_float=clamp(ax.get("rx", 0)),
            y_value_float=clamp(-ax.get("ry", 0)),
        )
        self.pad.left_trigger_float(value_float=clamp(ax.get("lt", 0), 0, 1))
        self.pad.right_trigger_float(value_float=clamp(ax.get("rt", 0), 0, 1))

        # D-Pad
        if dpad.get("up"):
            self.pad.press_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_UP)
        else:
            self.pad.release_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_UP)
        if dpad.get("down"):
            self.pad.press_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_DOWN)
        else:
            self.pad.release_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_DOWN)
        if dpad.get("left"):
            self.pad.press_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_LEFT)
        else:
            self.pad.release_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_LEFT)
        if dpad.get("right"):
            self.pad.press_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_RIGHT)
        else:
            self.pad.release_button(vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_RIGHT)

        # Tombol utama (gabungkan alias supaya tidak saling menimpa)
        pressed_attrs = {
            attr for name, attr in BUTTON_MAP.items() if btn.get(name)
        }
        for attr in ALL_XUSB_BUTTONS:
            code = getattr(vg.XUSB_BUTTON, attr, None)
            if code is None:
                continue
            if attr in pressed_attrs:
                self.pad.press_button(code)
            else:
                self.pad.release_button(code)

        self.pad.update()


# ==============================================================================
# Pengendali Mouse & Keyboard Windows via Win32 SendInput (tanpa dependensi)
# ==============================================================================

INPUT_MOUSE = 0
INPUT_KEYBOARD = 1

MOUSEEVENTF_MOVE = 0x0001
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
MOUSEEVENTF_RIGHTDOWN = 0x0008
MOUSEEVENTF_RIGHTUP = 0x0010
MOUSEEVENTF_MIDDLEDOWN = 0x0020
MOUSEEVENTF_MIDDLEUP = 0x0040
MOUSEEVENTF_WHEEL = 0x0800

KEYEVENTF_EXTENDEDKEY = 0x0001
KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_UNICODE = 0x0004

ULONG_PTR = ctypes.c_uint64 if ctypes.sizeof(ctypes.c_void_p) == 8 else ctypes.c_ulong


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [
        ("dx", ctypes.c_long),
        ("dy", ctypes.c_long),
        ("mouseData", ctypes.c_ulong),
        ("dwFlags", ctypes.c_ulong),
        ("time", ctypes.c_ulong),
        ("dwExtraInfo", ULONG_PTR),
    ]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [
        ("wVk", ctypes.c_ushort),
        ("wScan", ctypes.c_ushort),
        ("dwFlags", ctypes.c_ulong),
        ("time", ctypes.c_ulong),
        ("dwExtraInfo", ULONG_PTR),
    ]


class HARDWAREINPUT(ctypes.Structure):
    _fields_ = [
        ("uMsg", ctypes.c_ulong),
        ("wParamL", ctypes.c_ushort),
        ("wParamH", ctypes.c_ushort),
    ]


class _INPUT_UNION(ctypes.Union):
    _fields_ = [
        ("mi", MOUSEINPUT),
        ("ki", KEYBDINPUT),
        ("hi", HARDWAREINPUT),
    ]


class INPUT(ctypes.Structure):
    _anonymous_ = ("u",)
    _fields_ = [
        ("type", ctypes.c_ulong),
        ("u", _INPUT_UNION),
    ]


VK_MAP = {
    "backspace": 0x08,
    "tab": 0x09,
    "enter": 0x0D,
    "shift": 0xA0,
    "ctrl": 0xA2,
    "alt": 0xA4,
    "capslock": 0x14,
    "esc": 0x1B,
    "space": 0x20,
    "pgup": 0x21,
    "pgdn": 0x22,
    "end": 0x23,
    "home": 0x24,
    "left": 0x25,
    "up": 0x26,
    "right": 0x27,
    "down": 0x28,
    "delete": 0x2E,
    "win": 0x5B,
    **{chr(c): c for c in range(ord("0"), ord("9") + 1)},
    **{chr(c).lower(): c for c in range(ord("A"), ord("Z") + 1)},
    **{f"f{i}": 0x6F + i for i in range(1, 13)},
}

EXTENDED_KEYS = {
    "win",
    "up",
    "down",
    "left",
    "right",
    "delete",
    "home",
    "end",
    "pgup",
    "pgdn",
}


# ==============================================================================
# Pengendali Mouse & Keyboard Linux via libevdev / uinput
# ==============================================================================

if libevdev is not None:
    LINUX_KEY_MAP = {
        "backspace": libevdev.EV_KEY.KEY_BACKSPACE,
        "tab": libevdev.EV_KEY.KEY_TAB,
        "enter": libevdev.EV_KEY.KEY_ENTER,
        "return": libevdev.EV_KEY.KEY_ENTER,
        "shift": libevdev.EV_KEY.KEY_LEFTSHIFT,
        "ctrl": libevdev.EV_KEY.KEY_LEFTCTRL,
        "control": libevdev.EV_KEY.KEY_LEFTCTRL,
        "alt": libevdev.EV_KEY.KEY_LEFTALT,
        "capslock": libevdev.EV_KEY.KEY_CAPSLOCK,
        "esc": libevdev.EV_KEY.KEY_ESC,
        "escape": libevdev.EV_KEY.KEY_ESC,
        "space": libevdev.EV_KEY.KEY_SPACE,
        "pgup": libevdev.EV_KEY.KEY_PAGEUP,
        "pageup": libevdev.EV_KEY.KEY_PAGEUP,
        "pgdn": libevdev.EV_KEY.KEY_PAGEDOWN,
        "pagedown": libevdev.EV_KEY.KEY_PAGEDOWN,
        "end": libevdev.EV_KEY.KEY_END,
        "home": libevdev.EV_KEY.KEY_HOME,
        "left": libevdev.EV_KEY.KEY_LEFT,
        "up": libevdev.EV_KEY.KEY_UP,
        "right": libevdev.EV_KEY.KEY_RIGHT,
        "down": libevdev.EV_KEY.KEY_DOWN,
        "delete": libevdev.EV_KEY.KEY_DELETE,
        "win": libevdev.EV_KEY.KEY_LEFTMETA,
        "super": libevdev.EV_KEY.KEY_LEFTMETA,
        "meta": libevdev.EV_KEY.KEY_LEFTMETA,
        "0": libevdev.EV_KEY.KEY_0,
        "1": libevdev.EV_KEY.KEY_1,
        "2": libevdev.EV_KEY.KEY_2,
        "3": libevdev.EV_KEY.KEY_3,
        "4": libevdev.EV_KEY.KEY_4,
        "5": libevdev.EV_KEY.KEY_5,
        "6": libevdev.EV_KEY.KEY_6,
        "7": libevdev.EV_KEY.KEY_7,
        "8": libevdev.EV_KEY.KEY_8,
        "9": libevdev.EV_KEY.KEY_9,
        **{
            chr(c).lower(): getattr(libevdev.EV_KEY, f"KEY_{chr(c)}")
            for c in range(ord("A"), ord("Z") + 1)
        },
        **{
            f"f{i}": getattr(libevdev.EV_KEY, f"KEY_F{i}")
            for i in range(1, 13)
        },
    }

    LINUX_CHAR_MAP = {
        " ": (libevdev.EV_KEY.KEY_SPACE, False),
        "\n": (libevdev.EV_KEY.KEY_ENTER, False),
        "\t": (libevdev.EV_KEY.KEY_TAB, False),
        "-": (libevdev.EV_KEY.KEY_MINUS, False),
        "_": (libevdev.EV_KEY.KEY_MINUS, True),
        "=": (libevdev.EV_KEY.KEY_EQUAL, False),
        "+": (libevdev.EV_KEY.KEY_EQUAL, True),
        "[": (libevdev.EV_KEY.KEY_LEFTBRACE, False),
        "{": (libevdev.EV_KEY.KEY_LEFTBRACE, True),
        "]": (libevdev.EV_KEY.KEY_RIGHTBRACE, False),
        "}": (libevdev.EV_KEY.KEY_RIGHTBRACE, True),
        "\\": (libevdev.EV_KEY.KEY_BACKSLASH, False),
        "|": (libevdev.EV_KEY.KEY_BACKSLASH, True),
        ";": (libevdev.EV_KEY.KEY_SEMICOLON, False),
        ":": (libevdev.EV_KEY.KEY_SEMICOLON, True),
        "'": (libevdev.EV_KEY.KEY_APOSTROPHE, False),
        '"': (libevdev.EV_KEY.KEY_APOSTROPHE, True),
        "`": (libevdev.EV_KEY.KEY_GRAVE, False),
        "~": (libevdev.EV_KEY.KEY_GRAVE, True),
        ",": (libevdev.EV_KEY.KEY_COMMA, False),
        "<": (libevdev.EV_KEY.KEY_COMMA, True),
        ".": (libevdev.EV_KEY.KEY_DOT, False),
        ">": (libevdev.EV_KEY.KEY_DOT, True),
        "/": (libevdev.EV_KEY.KEY_SLASH, False),
        "?": (libevdev.EV_KEY.KEY_SLASH, True),
        "!": (libevdev.EV_KEY.KEY_1, True),
        "@": (libevdev.EV_KEY.KEY_2, True),
        "#": (libevdev.EV_KEY.KEY_3, True),
        "$": (libevdev.EV_KEY.KEY_4, True),
        "%": (libevdev.EV_KEY.KEY_5, True),
        "^": (libevdev.EV_KEY.KEY_6, True),
        "&": (libevdev.EV_KEY.KEY_7, True),
        "*": (libevdev.EV_KEY.KEY_8, True),
        "(": (libevdev.EV_KEY.KEY_9, True),
        ")": (libevdev.EV_KEY.KEY_0, True),
        **{chr(c): (LINUX_KEY_MAP[chr(c)], False) for c in range(ord("0"), ord("9") + 1)},
        **{chr(c): (LINUX_KEY_MAP[chr(c)], False) for c in range(ord("a"), ord("z") + 1)},
        **{chr(c): (LINUX_KEY_MAP[chr(c).lower()], True) for c in range(ord("A"), ord("Z") + 1)},
    }

    LINUX_MOUSE_BUTTONS = {
        "left": libevdev.EV_KEY.BTN_LEFT,
        "right": libevdev.EV_KEY.BTN_RIGHT,
        "middle": libevdev.EV_KEY.BTN_MIDDLE,
    }
else:
    LINUX_KEY_MAP = {}
    LINUX_CHAR_MAP = {}
    LINUX_MOUSE_BUTTONS = {}


class LinuxDesktopInput:
    """Mengirim event mouse & keyboard di Linux lewat libevdev / uinput."""

    def __init__(self):
        self.mouse_uinput = None
        self.kbd_uinput = None
        self._xdotool = shutil.which("xdotool")
        if libevdev is None:
            return
        try:
            mouse_dev = libevdev.Device()
            mouse_dev.name = "PC Gaming Controller Virtual Mouse"
            mouse_dev.enable(libevdev.EV_REL.REL_X)
            mouse_dev.enable(libevdev.EV_REL.REL_Y)
            mouse_dev.enable(libevdev.EV_REL.REL_WHEEL)
            mouse_dev.enable(libevdev.EV_REL.REL_HWHEEL)
            for btn in LINUX_MOUSE_BUTTONS.values():
                mouse_dev.enable(btn)
            self.mouse_uinput = mouse_dev.create_uinput_device()

            kbd_dev = libevdev.Device()
            kbd_dev.name = "PC Gaming Controller Virtual Keyboard"
            all_keys = set(LINUX_KEY_MAP.values()) | {
                code for code, _ in LINUX_CHAR_MAP.values()
            }
            for code in all_keys:
                kbd_dev.enable(code)
            self.kbd_uinput = kbd_dev.create_uinput_device()
        except PermissionError:
            print(
                "[!] Gagal membuat virtual mouse/keyboard: tidak ada izin akses /dev/uinput.\n"
                "    Jalankan: sudo chmod 0666 /dev/uinput"
            )
            self.close()
        except Exception as e:
            print(f"[!] Gagal membuat virtual mouse/keyboard Linux: {e}")
            self.close()

    def close(self):
        self.mouse_uinput = None
        self.kbd_uinput = None

    def _emit(self, uinput, *events):
        if uinput is None or not events:
            return
        uinput.send_events([*events, libevdev.InputEvent(libevdev.EV_SYN.SYN_REPORT, 0)])

    def _key_event(self, code, pressed):
        self._emit(self.kbd_uinput, libevdev.InputEvent(code, 1 if pressed else 0))

    def _type_char(self, ch):
        entry = LINUX_CHAR_MAP.get(ch)
        if entry is not None:
            code, need_shift = entry
            if need_shift:
                self._key_event(libevdev.EV_KEY.KEY_LEFTSHIFT, True)
            self._key_event(code, True)
            self._key_event(code, False)
            if need_shift:
                self._key_event(libevdev.EV_KEY.KEY_LEFTSHIFT, False)
            return
        if self._xdotool:
            try:
                subprocess.run(
                    [self._xdotool, "type", "--clearmodifiers", "--delay", "0", "--", ch],
                    check=False,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            except Exception:
                pass

    def apply_mouse(self, msg):
        if self.mouse_uinput is None:
            return
        action = msg.get("action")
        if action == "move":
            dx = int(round(float(msg.get("dx", 0))))
            dy = int(round(float(msg.get("dy", 0))))
            events = []
            if dx:
                events.append(libevdev.InputEvent(libevdev.EV_REL.REL_X, dx))
            if dy:
                events.append(libevdev.InputEvent(libevdev.EV_REL.REL_Y, dy))
            self._emit(self.mouse_uinput, *events)
            return
        if action == "scroll":
            dy = int(round(float(msg.get("dy", 0))))
            if dy != 0:
                self._emit(self.mouse_uinput, libevdev.InputEvent(libevdev.EV_REL.REL_WHEEL, dy))
            return

        btn_code = LINUX_MOUSE_BUTTONS.get(msg.get("button", "left"))
        if btn_code is None:
            return
        if action == "down":
            self._emit(self.mouse_uinput, libevdev.InputEvent(btn_code, 1))
        elif action == "up":
            self._emit(self.mouse_uinput, libevdev.InputEvent(btn_code, 0))
        elif action == "click":
            self._emit(self.mouse_uinput, libevdev.InputEvent(btn_code, 1))
            self._emit(self.mouse_uinput, libevdev.InputEvent(btn_code, 0))

    def apply_keyboard(self, msg):
        if self.kbd_uinput is None:
            return
        action = msg.get("action", "tap")
        if action == "text":
            for ch in str(msg.get("text", "")):
                self._type_char(ch)
            return

        key = str(msg.get("key", ""))
        if not key:
            return
        modifiers = [str(m).lower() for m in (msg.get("modifiers") or []) if m]
        code = LINUX_KEY_MAP.get(key.lower())

        if action == "down":
            if code is not None:
                self._key_event(code, True)
            return
        if action == "up":
            if code is not None:
                self._key_event(code, False)
            return

        # action == "tap"
        if not modifiers and len(key) == 1 and key.lower() not in LINUX_KEY_MAP:
            self._type_char(key)
            return

        pressed_mods = []
        for m in modifiers:
            m_code = LINUX_KEY_MAP.get(m)
            if m != key.lower() and m_code is not None:
                self._key_event(m_code, True)
                pressed_mods.append(m_code)

        if code is not None:
            self._key_event(code, True)
            self._key_event(code, False)
        elif len(key) == 1:
            self._type_char(key)

        for m_code in reversed(pressed_mods):
            self._key_event(m_code, False)


class DesktopInput:
    """Mengirim event mouse & keyboard ke Windows (SendInput) atau Linux (uinput)."""

    def __init__(self):
        self.user32 = ctypes.windll.user32 if sys.platform == "win32" else None
        self.linux = LinuxDesktopInput() if sys.platform.startswith("linux") else None

    def close(self):
        if self.linux is not None:
            self.linux.close()

    def _send(self, *inputs):
        if self.user32 is None or not inputs:
            return
        arr = (INPUT * len(inputs))(*inputs)
        self.user32.SendInput(len(inputs), ctypes.byref(arr), ctypes.sizeof(INPUT))

    def _mouse_event(self, flags, dx=0, dy=0, data=0):
        inp = INPUT(
            type=INPUT_MOUSE,
            mi=MOUSEINPUT(
                dx=int(dx),
                dy=int(dy),
                mouseData=int(data) & 0xFFFFFFFF,
                dwFlags=flags,
                time=0,
                dwExtraInfo=0,
            ),
        )
        self._send(inp)

    def _vk_event(self, key_name, key_up=False):
        k = key_name.lower()
        vk = VK_MAP.get(k)
        if vk is None:
            return False
        scan = self.user32.MapVirtualKeyW(vk, 0) if self.user32 else 0
        flags = KEYEVENTF_EXTENDEDKEY if k in EXTENDED_KEYS else 0
        if key_up:
            flags |= KEYEVENTF_KEYUP
        inp = INPUT(
            type=INPUT_KEYBOARD,
            ki=KEYBDINPUT(wVk=vk, wScan=scan, dwFlags=flags, time=0, dwExtraInfo=0),
        )
        self._send(inp)
        return True

    def _unicode_char(self, ch):
        code = ord(ch)
        down = INPUT(
            type=INPUT_KEYBOARD,
            ki=KEYBDINPUT(wVk=0, wScan=code, dwFlags=KEYEVENTF_UNICODE, time=0, dwExtraInfo=0),
        )
        up = INPUT(
            type=INPUT_KEYBOARD,
            ki=KEYBDINPUT(
                wVk=0,
                wScan=code,
                dwFlags=KEYEVENTF_UNICODE | KEYEVENTF_KEYUP,
                time=0,
                dwExtraInfo=0,
            ),
        )
        self._send(down, up)

    def apply_mouse(self, msg):
        if self.linux is not None:
            self.linux.apply_mouse(msg)
            return
        if self.user32 is None:
            return
        action = msg.get("action")
        if action == "move":
            self._mouse_event(MOUSEEVENTF_MOVE, dx=msg.get("dx", 0), dy=msg.get("dy", 0))
            return
        if action == "scroll":
            dy = int(msg.get("dy", 0))
            if dy != 0:
                self._mouse_event(MOUSEEVENTF_WHEEL, data=dy * 40)
            return

        button = msg.get("button", "left")
        btn_flags = {
            "left": (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP),
            "right": (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP),
            "middle": (MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP),
        }.get(button)
        if not btn_flags:
            return
        down_flag, up_flag = btn_flags
        if action == "down":
            self._mouse_event(down_flag)
        elif action == "up":
            self._mouse_event(up_flag)
        elif action == "click":
            self._mouse_event(down_flag)
            self._mouse_event(up_flag)

    def apply_keyboard(self, msg):
        if self.linux is not None:
            self.linux.apply_keyboard(msg)
            return
        if self.user32 is None:
            return
        action = msg.get("action", "tap")
        if action == "text":
            for ch in str(msg.get("text", "")):
                self._unicode_char(ch)
            return

        key = str(msg.get("key", ""))
        if not key:
            return
        modifiers = [str(m).lower() for m in (msg.get("modifiers") or []) if m]

        if action == "down":
            self._vk_event(key, key_up=False)
            return
        if action == "up":
            self._vk_event(key, key_up=True)
            return

        # action == "tap"
        if not modifiers and len(key) == 1 and key.lower() not in VK_MAP:
            self._unicode_char(key)
            return

        pressed_mods = []
        for m in modifiers:
            if m != key.lower() and self._vk_event(m, key_up=False):
                pressed_mods.append(m)

        if not self._vk_event(key, key_up=False):
            if len(key) == 1:
                self._unicode_char(key)
        else:
            self._vk_event(key, key_up=True)

        for m in reversed(pressed_mods):
            self._vk_event(m, key_up=True)


async def handle(websocket, path=None):
    peer = getattr(websocket, "remote_address", ("?",))
    print(f"[+] HP terhubung dari {peer}")
    pad = Pad()
    desktop = DesktopInput()
    try:
        async for raw in websocket:
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            msg_type = msg.get("type")
            if msg_type == "input":
                pad.apply(msg)
            elif msg_type == "mouse":
                desktop.apply_mouse(msg)
            elif msg_type == "keyboard":
                desktop.apply_keyboard(msg)
    except Exception as e:
        print(f"[!] Error: {e}")
    finally:
        pad.close()
        desktop.close()
        print("[-] HP terputus")


async def main():
    if websockets is None:
        print("ERROR: paket 'websockets' belum terpasang.")
        print("  pip install websockets vgamepad")
        return
    if vg is None:
        hint = (
            ".venv/bin/pip install vgamepad  (butuh akses /dev/uinput)"
            if sys.platform.startswith("linux")
            else "pip install vgamepad  (butuh driver ViGEmBus)"
        )
        print("PERINGATAN: 'vgamepad' belum terpasang — input hanya akan dicatat.")
        print(f"  {hint}\n")

    if sys.platform.startswith("linux"):
        desktop_status = "Aktif (Linux uinput)" if libevdev is not None else "Nonaktif (butuh libevdev)"
    elif sys.platform == "win32":
        desktop_status = "Aktif (Windows SendInput)"
    else:
        desktop_status = f"Tidak didukung di {sys.platform}"

    print("==============================================")
    print(" PC Gaming Controller — Virtual Gamepad Server")
    print("==============================================")
    print(f" Port    : {PORT}")
    print(f" Alamat  : ws://{local_ip()}:{PORT}")
    print(f" Gamepad : {'Aktif (Xbox 360)' if vg is not None else 'Nonaktif'}")
    print(f" Mouse/KB: {desktop_status}")
    print("==============================================")
    print(" Menunggu koneksi dari HP...\n")

    async with websockets.serve(handle, "0.0.0.0", PORT):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nServer dihentikan.")
