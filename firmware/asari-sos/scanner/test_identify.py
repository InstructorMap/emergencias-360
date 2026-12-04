import unittest
from identify import identify
class IdentificationTests(unittest.TestCase):
    def test_profiles(self):
        for chip in ("BK7231N","BK7231T","ESP8266","ESP8285","ESP32","RTL8710BN","RTL8720CF","LN882H"):
            with self.subTest(chip=chip):
                r=identify(chip)
                self.assertEqual(r["selected_profile"],chip)
                self.assertFalse(r["flash_allowed"])
    def test_alias(self):
        self.assertEqual(identify("CB2S")["selected_profile"],"BK7231N")
    def test_conflict(self):
        self.assertTrue(identify("CB2S","ESP32")["conflict"])
        self.assertIsNone(identify("CB2S","ESP32")["selected_profile"])
    def test_unknown(self):
        self.assertIsNone(identify("Tuya 3.5")["selected_profile"])
    def test_ambiguous(self):
        self.assertIsNone(identify("CB2S WB2S")["selected_profile"])
if __name__=="__main__":unittest.main()
