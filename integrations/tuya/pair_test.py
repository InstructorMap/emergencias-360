"""Interactive authorization diagnostic for Central. No dispatch or persistence."""
import getpass
import time
from pairing import Pairing

def main():
    code = getpass.getpass("Smart Life user code: ")
    pairing = Pairing(code)
    uri = pairing.start()
    # Render locally; never upload the authorization URI to a QR service.
    import qrcode
    qr = qrcode.QRCode(border=2)
    qr.add_data(uri)
    qr.make(fit=True)
    qr.print_ascii(invert=True)
    print("Scan using Smart Life and authorize. Waiting up to 120 seconds.")
    while time.monotonic() < pairing.deadline:
        try:
            credentials = pairing.confirm()
        except RuntimeError:
            break
        if credentials:
            print("Authorization succeeded. Credentials discarded; no alerts sent.")
            return 0
        time.sleep(3)
    print("Authorization not confirmed.")
    return 1

if __name__ == "__main__":
    raise SystemExit(main())
