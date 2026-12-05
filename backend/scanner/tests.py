import base64
import json

from django.test import SimpleTestCase, TestCase

from .engines import analyze

SAMPLE_EMAIL = """From: "M-Pesa Customer Care" <alerts@mpesa-secure-verify.xyz>
Reply-To: support.mpesa.tz@gmail.com
Subject: URGENT: Your M-Pesa account will be suspended
Authentication-Results: mx.example.com; spf=fail; dkim=none; dmarc=fail

Dear Customer, verify your account within 24 hours by confirming your PIN.
<a href="http://vodacom-co-tz.login-verify.top/acc">https://www.vodacom.co.tz/account</a>
Attachment: Statement_Nov.pdf.exe"""


class EngineTests(SimpleTestCase):
    def test_phishing_email_is_dangerous(self):
        r = analyze("email", {"raw": SAMPLE_EMAIL})
        self.assertGreaterEqual(r.risk, 88)
        titles = " ".join(f.title for f in r.findings)
        self.assertIn("SPF failed", titles)
        self.assertIn("Double extension", titles)

    def test_refund_sms(self):
        r = analyze("sms", {"text": "Nimekosea kutuma pesa kwenye M-Pesa yako, nirudishie haraka", "sender": "0754123456"})
        self.assertGreaterEqual(r.risk, 70)

    def test_safe_link(self):
        self.assertLess(analyze("link", {"url": "https://www.vodacom.co.tz/personal"}).risk, 20)

    def test_lookalike_link(self):
        r = analyze("link", {"url": "http://paypa1-secure.login-verify-account.xyz/signin"})
        self.assertTrue(any("Look-alike of paypal" in f.title for f in r.findings))

    def test_decoy_qr(self):
        r = analyze("qr", {"content": "https://crdbbank.co.tz.pay-secure.top/pay"})
        self.assertTrue(any("decoy" in f.title for f in r.findings))

    def test_trojan_app(self):
        r = analyze("app", {"name": "WhatsApp Gold", "package": "com.wagold.plus", "source": "msg",
                            "category": "messaging", "permissions": ["sms", "acc", "ovl"]})
        self.assertGreaterEqual(r.risk, 88)

    def test_disguised_program(self):
        r = analyze("file", {"name": "photo.jpg", "data": b"MZ" + bytes(500)})
        self.assertTrue(any("disguised" in f.title for f in r.findings))


class GraphQLTests(TestCase):
    def gql(self, query, variables=None, token=None, client="test-client-0001"):
        headers = {"HTTP_X_CLIENT_ID": client}
        if token:
            headers["HTTP_AUTHORIZATION"] = f"Bearer {token}"
        resp = self.client.post("/graphql/", json.dumps({"query": query, "variables": variables or {}}),
                                content_type="application/json", **headers)
        return resp.json()

    def test_anonymous_scan_history_then_claim_on_register(self):
        r = self.gql('mutation { analyzeSms(text: "Umeshinda zawadi! Tuma PIN yako") { scan { id risk verdict findings { title } } } }')
        self.assertNotIn("errors", r, r)
        self.assertGreater(r["data"]["analyzeSms"]["scan"]["risk"], 40)
        h = self.gql("{ scans { total items { kind } } stats { total } }")
        self.assertEqual(h["data"]["scans"]["total"], 1)
        # other browsers can't see it
        self.assertEqual(self.gql("{ scans { total } }", client="other-client-01")["data"]["scans"]["total"], 0)
        reg = self.gql('mutation { register(username: "neema", password: "Kilimanjaro#2026x") { token claimedScans user { username } } }')
        self.assertNotIn("errors", reg, reg)
        self.assertEqual(reg["data"]["register"]["claimedScans"], 1)
        token = reg["data"]["register"]["token"]
        me = self.gql("{ me { username } scans { total } }", token=token, client="another-device-1")
        self.assertEqual(me["data"]["me"]["username"], "neema")
        self.assertEqual(me["data"]["scans"]["total"], 1)

    def test_file_upload(self):
        b64 = base64.b64encode(b"sh.Run(\"powershell -w hidden -enc AAAA\")").decode()
        r = self.gql("mutation($n:String!,$c:String!){ analyzeFile(name:$n, contentBase64:$c){ scan { risk meta { label value } } } }",
                     {"n": "invoice.pdf.js", "c": b64})
        self.assertNotIn("errors", r, r)
        self.assertGreaterEqual(r["data"]["analyzeFile"]["scan"]["risk"], 70)

    def test_bad_login(self):
        r = self.gql('mutation { login(username: "x", password: "y") { token } }')
        self.assertIn("errors", r)
