"""Server-side pairing adapter. Never expose returned credentials to browsers."""
import os
from time import monotonic
from tuya_sharing import LoginControl

class Pairing:
    def __init__(self, user_code: str):
        self.user_code = user_code.strip()
        if not self.user_code or len(self.user_code) > 128:
            raise ValueError("Invalid user code")
        self.client_id = os.environ["TUYA_CLIENT_ID"]
        self.schema = os.environ["TUYA_SCHEMA"]
        self.control = LoginControl()
        self.token = None
        self.deadline = 0

    def start(self):
        result = self.control.qr_code(self.client_id, self.schema, self.user_code)
        if not result.get("success"):
            raise RuntimeError("Tuya rejected QR request")
        self.token = result["result"]["qrcode"]
        self.deadline = monotonic() + 120
        return "tuyaSmart--qrLogin?token=" + self.token

    def confirm(self):
        if not self.token or monotonic() >= self.deadline:
            raise RuntimeError("Pairing expired")
        ok, info = self.control.login_result(self.token, self.client_id, self.user_code)
        if not ok:
            return None
        self.token = None
        return {key: info[key] for key in ("t", "uid", "expire_time", "access_token", "refresh_token", "terminal_id", "endpoint")}
