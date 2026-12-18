"""Run with KAIWA_TEST_LOOPBACK=1 and an isolated database on 8767."""
import hashlib
import ssl
import unittest

import httpx
from websockets.sync.client import connect
from websockets.exceptions import ConnectionClosed

LOCAL="http://127.0.0.1:8767"
HEAD={"X-Kaiwa":"1"}


def post(path,**kwargs):
    result=httpx.post(LOCAL+path,headers=HEAD,json=kwargs,timeout=12)
    result.raise_for_status()
    return result.json()


class Mobile(unittest.TestCase):
    def test_pairing(self):
        info=httpx.get(LOCAL+"/lan").json()
        self.assertEqual(info["ips"],["127.0.0.1"])
        if not info["url"]:
            info=post("/lan/start",ip="127.0.0.1")
        address=info["url"]
        self.assertTrue(address.startswith("https://127.0.0.1:"))
        root=httpx.get(LOCAL+"/lan/certificate").content
        self.assertEqual(hashlib.sha256(root).hexdigest(),info["fingerprint"])
        context=ssl.create_default_context(cadata=root)
        with httpx.Client(base_url=address,verify=context,timeout=15) as client:
            self.assertIn("配對",client.get("/").text)
            self.assertEqual(client.get("/records").status_code,401)
            self.assertEqual(client.get("/lan").status_code,403)
            code=post("/lan/code")
            self.assertEqual(client.post("/pair",json=code,headers={**HEAD,"Origin":"https://example.invalid"}).status_code,403)
            self.assertEqual(client.post("/pair",json=code,headers=HEAD).status_code,200)
            self.assertEqual(client.post("/pair",json=code,headers=HEAD).status_code,403)
            for path in ("/","/records","/journey","/manifest.webmanifest","/sw.js","/kaiwa-512.png"):
                self.assertEqual(client.get(path).status_code,200,path)
            for path in ("/engines","/lan/certificate","/release","/benchmark"):
                self.assertEqual(client.get(path).status_code,403,path)
            session=client.cookies["__Host-kaiwa"]
            with connect(address.replace("https:","wss:")+"/vad",ssl=context,origin=address,proxy=None,
                         additional_headers={"Cookie":"__Host-kaiwa="+session}) as socket:
                socket.send(bytes(2048))
                post("/lan/revoke")
                with self.assertRaises(ConnectionClosed):
                    socket.send(bytes(2048))
                    socket.recv(timeout=5)
            self.assertEqual(client.get("/records").status_code,401)
            code=post("/lan/code")
            for _ in range(5):
                self.assertEqual(client.post("/pair",json={"code":"10000001" if code["code"]!="10000001" else "10000002"},headers=HEAD).status_code,403)
            self.assertEqual(client.post("/pair",json=code,headers=HEAD).status_code,403)


if __name__=="__main__":
    unittest.main()
